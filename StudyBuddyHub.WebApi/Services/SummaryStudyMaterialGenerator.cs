using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Options;
using StudyBuddyHub.Domain.Entities;
using StudyBuddyHub.WebApi.Configuration;

namespace StudyBuddyHub.WebApi.Services;

public class SummaryStudyMaterialGenerator
{
    private const int FixedFlashcardCount = 4;
    private const int FixedQuestionCount = 3;
    private const int MaxRemoteStructuredContextLength = 5200;
    private const int MaxLocalStructuredContextLength = 1800;
    private const string InvalidGenerationMessage = "A IA nao conseguiu gerar material confiavel com base no resumo. Tente novamente ou revise o resumo.";

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly OllamaOptions _ollamaOptions;
    private readonly AiProviderOptions _aiProviderOptions;

    public SummaryStudyMaterialGenerator(
        IHttpClientFactory httpClientFactory,
        IOptions<OllamaOptions> ollamaOptions,
        IOptions<AiProviderOptions> aiProviderOptions)
    {
        _httpClientFactory = httpClientFactory;
        _ollamaOptions = ollamaOptions.Value;
        _aiProviderOptions = aiProviderOptions.Value;
    }

    public async Task<GeneratedStudyMaterial> GenerateAsync(
        Summary summary,
        int requestedFlashcardCount,
        int requestedQuestionCount,
        CancellationToken cancellationToken)
    {
        var plainText = HtmlToPlainText(summary.Content);
        var words = CountWords(plainText);

        if (words < 30)
        {
            throw new InvalidOperationException("O resumo precisa ter pelo menos 30 palavras para gerar material de estudo.");
        }

        var flashcardCount = FixedFlashcardCount;
        var questionCount = FixedQuestionCount;
        var structuredContext = BuildStructuredContext(summary, plainText);

        return await GenerateWithConfiguredProviderAsync(
            summary,
            plainText,
            structuredContext,
            flashcardCount,
            questionCount,
            cancellationToken);
    }

    private async Task<GeneratedStudyMaterial> GenerateWithConfiguredProviderAsync(
        Summary summary,
        string plainText,
        StructuredSummaryContext structuredContext,
        int flashcardCount,
        int questionCount,
        CancellationToken cancellationToken)
    {
        var mode = (_aiProviderOptions.Mode ?? "Hybrid").Trim().ToLowerInvariant();

        return mode switch
        {
            "remote" => await GenerateWithRemoteOnlyAsync(summary, plainText, structuredContext, flashcardCount, questionCount, cancellationToken),
            "ollama" => await GenerateWithOllamaOnlyAsync(summary, plainText, structuredContext, flashcardCount, questionCount, cancellationToken),
            _ => await GenerateWithHybridAsync(summary, plainText, structuredContext, flashcardCount, questionCount, cancellationToken),
        };
    }

    private async Task<GeneratedStudyMaterial> GenerateWithHybridAsync(
        Summary summary,
        string plainText,
        StructuredSummaryContext structuredContext,
        int flashcardCount,
        int questionCount,
        CancellationToken cancellationToken)
    {
        if (IsRemoteConfigured())
        {
            try
            {
                return await GenerateWithRemoteCoreAsync(summary, plainText, structuredContext, flashcardCount, questionCount, cancellationToken);
            }
            catch
            {
                return await GenerateWithOllamaCoreAsync(summary, plainText, structuredContext, flashcardCount, questionCount, cancellationToken);
            }
        }

        return await GenerateWithOllamaCoreAsync(summary, plainText, structuredContext, flashcardCount, questionCount, cancellationToken);
    }

    private async Task<GeneratedStudyMaterial> GenerateWithRemoteOnlyAsync(
        Summary summary,
        string plainText,
        StructuredSummaryContext structuredContext,
        int flashcardCount,
        int questionCount,
        CancellationToken cancellationToken)
    {
        if (!IsRemoteConfigured())
        {
            throw new InvalidOperationException("O modo Remote foi configurado, mas AiProvider:Remote:ApiKey nao foi informado.");
        }

        return await GenerateWithRemoteCoreAsync(summary, plainText, structuredContext, flashcardCount, questionCount, cancellationToken);
    }

    private Task<GeneratedStudyMaterial> GenerateWithOllamaOnlyAsync(
        Summary summary,
        string plainText,
        StructuredSummaryContext structuredContext,
        int flashcardCount,
        int questionCount,
        CancellationToken cancellationToken) =>
        GenerateWithOllamaCoreAsync(summary, plainText, structuredContext, flashcardCount, questionCount, cancellationToken);

    private async Task<GeneratedStudyMaterial> GenerateWithRemoteCoreAsync(
        Summary summary,
        string plainText,
        StructuredSummaryContext structuredContext,
        int flashcardCount,
        int questionCount,
        CancellationToken cancellationToken)
    {
        var outline = BuildFallbackOutline(summary, structuredContext);
        var generated = await GenerateMaterialAsync(summary, plainText, structuredContext, outline, flashcardCount, questionCount, cancellationToken, AiBackend.Remote);
        return NormalizeGeneratedMaterial(summary, plainText, structuredContext, generated, flashcardCount, questionCount);
    }

    private async Task<GeneratedStudyMaterial> GenerateWithOllamaCoreAsync(
        Summary summary,
        string plainText,
        StructuredSummaryContext structuredContext,
        int flashcardCount,
        int questionCount,
        CancellationToken cancellationToken)
    {
        var outline = BuildFallbackOutline(summary, structuredContext);
        var generated = await GenerateMaterialAsync(summary, plainText, structuredContext, outline, flashcardCount, questionCount, cancellationToken, AiBackend.Ollama);
        return NormalizeGeneratedMaterial(summary, plainText, structuredContext, generated, flashcardCount, questionCount);
    }

    private bool IsRemoteConfigured() =>
        !string.IsNullOrWhiteSpace(_aiProviderOptions.Remote.ApiKey) &&
        !string.IsNullOrWhiteSpace(_aiProviderOptions.Remote.BaseUrl) &&
        !string.IsNullOrWhiteSpace(_aiProviderOptions.Remote.Model);

    private async Task<GeneratedStudyMaterial> GenerateMaterialAsync(
        Summary summary,
        string plainText,
        StructuredSummaryContext structuredContext,
        StudyMaterialOutline outline,
        int flashcardCount,
        int questionCount,
        CancellationToken cancellationToken,
        AiBackend backend)
    {
        var contextJson = SerializeStructuredContext(structuredContext, backend);
        var summaryText = Truncate(plainText.Trim(), backend == AiBackend.Ollama ? 900 : 12000);
        var evidenceSet = BuildEvidenceCandidates(structuredContext, plainText, Math.Max(flashcardCount, questionCount) * 3);

        if (backend == AiBackend.Ollama)
        {
            var extracted = await ExtractStudyPlanWithOllamaAsync(summary, summaryText, structuredContext, outline, evidenceSet, cancellationToken);
            return await GenerateMaterialWithOllamaBatchesAsync(
                summary,
                extracted,
                evidenceSet,
                outline,
                flashcardCount,
                questionCount,
                cancellationToken);
        }

        var flashcards = await GenerateFlashcardsFromEvidenceAsync(
            summary,
            summaryText,
            contextJson,
            evidenceSet,
            flashcardCount,
            backend,
            cancellationToken);

        var questions = await GenerateQuestionsFromEvidenceAsync(
            summary,
            summaryText,
            contextJson,
            evidenceSet,
            questionCount,
            backend,
            cancellationToken);

        return new GeneratedStudyMaterial
        {
            ThemeIdentification = BuildThemeIdentification(summary, structuredContext),
            DeckName = $"IA - {summary.Title}",
            DeckDescription = $"Deck gerado a partir do resumo {summary.Title} com foco em revisao academica de alto nivel.",
            Flashcards = flashcards,
            StudyQuestions = questions,
            WeakPoints = BuildWeakPoints(summary.Title, evidenceSet.SelectMany(e => new[] { e.Primary, e.Support }).Where(x => !string.IsNullOrWhiteSpace(x)).ToList()),
            TaskTitle = $"Estudar resumo: {summary.Title}",
            TaskDescription = string.Empty,
        };
    }

    private async Task<List<GeneratedFlashcard>> GenerateFlashcardsFromEvidenceAsync(
        Summary summary,
        string summaryText,
        string contextJson,
        List<SummaryEvidence> evidenceSet,
        int targetCount,
        AiBackend backend,
        CancellationToken cancellationToken)
    {
        var flashcards = new List<GeneratedFlashcard>();

        foreach (var evidence in evidenceSet)
        {
            if (flashcards.Count >= targetCount)
            {
                break;
            }

            var generated = await GenerateFlashcardForEvidenceAsync(summary, summaryText, contextJson, evidence, backend, cancellationToken);
            if (generated is null)
            {
                continue;
            }

            if (flashcards.Any(existing => NormalizeForComparison(existing.Front) == NormalizeForComparison(generated.Front)))
            {
                continue;
            }

            flashcards.Add(generated);
        }

        if (flashcards.Count != targetCount)
        {
            throw new InvalidOperationException(InvalidGenerationMessage);
        }

        return flashcards;
    }

    private async Task<List<GeneratedStudyQuestion>> GenerateQuestionsFromEvidenceAsync(
        Summary summary,
        string summaryText,
        string contextJson,
        List<SummaryEvidence> evidenceSet,
        int targetCount,
        AiBackend backend,
        CancellationToken cancellationToken)
    {
        var questions = new List<GeneratedStudyQuestion>();

        foreach (var evidence in evidenceSet)
        {
            if (questions.Count >= targetCount)
            {
                break;
            }

            var generated = await GenerateQuestionForEvidenceAsync(summary, summaryText, contextJson, evidence, backend, cancellationToken);
            if (generated is null)
            {
                continue;
            }

            if (questions.Any(existing => NormalizeForComparison(existing.Prompt) == NormalizeForComparison(generated.Prompt)))
            {
                continue;
            }

            questions.Add(generated);
        }

        if (questions.Count != targetCount)
        {
            throw new InvalidOperationException(InvalidGenerationMessage);
        }

        return questions;
    }

    private async Task<GeneratedFlashcard?> GenerateFlashcardForEvidenceAsync(
        Summary summary,
        string summaryText,
        string contextJson,
        SummaryEvidence evidence,
        AiBackend backend,
        CancellationToken cancellationToken)
    {
        const int maxAttempts = 2;

        for (var attempt = 1; attempt <= maxAttempts; attempt++)
        {
            var prompt = BuildSingleFlashcardPrompt(summary, summaryText, contextJson, evidence, attempt, backend);
            var response = await SendPromptAsync(prompt, cancellationToken, backend);
            var payload = TryDeserializeJson<SingleFlashcardPayload>(response);
            var flashcard = payload?.Flashcard;

            if (flashcard is not null && IsValidFlashcard(flashcard, evidence))
            {
                return flashcard;
            }
        }

        return null;
    }

    private async Task<GeneratedStudyQuestion?> GenerateQuestionForEvidenceAsync(
        Summary summary,
        string summaryText,
        string contextJson,
        SummaryEvidence evidence,
        AiBackend backend,
        CancellationToken cancellationToken)
    {
        const int maxAttempts = 2;

        for (var attempt = 1; attempt <= maxAttempts; attempt++)
        {
            var prompt = BuildSingleQuestionPrompt(summary, summaryText, contextJson, evidence, attempt, backend);
            var response = await SendPromptAsync(prompt, cancellationToken, backend);
            var payload = TryDeserializeJson<SingleQuestionPayload>(response);
            var question = payload?.Question;

            if (question is not null && IsValidQuestion(question, evidence))
            {
                return question;
            }
        }

        return null;
    }

    private async Task<GeneratedStudyMaterial> GenerateMaterialWithOllamaBatchesAsync(
        Summary summary,
        ExtractedStudyPlan extracted,
        List<SummaryEvidence> evidenceSet,
        StudyMaterialOutline outline,
        int flashcardCount,
        int questionCount,
        CancellationToken cancellationToken)
    {
        const int batchSize = 5;

        var flashcards = new List<GeneratedFlashcard>();
        var questions = new List<GeneratedStudyQuestion>();
        FlashcardsPayload? firstFlashcardsPayload = null;
        QuestionsPayload? firstQuestionsPayload = null;

        for (var remaining = flashcardCount; remaining > 0; remaining -= batchSize)
        {
            var currentBatchSize = Math.Min(batchSize, remaining);
            var prompt = BuildQualityFlashcardsPrompt(summary, extracted, outline, currentBatchSize);
            var response = await SendOllamaPromptAsync(prompt, cancellationToken, 420, _ollamaOptions.QualityModel);
            var payload = TryDeserializeJson<FlashcardsPayload>(response);

            if (payload?.Flashcards?.Count > 0)
            {
                firstFlashcardsPayload ??= payload;
                flashcards.AddRange(payload.Flashcards);
            }
        }

        for (var remaining = questionCount; remaining > 0; remaining -= batchSize)
        {
            var currentBatchSize = Math.Min(batchSize, remaining);
            var prompt = BuildQualityQuestionsPrompt(summary, extracted, outline, currentBatchSize);
            var response = await SendOllamaPromptAsync(prompt, cancellationToken, 620, _ollamaOptions.QualityModel);
            var payload = TryDeserializeJson<QuestionsPayload>(response);

            if (payload?.StudyQuestions?.Count > 0)
            {
                firstQuestionsPayload ??= payload;
                questions.AddRange(payload.StudyQuestions);
            }
        }

        if (flashcards.Count < flashcardCount)
        {
            flashcards = await GenerateFlashcardsFromEvidenceAsync(
                summary,
                Truncate(extracted.SourceContext, 1200),
                Truncate(extracted.SourceContext, 1200),
                evidenceSet,
                flashcardCount,
                AiBackend.Ollama,
                cancellationToken);
        }

        if (questions.Count < questionCount)
        {
            questions = await GenerateQuestionsFromEvidenceAsync(
                summary,
                Truncate(extracted.SourceContext, 1200),
                Truncate(extracted.SourceContext, 1200),
                evidenceSet,
                questionCount,
                AiBackend.Ollama,
                cancellationToken);
        }

        return new GeneratedStudyMaterial
        {
            ThemeIdentification = extracted.ThemeIdentification,
            DeckName = $"IA - {summary.Title}",
            DeckDescription = $"Deck gerado a partir do resumo {summary.Title} com foco em revisao academica de alto nivel.",
            Flashcards = flashcards,
            StudyQuestions = questions,
            WeakPoints = extracted.WeakPoints.Count > 0
                ? extracted.WeakPoints
                : BuildWeakPoints(summary.Title, evidenceSet.SelectMany(e => new[] { e.Primary, e.Support }).Where(x => !string.IsNullOrWhiteSpace(x)).ToList()),
            TaskTitle = $"Estudar resumo: {summary.Title}",
            TaskDescription = string.Empty,
        };
    }

    private async Task<ExtractedStudyPlan> ExtractStudyPlanWithOllamaAsync(
        Summary summary,
        string summaryText,
        StructuredSummaryContext structuredContext,
        StudyMaterialOutline outline,
        List<SummaryEvidence> evidenceSet,
        CancellationToken cancellationToken)
    {
        var fastContext = BuildFastOllamaContext(summary, summaryText, structuredContext, outline, evidenceSet);
        var prompt = BuildOllamaExtractionPrompt(summary, fastContext);
        var response = await SendOllamaPromptAsync(prompt, cancellationToken, 360, _ollamaOptions.FastModel);
        var payload = TryDeserializeJson<ExtractionPayload>(response);

        var extractedEvidence = payload?.Evidence?
            .Where(item => !string.IsNullOrWhiteSpace(item.Primary))
            .Select(item => new SummaryEvidence
            {
                Primary = Truncate(item.Primary.Trim(), 220),
                Support = string.IsNullOrWhiteSpace(item.Support) ? string.Empty : Truncate(item.Support.Trim(), 220),
                TopicHint = string.IsNullOrWhiteSpace(item.TopicHint) ? "Conteudo principal" : Truncate(item.TopicHint.Trim(), 120)
            })
            .ToList();

        if (extractedEvidence is null || extractedEvidence.Count == 0)
        {
            extractedEvidence = evidenceSet.Take(8).ToList();
        }

        var sourceContext = BuildExtractionContext(summary, payload?.ThemeIdentification, extractedEvidence);

        return new ExtractedStudyPlan
        {
            ThemeIdentification = payload?.ThemeIdentification ?? BuildThemeIdentification(summary, structuredContext),
            WeakPoints = payload?.WeakPoints?
                .Where(item => !string.IsNullOrWhiteSpace(item))
                .Select(item => Truncate(item.Trim(), 220))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .Take(5)
                .ToList() ?? [],
            Evidence = extractedEvidence,
            SourceContext = sourceContext
        };
    }

    private static string BuildFastOllamaContext(
        Summary summary,
        string summaryText,
        StructuredSummaryContext structuredContext,
        StudyMaterialOutline outline,
        List<SummaryEvidence> evidenceSet)
    {
        var sectionLines = structuredContext.Sections
            .Where(section => !string.IsNullOrWhiteSpace(section.Heading))
            .Select(section => $"- {Truncate(section.Heading.Trim(), 100)}")
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(5);

        var topicLines = outline.HighYieldTopics
            .Where(topic => !string.IsNullOrWhiteSpace(topic))
            .Select(topic => $"- {Truncate(topic.Trim(), 120)}")
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(6);

        var evidenceLines = evidenceSet
            .Select(evidence => evidence.Primary)
            .Where(primary => !string.IsNullOrWhiteSpace(primary))
            .Select(primary => $"- {Truncate(primary.Trim(), 160)}")
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(8);

        return $@"Titulo: {summary.Title}
Resumo curto:
{summaryText}

Secoes:
{string.Join(Environment.NewLine, sectionLines)}

Topicos:
{string.Join(Environment.NewLine, topicLines)}

Evidencias:
{string.Join(Environment.NewLine, evidenceLines)}";
    }

    private static string BuildExtractionContext(
        Summary summary,
        ThemeIdentification? themeIdentification,
        List<SummaryEvidence> evidence)
    {
        var builder = new StringBuilder();
        builder.AppendLine($"Titulo: {summary.Title}");

        if (themeIdentification is not null)
        {
            builder.AppendLine($"Tema principal: {themeIdentification.MainTheme}");
            if (themeIdentification.CentralSubthemes.Count > 0)
            {
                builder.AppendLine("Subtemas:");
                foreach (var subtheme in themeIdentification.CentralSubthemes.Take(5))
                {
                    builder.AppendLine($"- {subtheme}");
                }
            }
        }

        builder.AppendLine("Evidencias centrais:");
        foreach (var item in evidence.Take(8))
        {
            builder.AppendLine($"- [{item.TopicHint}] {item.Primary}");
            if (!string.IsNullOrWhiteSpace(item.Support))
            {
                builder.AppendLine($"  Apoio: {item.Support}");
            }
        }

        return builder.ToString().Trim();
    }

    private static string BuildSingleFlashcardPrompt(
        Summary summary,
        string summaryText,
        string contextJson,
        SummaryEvidence evidence,
        int attempt,
        AiBackend backend) => $@"{GetPromptPrefix(backend)}

Voce e um professor universitario de Medicina da Multivix, rigoroso, tecnico, analitico e altamente exigente.
Leia o resumo e gere exatamente 1 flashcard ancorado no conteudo fornecido.
Use EXCLUSIVAMENTE o resumo e as evidencias abaixo. Nao invente fatos. Nao use conhecimento externo como base central.
Escreva em portugues do Brasil. Gere somente JSON valido. Nao escreva markdown.

Exigencias:
- a frente deve ser uma pergunta de revisao universitaria, dificil e conceitualmente util
- o verso deve ser uma resposta-modelo pronta para estudo, tecnica, descritiva e argumentativa
- nunca escreva instrucoes do tipo ""a resposta esperada deve"", ""o aluno deve"", ""explique"", ""articule""
- nao copie literalmente as evidencias; transforme o conteudo em pergunta e resposta
- mantenha fidelidade estrita ao que esta no resumo
- seja conciso: 1 pergunta e 1 resposta, sem introducoes

JSON:
{{
  ""flashcard"": {{
    ""front"": ""string"",
    ""back"": ""string"",
    ""hint"": ""string opcional""
  }}
}}

Tentativa: {attempt}
Titulo do resumo: {summary.Title}
Evidencia principal: {evidence.Primary}
Evidencia complementar: {evidence.Support}
Tema local: {evidence.TopicHint}
Resumo sintetico:
{summaryText}

Topicos centrais:
{BuildCompactTopics(contextJson)}";

    private static string BuildSingleQuestionPrompt(
        Summary summary,
        string summaryText,
        string contextJson,
        SummaryEvidence evidence,
        int attempt,
        AiBackend backend) => $@"{GetPromptPrefix(backend)}

Voce e um professor universitario de Medicina da Multivix, rigoroso, tecnico, analitico e altamente exigente.
Leia o resumo e gere exatamente 1 pergunta discursiva dificil com 1 resposta-modelo correspondente.
Use EXCLUSIVAMENTE o resumo e as evidencias abaixo. Nao invente fatos. Nao use conhecimento externo como base central.
Escreva em portugues do Brasil. Gere somente JSON valido. Nao escreva markdown.

Exigencias:
- a pergunta deve soar como questao de prova universitaria exigente
- a pergunta deve cobrar mecanismo, diferenciacao conceitual, integracao ou implicacao academica
- a resposta deve ser a resposta final que um aluno excelente escreveria, em forma tecnica, descritiva e argumentativa
- nunca escreva instrucoes do tipo ""a resposta esperada deve"", ""o aluno deve"", ""deve articular"", ""sem extrapolar""
- nao copie literalmente as evidencias; transforme o conteudo em pergunta e resposta
- mantenha fidelidade estrita ao que esta no resumo
- seja conciso: 1 pergunta e 1 resposta, sem introducoes

JSON:
{{
  ""question"": {{
    ""prompt"": ""string"",
    ""expectedAnswer"": ""string""
  }}
}}

Tentativa: {attempt}
Titulo do resumo: {summary.Title}
Evidencia principal: {evidence.Primary}
Evidencia complementar: {evidence.Support}
Tema local: {evidence.TopicHint}
Resumo sintetico:
{summaryText}

Topicos centrais:
{BuildCompactTopics(contextJson)}";

    private static List<SummaryEvidence> BuildEvidenceCandidates(
        StructuredSummaryContext structuredContext,
        string plainText,
        int desiredCount)
    {
        var evidence = new List<SummaryEvidence>();

        foreach (var section in structuredContext.Sections)
        {
            for (var i = 0; i < section.KeyPoints.Count; i++)
            {
                var primary = section.KeyPoints[i];
                var support = i + 1 < section.KeyPoints.Count
                    ? section.KeyPoints[i + 1]
                    : string.Empty;

                if (LooksLikeHeading(primary) || LooksLikeMetadataLine(primary))
                {
                    continue;
                }

                evidence.Add(new SummaryEvidence
                {
                    Primary = Truncate(primary, 320),
                    Support = Truncate(support, 320),
                    TopicHint = string.IsNullOrWhiteSpace(section.Heading) ? "Conteudo principal" : Truncate(section.Heading, 120)
                });
            }
        }

        foreach (var chunk in BuildStudyChunks(plainText))
        {
            if (evidence.Count >= desiredCount)
            {
                break;
            }

            if (LooksLikeHeading(chunk) || LooksLikeMetadataLine(chunk))
            {
                continue;
            }

            evidence.Add(new SummaryEvidence
            {
                Primary = Truncate(chunk, 320),
                Support = string.Empty,
                TopicHint = "Conteudo principal"
            });
        }

        return evidence
            .Where(item => !string.IsNullOrWhiteSpace(item.Primary) && item.Primary.Length >= 40)
            .GroupBy(item => NormalizeForComparison(item.Primary))
            .Select(group => group.First())
            .Take(Math.Max(desiredCount, 8))
            .ToList();
    }

    private static ThemeIdentification BuildThemeIdentification(
        Summary summary,
        StructuredSummaryContext structuredContext)
    {
        var subthemes = structuredContext.Sections
            .Select(section => section.Heading)
            .Concat(structuredContext.Tags)
            .Where(item => !string.IsNullOrWhiteSpace(item))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(5)
            .ToList();

        return new ThemeIdentification
        {
            MainTheme = summary.Title,
            CentralSubthemes = subthemes,
            PerceivedDepth = "Profundidade compatível com o conteúdo explicitamente apresentado no resumo."
        };
    }

    private static string BuildFlashcardsPrompt(
        Summary summary,
        string summaryText,
        string contextJson,
        StudyMaterialOutline outline,
        int flashcardCount,
        AiBackend backend)
    {
        return $@"{GetPromptPrefix(backend)}

Voce e um professor universitario de Medicina da Multivix, com perfil rigoroso, tecnico, analitico e altamente exigente, responsavel por elaborar materiais de estudo com padrao academico elevado.
Sua tarefa e ler atentamente o resumo academico enviado por um estudante de medicina e, com base EXCLUSIVAMENTE no conteudo presente nesse resumo, gerar {flashcardCount} flashcards de alta qualidade.

Gere somente JSON valido.
Nao escreva markdown, explicacoes extras, nem blocos de codigo.

Objetivo:
Transformar o resumo em material ativo de estudo, exigindo raciocinio, precisao conceitual, dominio de terminologia medica e capacidade de articular o conteudo em nivel academico elevado.

Instrucoes gerais:
- escreva sempre em portugues do Brasil
- mantenha linguagem academica, tecnica e compativel com curso superior de Medicina
- o nivel de dificuldade deve ser alto
- nao simplifique excessivamente
- evite perguntas obvias, rasas ou puramente decorativas
- priorize questoes que exijam compreensao profunda do conteudo
- sempre use terminologia cientifica correta
- nao invente conteudo que nao esteja no resumo
- se o resumo estiver incompleto, ambiguo ou superficial em algum ponto, trabalhe apenas com o que esta explicito ou claramente inferivel, sem adicionar fatos externos como se fossem parte do texto
- formule perguntas que explorem definicao precisa, mecanismos, relacoes funcionais, diferencas entre conceitos proximos, implicacoes academicas, sequencias logicas e integracao entre topicos do resumo
- use formulacao mais tecnica e universitaria, evitando linguagem escolar, superficial ou excessivamente introdutoria
- nao use exemplos clinicos, doencas, entidades ou analogias externas ao resumo, salvo se estiverem explicitamente citados no proprio texto
- priorize densidade conceitual: cada item deve cobrar relacoes, mecanismos, diferenciacoes ou implicacoes do conteudo, e nao mera repeticao literal
- nunca responda com instrucoes do tipo ""a resposta esperada deve"", ""o aluno deve"", ""explique"", ""articule""; escreva diretamente a resposta-modelo final

Contexto pedagogico:
Pense como um professor da faculdade de Medicina da Multivix preparando uma prova dificil, conceitual e seria. Os flashcards devem avaliar se o aluno realmente compreendeu o conteudo do resumo em profundidade, e nao se apenas decorou termos isolados.

Regras dos flashcards:
- crie exatamente {flashcardCount} flashcards
- os flashcards devem ser uteis para revisao de prova
- prefira perguntas que cobrem compreensao real
- misture definicao, mecanismo, comparacao, funcao e consequencia
- as respostas devem ser completas o suficiente para estudo, sem enrolacao
- nao repita a mesma ideia com pequenas variacoes
- a frente do flashcard deve soar como pergunta de revisao universitaria, nao como pergunta infantil ou excessivamente basica
- o verso deve trazer resposta tecnicamente densa, com 2 ou 4 frases quando necessario, desde que permaneça fiel ao resumo
- o verso deve ser uma resposta pronta para estudo, e nao uma descricao de como responder

JSON:
{{
  ""deckName"": ""string curto e academico"",
  ""deckDescription"": ""descricao curta do deck, fiel ao resumo"",
  ""flashcards"": [
    {{ ""front"": ""pergunta objetiva, conceitual e util para revisao de alto nivel"", ""back"": ""resposta correta, tecnica, clara e relativamente concisa"", ""hint"": ""palavra-chave curta opcional"" }}
  ]
}}

Titulo: {summary.Title}
Topicos-chave: {string.Join("; ", outline.HighYieldTopics.Take(6))}
Resumo do estudante:
{summaryText}

Contexto estruturado de apoio:
{contextJson}";
    }

    private static string BuildQuestionsPrompt(
        Summary summary,
        string summaryText,
        string contextJson,
        StudyMaterialOutline outline,
        int questionCount,
        AiBackend backend)
    {
        return $@"{GetPromptPrefix(backend)}

Voce e um professor universitario de Medicina da Multivix, com perfil rigoroso, tecnico, analitico e altamente exigente, responsavel por elaborar materiais de estudo e avaliacao com padrao academico elevado.
Sua tarefa e ler atentamente o resumo academico enviado por um estudante de medicina e, com base EXCLUSIVAMENTE no conteudo presente nesse resumo, gerar {questionCount} perguntas muito dificeis, em nivel de prova universitaria exigente, com suas respectivas respostas esperadas.

Gere somente JSON valido.
Nao escreva markdown, explicacoes extras, nem blocos de codigo.

Objetivo:
Transformar o resumo em material ativo de estudo, exigindo raciocinio, precisao conceitual, dominio de terminologia medica e capacidade de articular o conteudo em nivel academico elevado.

Instrucoes gerais:
- escreva sempre em portugues do Brasil
- mantenha linguagem academica, tecnica e compativel com curso superior de Medicina
- o nivel de dificuldade deve ser alto
- nao simplifique excessivamente
- evite perguntas obvias, rasas ou puramente decorativas
- priorize questoes que exijam compreensao profunda do conteudo
- sempre use terminologia cientifica correta
- nao invente conteudo que nao esteja no resumo
- se o resumo estiver incompleto, ambiguo ou superficial em algum ponto, trabalhe apenas com o que esta explicito ou claramente inferivel, sem adicionar fatos externos como se fossem parte do texto
- formule perguntas que explorem definicao precisa, mecanismos, relacoes funcionais, diferencas entre conceitos proximos, implicacoes academicas, sequencias logicas e integracao entre topicos do resumo
- use formulacao mais tecnica e universitaria, evitando linguagem escolar, superficial ou excessivamente introdutoria
- nao use exemplos clinicos, doencas, entidades ou analogias externas ao resumo, salvo se estiverem explicitamente citados no proprio texto
- priorize densidade conceitual e articulacao argumentativa
- nunca responda com instrucoes do tipo ""a resposta esperada deve"", ""o aluno deve"", ""deve articular"", ""sem extrapolar""; escreva a resposta-modelo final

Contexto pedagogico:
Pense como um professor da faculdade de Medicina da Multivix preparando uma prova dificil, conceitual e seria. As questoes devem avaliar se o aluno realmente compreendeu o conteudo do resumo em profundidade, e nao se apenas decorou termos isolados.

Identificacao do tema:
- identifique brevemente o tema principal do resumo
- identifique os subtemas centrais abordados
- identifique o nivel de profundidade percebido no material

Perguntas muito dificeis:
- crie exatamente {questionCount} perguntas muito dificeis, em estilo de prova universitaria de Medicina, com alto rigor conceitual
- as perguntas devem parecer elaboradas por um professor exigente de Medicina
- devem cobrar raciocinio, integracao de conceitos e precisao terminologica
- evite perguntas genericas
- sempre que possivel, exija explicacao de mecanismo, diferenciacao conceitual, relacao entre estrutura e funcao, ou encadeamento logico de processos
- as respostas devem demonstrar claramente o que seria esperado de um aluno bem preparado
- nao crie pegadinhas artificiais ou injustas, mas pode explorar confusoes conceituais legitimas entre temas proximos
- evite perguntas do tipo ""o que e"" isoladamente; prefira enunciados que exijam explicacao, contraste, articulacao ou desdobramento conceitual
- as respostas esperadas devem ser completas, tecnicas e detalhadas, com formulacao de resposta-modelo para estudo universitario, e nao apenas instrucoes sobre como responder
- cada resposta esperada deve vir redigida como a resposta que um aluno excelente escreveria na prova, em forma descritiva e argumentativa

Pontos fracos do resumo:
- liste topicos vagos
- conceitos pouco aprofundados
- partes que poderiam ser cobradas em prova, mas que estao superficiais no resumo

JSON:
{{
  ""themeIdentification"": {{
    ""mainTheme"": ""string"",
    ""centralSubthemes"": [""string""],
    ""perceivedDepth"": ""string""
  }},
  ""deckName"": ""string"",
  ""deckDescription"": ""string"",
  ""studyQuestions"": [
    {{ ""prompt"": ""string"", ""expectedAnswer"": ""string"" }}
  ],
  ""weakPoints"": [""string""],
  ""taskTitle"": ""string"",
  ""taskDescription"": ""string""
}}

Titulo: {summary.Title}
Topicos-chave: {string.Join("; ", outline.HighYieldTopics.Take(6))}
Armadilhas: {string.Join("; ", outline.ExamTraps.Take(4))}
Resumo do estudante:
{summaryText}

Contexto estruturado de apoio:
{contextJson}";
    }

    private static string BuildFastFlashcardsPrompt(
        Summary summary,
        string fastContext,
        StudyMaterialOutline outline,
        int flashcardCount)
    {
        return $@"Crie exatamente {flashcardCount} flashcards em portugues do Brasil, com alta qualidade e base EXCLUSIVA no contexto abaixo.
Responda somente JSON valido.
Seja direto e enxuto.

Formato:
{{
  ""flashcards"": [
    {{ ""front"": ""pergunta objetiva e tecnica"", ""back"": ""resposta curta e correta"", ""hint"": ""opcional"" }}
  ]
}}

Regras:
- nao invente fatos
- nao use markdown
- perguntas de revisao universitaria
- respostas com 1 a 3 frases
- nao repetir ideias

Topicos-chave: {string.Join("; ", outline.HighYieldTopics.Take(4))}

{fastContext}";
    }

    private static string BuildFastQuestionsPrompt(
        Summary summary,
        string fastContext,
        StudyMaterialOutline outline,
        int questionCount)
    {
        return $@"Crie exatamente {questionCount} perguntas discursivas com respostas esperadas em portugues do Brasil, com base EXCLUSIVA no contexto abaixo.
Responda somente JSON valido.
Seja direto e enxuto.

Formato:
{{
  ""studyQuestions"": [
    {{ ""prompt"": ""pergunta tecnica"", ""expectedAnswer"": ""resposta-modelo curta"" }}
  ]
}}

Regras:
- nao invente fatos
- nao use markdown
- perguntas de prova universitaria
- respostas com 1 a 2 frases

Topicos-chave: {string.Join("; ", outline.HighYieldTopics.Take(4))}

{fastContext}";
    }

    private static string BuildOllamaExtractionPrompt(Summary summary, string fastContext)
    {
        return $@"Extraia do resumo abaixo apenas a estrutura central para estudo universitario.
Responda somente JSON valido.

Formato:
{{
  ""themeIdentification"": {{
    ""mainTheme"": ""string"",
    ""centralSubthemes"": [""string""],
    ""perceivedDepth"": ""string""
  }},
  ""weakPoints"": [""string""],
  ""evidence"": [
    {{ ""topicHint"": ""string"", ""primary"": ""string"", ""support"": ""string opcional"" }}
  ]
}}

Regras:
- use somente o contexto enviado
- extraia de 6 a 8 evidencias centrais
- weakPoints curtos
- nada de markdown

Titulo: {summary.Title}

{fastContext}";
    }

    private static string BuildQualityFlashcardsPrompt(
        Summary summary,
        ExtractedStudyPlan extracted,
        StudyMaterialOutline outline,
        int flashcardCount)
    {
        return $@"Voce e um professor universitario de Medicina da Multivix.
Com base EXCLUSIVA nas evidencias abaixo, crie exatamente {flashcardCount} flashcards de alto nivel.
Responda somente JSON valido.

Formato:
{{
  ""flashcards"": [
    {{ ""front"": ""pergunta conceitual e tecnica"", ""back"": ""resposta-modelo completa"", ""hint"": ""opcional"" }}
  ]
}}

Regras:
- perguntas com cobranca de mecanismo, diferenciacao, integracao ou implicacao
- respostas com 2 a 4 frases, tecnicas e prontas para estudo
- nao repetir ideias
- nao inventar fatos
- nao usar markdown

Topicos-chave: {string.Join("; ", outline.HighYieldTopics.Take(5))}

{extracted.SourceContext}";
    }

    private static string BuildQualityQuestionsPrompt(
        Summary summary,
        ExtractedStudyPlan extracted,
        StudyMaterialOutline outline,
        int questionCount)
    {
        return $@"Voce e um professor universitario de Medicina da Multivix.
Com base EXCLUSIVA nas evidencias abaixo, crie exatamente {questionCount} perguntas discursivas dificeis com respostas-modelo.
Responda somente JSON valido.

Formato:
{{
  ""studyQuestions"": [
    {{ ""prompt"": ""pergunta discursiva exigente"", ""expectedAnswer"": ""resposta-modelo tecnica"" }}
  ]
}}

Regras:
- perguntas devem cobrar mecanismo, contraste conceitual, relacao funcional ou encadeamento logico
- respostas com 3 a 5 frases, densas e tecnicas
- nao inventar fatos
- nao usar markdown

Topicos-chave: {string.Join("; ", outline.HighYieldTopics.Take(5))}
Armadilhas: {string.Join("; ", outline.ExamTraps.Take(3))}

{extracted.SourceContext}";
    }

    private async Task<string> SendPromptAsync(string prompt, CancellationToken cancellationToken, AiBackend backend) =>
        backend == AiBackend.Remote
            ? await SendRemotePromptAsync(prompt, cancellationToken)
            : await SendOllamaPromptAsync(prompt, cancellationToken);

    private static string GetPromptPrefix(AiBackend backend) =>
        backend == AiBackend.Remote ? "/no_think\r\n" : string.Empty;

    private async Task<string> SendOllamaPromptAsync(string prompt, CancellationToken cancellationToken) =>
        await SendOllamaPromptAsync(prompt, cancellationToken, 320);

    private async Task<string> SendOllamaPromptAsync(string prompt, CancellationToken cancellationToken, int numPredict)
        => await SendOllamaPromptAsync(prompt, cancellationToken, numPredict, _ollamaOptions.Model);

    private async Task<string> SendOllamaPromptAsync(string prompt, CancellationToken cancellationToken, int numPredict, string model)
    {
        var client = _httpClientFactory.CreateClient("summary-material-ollama");

        using var request = new HttpRequestMessage(HttpMethod.Post, "api/generate")
        {
            Content = new StringContent(
                JsonSerializer.Serialize(
                    new
                    {
                        model,
                        prompt,
                        stream = false,
                        format = "json",
                        keep_alive = _ollamaOptions.KeepAlive,
                        options = new
                        {
                            temperature = _ollamaOptions.Temperature,
                            num_predict = numPredict
                        }
                    },
                    JsonOptions),
                Encoding.UTF8,
                "application/json")
        };

        HttpResponseMessage response;
        string responseContent;

        try
        {
            response = await client.SendAsync(request, cancellationToken);
            responseContent = await response.Content.ReadAsStringAsync(cancellationToken);
        }
        catch (HttpRequestException)
        {
            throw new InvalidOperationException(
                $"Nao foi possivel conectar ao Ollama em {_ollamaOptions.BaseUrl}. Instale/inicie o Ollama e execute 'ollama pull {model}'.");
        }
        catch (TaskCanceledException)
        {
            throw new InvalidOperationException(
                $"O modelo local {model} excedeu o tempo limite de geracao. Tente novamente com um resumo mais enxuto ou ajuste a configuracao do modelo local.");
        }

        using (response)
        {
            if (!response.IsSuccessStatusCode)
            {
                throw new InvalidOperationException(
                    ExtractErrorMessage(responseContent) ??
                    $"Falha ao gerar material com o modelo local {model}.");
            }
        }

        var envelope = JsonSerializer.Deserialize<OllamaGenerateResponse>(responseContent, JsonOptions)
            ?? throw new InvalidOperationException("O Ollama retornou uma resposta vazia.");

        if (string.IsNullOrWhiteSpace(envelope.Response))
        {
            throw new InvalidOperationException("O Ollama nao retornou o JSON estruturado esperado.");
        }

        return envelope.Response;
    }

    private async Task<string> SendRemotePromptAsync(string prompt, CancellationToken cancellationToken)
    {
        var client = _httpClientFactory.CreateClient("summary-material-remote");
        var remote = _aiProviderOptions.Remote;

        using var request = new HttpRequestMessage(HttpMethod.Post, "chat/completions");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", remote.ApiKey);
        request.Content = new StringContent(
            JsonSerializer.Serialize(
                new
                {
                    model = remote.Model,
                    temperature = remote.Temperature,
                    enable_thinking = remote.EnableThinking,
                    response_format = new { type = "json_object" },
                    messages = new object[]
                    {
                        new
                        {
                            role = "system",
                            content = "Voce retorna exclusivamente JSON valido em portugues do Brasil, sem markdown e sem texto fora do objeto JSON."
                        },
                        new
                        {
                            role = "user",
                            content = prompt
                        }
                    }
                },
                JsonOptions),
            Encoding.UTF8,
            "application/json");

        HttpResponseMessage response;
        string responseContent;

        try
        {
            response = await client.SendAsync(request, cancellationToken);
            responseContent = await response.Content.ReadAsStringAsync(cancellationToken);
        }
        catch (HttpRequestException)
        {
            throw new InvalidOperationException("Nao foi possivel conectar ao provedor remoto configurado.");
        }
        catch (TaskCanceledException)
        {
            throw new InvalidOperationException($"O modelo remoto {remote.Model} excedeu o tempo limite de geracao.");
        }

        using (response)
        {
            if (!response.IsSuccessStatusCode)
            {
                throw new InvalidOperationException(
                    ExtractErrorMessage(responseContent) ??
                    $"Falha ao gerar material com o modelo remoto {remote.Model}.");
            }
        }

        var envelope = JsonSerializer.Deserialize<RemoteChatCompletionResponse>(responseContent, JsonOptions)
            ?? throw new InvalidOperationException("O provedor remoto retornou uma resposta vazia.");

        var content = envelope.Choices
            .FirstOrDefault()?
            .Message?
            .Content;

        if (string.IsNullOrWhiteSpace(content))
        {
            throw new InvalidOperationException("O provedor remoto nao retornou o JSON estruturado esperado.");
        }

        return content;
    }

    private static T? TryDeserializeJson<T>(string response)
    {
        try
        {
            return JsonSerializer.Deserialize<T>(response, JsonOptions);
        }
        catch
        {
            var start = response.IndexOf('{');
            var end = response.LastIndexOf('}');

            if (start >= 0 && end > start)
            {
                var candidate = response[start..(end + 1)];

                try
                {
                    return JsonSerializer.Deserialize<T>(candidate, JsonOptions);
                }
                catch
                {
                    return default;
                }
            }

            return default;
        }
    }

    private static GeneratedStudyMaterial NormalizeGeneratedMaterial(
        Summary summary,
        string plainText,
        StructuredSummaryContext structuredContext,
        GeneratedStudyMaterial generated,
        int flashcardCount,
        int questionCount)
    {
        generated.DeckName = string.IsNullOrWhiteSpace(generated.DeckName)
            ? $"IA - {summary.Title}"
            : generated.DeckName.Trim();

        generated.DeckDescription = string.IsNullOrWhiteSpace(generated.DeckDescription)
            ? $"Deck gerado a partir do resumo {summary.Title} com foco em revisao academica de alto nivel."
            : generated.DeckDescription.Trim();

        generated.TaskTitle = string.IsNullOrWhiteSpace(generated.TaskTitle)
            ? $"Estudar resumo: {summary.Title}"
            : generated.TaskTitle.Trim();

        generated.Flashcards = generated.Flashcards
            .Where(card => !string.IsNullOrWhiteSpace(card.Front) && !string.IsNullOrWhiteSpace(card.Back))
            .Select(card => new GeneratedFlashcard
            {
                Front = Truncate(card.Front.Trim(), 260),
                Back = Truncate(card.Back.Trim(), 1100),
                Hint = string.IsNullOrWhiteSpace(card.Hint) ? null : Truncate(card.Hint.Trim(), 180)
            })
            .Take(flashcardCount)
            .ToList();

        generated.ThemeIdentification.MainTheme = string.IsNullOrWhiteSpace(generated.ThemeIdentification.MainTheme)
            ? summary.Title
            : Truncate(generated.ThemeIdentification.MainTheme.Trim(), 180);

        generated.ThemeIdentification.CentralSubthemes = generated.ThemeIdentification.CentralSubthemes
            .Where(item => !string.IsNullOrWhiteSpace(item))
            .Select(item => Truncate(item.Trim(), 180))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(5)
            .ToList();

        generated.ThemeIdentification.PerceivedDepth = string.IsNullOrWhiteSpace(generated.ThemeIdentification.PerceivedDepth)
            ? "Profundidade compativel com o conteudo explicitamente apresentado no resumo."
            : Truncate(generated.ThemeIdentification.PerceivedDepth.Trim(), 220);

        generated.StudyQuestions = generated.StudyQuestions
            .Where(question => !string.IsNullOrWhiteSpace(question.Prompt) && !string.IsNullOrWhiteSpace(question.ExpectedAnswer))
            .Select(question => new GeneratedStudyQuestion
            {
                Prompt = Truncate(question.Prompt.Trim(), 420),
                ExpectedAnswer = Truncate(question.ExpectedAnswer.Trim(), 1500)
            })
            .Take(questionCount)
            .ToList();

        generated.WeakPoints = generated.WeakPoints
            .Where(item => !string.IsNullOrWhiteSpace(item))
            .Select(item => Truncate(item.Trim(), 220))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(5)
            .ToList();

        generated.TaskDescription = string.IsNullOrWhiteSpace(generated.TaskDescription)
            ? BuildFallbackTaskDescription(summary, generated)
            : generated.TaskDescription.Trim();

        ValidateGeneratedMaterial(generated, structuredContext, flashcardCount, questionCount);
        return generated;
    }

    private static void ValidateGeneratedMaterial(
        GeneratedStudyMaterial generated,
        StructuredSummaryContext structuredContext,
        int flashcardCount,
        int questionCount)
    {
        if (generated.Flashcards.Count != flashcardCount || generated.StudyQuestions.Count != questionCount)
        {
            throw new InvalidOperationException(InvalidGenerationMessage);
        }

        var evidence = structuredContext.Sections
            .SelectMany(section => section.KeyPoints)
            .Where(point => !string.IsNullOrWhiteSpace(point))
            .Select(point => NormalizeForComparison(point))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        if (generated.Flashcards.Any(card =>
                LooksLikeMetaResponse(card.Back) ||
                IsTooGeneric(card.Front) ||
                IsTooGeneric(card.Back)))
        {
            throw new InvalidOperationException(InvalidGenerationMessage);
        }

        if (generated.StudyQuestions.Any(question =>
                LooksLikeMetaResponse(question.ExpectedAnswer) ||
                IsTooGeneric(question.Prompt) ||
                IsTooGeneric(question.ExpectedAnswer) ||
                IsLiteralPromptRephrase(question.Prompt, evidence)))
        {
            throw new InvalidOperationException(InvalidGenerationMessage);
        }
    }

    private static bool IsValidFlashcard(GeneratedFlashcard flashcard, SummaryEvidence evidence)
    {
        if (string.IsNullOrWhiteSpace(flashcard.Front) || string.IsNullOrWhiteSpace(flashcard.Back))
        {
            return false;
        }

        if (LooksLikeMetaResponse(flashcard.Back) || IsTooGeneric(flashcard.Front) || IsTooGeneric(flashcard.Back))
        {
            return false;
        }

        if (IsLiteralPromptRephrase(flashcard.Front, [NormalizeForComparison(evidence.Primary)]))
        {
            return false;
        }

        return ContainsEvidenceAnchoring(flashcard.Front, evidence) || ContainsEvidenceAnchoring(flashcard.Back, evidence);
    }

    private static bool IsValidQuestion(GeneratedStudyQuestion question, SummaryEvidence evidence)
    {
        if (string.IsNullOrWhiteSpace(question.Prompt) || string.IsNullOrWhiteSpace(question.ExpectedAnswer))
        {
            return false;
        }

        if (LooksLikeMetaResponse(question.ExpectedAnswer) || IsTooGeneric(question.Prompt) || IsTooGeneric(question.ExpectedAnswer))
        {
            return false;
        }

        if (IsLiteralPromptRephrase(question.Prompt, [NormalizeForComparison(evidence.Primary)]))
        {
            return false;
        }

        return ContainsEvidenceAnchoring(question.Prompt, evidence) && ContainsEvidenceAnchoring(question.ExpectedAnswer, evidence);
    }

    private static bool ContainsEvidenceAnchoring(string text, SummaryEvidence evidence)
    {
        var normalized = NormalizeForComparison(text);
        var tokens = ExtractRelevantTokens($"{evidence.Primary} {evidence.Support}");
        var matches = tokens.Count(token => normalized.Contains(token, StringComparison.OrdinalIgnoreCase));
        return matches >= 2 || (matches >= 1 && tokens.Any(token => token.Length >= 9 && normalized.Contains(token, StringComparison.OrdinalIgnoreCase)));
    }

    private static List<string> ExtractRelevantTokens(string text)
    {
        var stopwords = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "sobre", "entre", "para", "como", "quando", "onde", "pelos", "pelas", "esses", "essas",
            "dessa", "desse", "daquele", "daquela", "muito", "muitos", "muitas", "ponto", "pontos",
            "resumo", "caracteristica", "caracteristicas", "conteudo", "contexto", "principal", "complementar"
        };

        return Regex.Matches(NormalizeForComparison(text), @"\b[\p{L}\p{N}]{5,}\b")
            .Select(match => match.Value)
            .Where(token => !stopwords.Contains(token))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(12)
            .ToList();
    }

    private static bool LooksLikeMetaResponse(string text)
    {
        var normalized = NormalizeForComparison(text);
        var markers = new[]
        {
            "a resposta esperada deve",
            "o aluno deve",
            "deve articular",
            "sem extrapolar",
            "deve demonstrar",
            "a formulacao esperada",
            "segundo o resumo",
            "articule sua resposta",
            "explique, com rigor academico",
            "no contexto do resumo"
        };

        return markers.Any(marker => normalized.Contains(marker, StringComparison.OrdinalIgnoreCase));
    }

    private static bool IsTooGeneric(string text)
    {
        var normalized = NormalizeForComparison(text);
        if (normalized.Length < 40)
        {
            return true;
        }

        var genericMarkers = new[]
        {
            "desenvolva em nivel universitario",
            "significado conceitual do trecho",
            "integre suas implicacoes",
            "pontos explicitamente apresentados",
            "dominio conceitual",
            "articulacao logica do conteudo"
        };

        return genericMarkers.Count(marker => normalized.Contains(marker, StringComparison.OrdinalIgnoreCase)) >= 2;
    }

    private static bool IsLiteralPromptRephrase(string prompt, List<string> evidence)
    {
        var normalizedPrompt = NormalizeForComparison(prompt);
        return evidence.Any(point =>
            point.Length >= 40 &&
            normalizedPrompt.Contains(point, StringComparison.OrdinalIgnoreCase));
    }

    private static string NormalizeForComparison(string text)
    {
        var normalized = Regex.Replace(text ?? string.Empty, @"\s+", " ").Trim().ToLowerInvariant();
        return normalized;
    }

    private static GeneratedStudyMaterial BuildFallbackMaterial(
        Summary summary,
        string plainText,
        StructuredSummaryContext structuredContext,
        StudyMaterialOutline outline,
        int flashcardCount,
        int questionCount)
    {
        var sectionChunks = structuredContext.Sections
            .SelectMany(section => section.KeyPoints)
            .Where(chunk => !string.IsNullOrWhiteSpace(chunk))
            .Select(chunk => Truncate(Regex.Replace(chunk, @"\s+", " ").Trim(), 360));

        var chunks = sectionChunks
            .Concat(BuildStudyChunks(plainText).Select(chunk => Truncate(Regex.Replace(chunk, @"\s+", " ").Trim(), 360)))
            .Where(chunk => !LooksLikeHeading(chunk))
            .Where(chunk => !LooksLikeMetadataLine(chunk))
            .Where(chunk => chunk.Length >= 45)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(Math.Max((flashcardCount + questionCount) * 2, 16))
            .ToList();

        if (chunks.Count == 0)
        {
            chunks.Add(Truncate(plainText, 500));
        }

        var evidenceSet = BuildEvidenceSet(chunks, outline, Math.Max(flashcardCount, questionCount));

        var flashcards = new List<GeneratedFlashcard>();

        foreach (var evidence in evidenceSet.Take(flashcardCount))
        {
            flashcards.Add(new GeneratedFlashcard
            {
                Front = BuildFlashcardFront(summary.Title, evidence),
                Back = BuildExpectedAnswer(evidence),
                Hint = evidence.TopicHint
            });
        }

        var studyQuestions = evidenceSet
            .Take(questionCount)
            .Select(evidence => new GeneratedStudyQuestion
            {
                Prompt = BuildQuestionPrompt(evidence),
                ExpectedAnswer = BuildExpectedAnswer(evidence)
            })
            .ToList();

        var weakPoints = BuildWeakPoints(summary.Title, chunks);

        return new GeneratedStudyMaterial
        {
            ThemeIdentification = new ThemeIdentification
            {
                MainTheme = summary.Title,
                CentralSubthemes = outline.HighYieldTopics.Take(5).ToList(),
                PerceivedDepth = "Profundidade intermediaria, com potencial para cobranca academica, mas dependente do detalhamento explicito no resumo."
            },
            DeckName = $"IA - {summary.Title}",
            DeckDescription = $"Deck gerado a partir do resumo {summary.Title} com foco em revisao academica de alto nivel.",
            Flashcards = flashcards.Take(flashcardCount).ToList(),
            StudyQuestions = studyQuestions.Take(questionCount).ToList(),
            WeakPoints = weakPoints,
            TaskTitle = $"Estudar resumo: {summary.Title}",
            TaskDescription = string.Empty
        };
    }

    private static List<SummaryEvidence> BuildEvidenceSet(
        List<string> chunks,
        StudyMaterialOutline outline,
        int desiredCount)
    {
        var topicHints = outline.HighYieldTopics
            .Concat(outline.ExamTraps)
            .Where(item => !string.IsNullOrWhiteSpace(item))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        var evidence = new List<SummaryEvidence>();

        for (var i = 0; i < chunks.Count && evidence.Count < desiredCount; i++)
        {
            var primary = chunks[i];
            var support = chunks.Count > 1 ? chunks[(i + 1) % chunks.Count] : string.Empty;
            var topicHint = topicHints.Count == 0
                ? "Revisao conceitual"
                : topicHints[i % topicHints.Count];

            evidence.Add(new SummaryEvidence
            {
                Primary = primary,
                Support = support.Equals(primary, StringComparison.OrdinalIgnoreCase) ? string.Empty : support,
                TopicHint = Truncate(topicHint, 120)
            });
        }

        if (evidence.Count == 0)
        {
            evidence.Add(new SummaryEvidence
            {
                Primary = chunks.FirstOrDefault() ?? "Conteudo principal do resumo.",
                Support = string.Empty,
                TopicHint = topicHints.FirstOrDefault() ?? "Revisao conceitual"
            });
        }

        while (evidence.Count < desiredCount)
        {
            evidence.Add(evidence[evidence.Count % Math.Max(1, evidence.Count)]);
        }

        return evidence;
    }

    private static string BuildFlashcardFront(string title, SummaryEvidence evidence)
    {
        if (ContainsAny(evidence.Primary, "causa", "decorre", "leva", "determina", "resulta", "provoca"))
        {
            return Truncate($"No contexto de {title}, qual mecanismo ou relacao causal esta implicado na seguinte afirmacao do resumo: {evidence.Primary}", 220);
        }

        if (ContainsAny(evidence.Primary, "difere", "enquanto", "ao contrario", "comparado", "versus"))
        {
            return Truncate($"Como o resumo permite diferenciar conceitualmente os elementos envolvidos na seguinte afirmacao: {evidence.Primary}", 220);
        }

        return Truncate($"Como deve ser explicado, em nivel universitario, o seguinte ponto central do resumo sobre {title}: {evidence.Primary}", 220);
    }

    private static string BuildQuestionPrompt(SummaryEvidence evidence)
    {
        if (ContainsAny(evidence.Primary, "causa", "decorre", "leva", "determina", "resulta", "provoca"))
        {
            return Truncate($"Com base no resumo, analise criticamente o trecho \"{evidence.Primary}\" e explique o mecanismo ou encadeamento causal implicado. {BuildSupportPromptSuffix(evidence.Support)}", 320);
        }

        if (ContainsAny(evidence.Primary, "difere", "enquanto", "ao contrario", "comparado", "versus"))
        {
            return Truncate($"A partir do trecho \"{evidence.Primary}\", diferencie com precisao conceitual os elementos comparados no resumo e explicite a relevancia academica dessa distincao. {BuildSupportPromptSuffix(evidence.Support)}", 320);
        }

        if (ContainsAny(evidence.Primary, "primeiro", "depois", "em seguida", "posteriormente", "antes", "apos"))
        {
            return Truncate($"Explique, em linguagem tecnica e com encadeamento logico rigoroso, a sequencia conceitual apresentada no trecho \"{evidence.Primary}\". {BuildSupportPromptSuffix(evidence.Support)}", 320);
        }

        return Truncate($"No contexto do resumo, desenvolva em nivel universitario o significado conceitual do trecho \"{evidence.Primary}\" e integre suas implicacoes com os demais pontos explicitamente apresentados. {BuildSupportPromptSuffix(evidence.Support)}", 320);
    }

    private static string BuildSupportPromptSuffix(string support) =>
        string.IsNullOrWhiteSpace(support)
            ? string.Empty
            : $"Articule sua resposta com o trecho complementar \"{support}\".";

    private static string BuildExpectedAnswer(SummaryEvidence evidence)
    {
        var builder = new StringBuilder();
        builder.Append($"Segundo o resumo, {EnsureSentence(evidence.Primary)}");

        if (!string.IsNullOrWhiteSpace(evidence.Support))
        {
            builder.Append(' ');
            builder.Append($"Esse ponto deve ser articulado com a informacao complementar de que {EnsureSentence(evidence.Support, lowerFirst: true)}");
        }

        if (ContainsAny(evidence.Primary, "causa", "decorre", "leva", "determina", "resulta", "provoca"))
        {
            builder.Append(" Portanto, a resposta esperada deve explicitar a relacao causal ou funcional descrita no proprio resumo, sem extrapolar para mecanismos nao mencionados.");
        }
        else if (ContainsAny(evidence.Primary, "difere", "enquanto", "ao contrario", "comparado", "versus"))
        {
            builder.Append(" A formulacao esperada deve deixar nidos os criterios de diferenciacao presentes no texto e a consequencia teorica dessa comparacao.");
        }
        else
        {
            builder.Append(" A resposta esperada deve organizar esses elementos com terminologia tecnica, demonstrando dominio conceitual e articulacao logica do conteudo.");
        }

        return Truncate(builder.ToString(), 900);
    }

    private static List<string> BuildWeakPoints(string title, List<string> chunks)
    {
        var weakPoints = new List<string>();

        if (chunks.Any(chunk => chunk.Length < 90))
        {
            weakPoints.Add($"Ha trechos do resumo sobre {title} formulados de modo muito breve, o que dificulta sustentar respostas discursivas mais densas apenas com base no texto.");
        }

        if (!chunks.Any(chunk => ContainsAny(chunk, "porque", "portanto", "resulta", "leva", "decorre", "determina")))
        {
            weakPoints.Add($"O resumo de {title} expõe informacoes relevantes, mas explicita pouco as relacoes causais ou mecanisticas entre elas.");
        }

        if (!chunks.Any(chunk => ContainsAny(chunk, "difere", "enquanto", "ao contrario", "comparado", "versus")))
        {
            weakPoints.Add($"Os conceitos de {title} aparecem sem contraste sistematico entre ideias proximas, o que pode dificultar a diferenciacao conceitual em prova.");
        }

        weakPoints.Add($"Alguns pontos de {title} ainda poderiam ganhar maior detalhamento terminologico e integracao entre definicoes, mecanismos e implicacoes academicas.");
        return weakPoints.Distinct(StringComparer.OrdinalIgnoreCase).Take(5).ToList();
    }

    private static bool ContainsAny(string text, params string[] candidates) =>
        candidates.Any(candidate => text.Contains(candidate, StringComparison.OrdinalIgnoreCase));

    private static string EnsureSentence(string text, bool lowerFirst = false)
    {
        var normalized = text.Trim().TrimEnd(';');

        if (lowerFirst && normalized.Length > 0)
        {
            normalized = char.ToLowerInvariant(normalized[0]) + normalized[1..];
        }

        if (!normalized.EndsWith('.') && !normalized.EndsWith('!') && !normalized.EndsWith('?'))
        {
            normalized += ".";
        }

        return normalized;
    }

    private static StructuredSummaryContext BuildStructuredContext(Summary summary, string plainText)
    {
        var lines = plainText
            .Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(line => !string.IsNullOrWhiteSpace(line))
            .ToList();

        var sections = new List<StructuredSection>();
        string? currentHeading = null;
        var currentItems = new List<string>();

        foreach (var line in lines)
        {
            if (LooksLikeHeading(line))
            {
                if (currentItems.Count > 0)
                {
                    sections.Add(new StructuredSection
                    {
                        Heading = currentHeading ?? "Secao",
                        KeyPoints = currentItems.Take(5).ToList()
                    });
                    currentItems = new List<string>();
                }

                currentHeading = line;
                continue;
            }

            var normalizedLine = NormalizeContextLine(line);

            if (normalizedLine.Length >= 20)
            {
                currentItems.Add(normalizedLine);
            }
        }

        if (currentItems.Count > 0)
        {
            sections.Add(new StructuredSection
            {
                Heading = currentHeading ?? "Conteudo principal",
                KeyPoints = currentItems.Take(5).ToList()
            });
        }

        if (sections.Count == 0)
        {
            sections.Add(new StructuredSection
            {
                Heading = "Conteudo principal",
                KeyPoints = BuildStudyChunks(plainText).Take(12).Select(NormalizeContextLine).ToList()
            });
        }

        var tags = summary.Tags
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(tag => !string.IsNullOrWhiteSpace(tag))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(8)
            .ToList();

        return new StructuredSummaryContext
        {
            Title = summary.Title,
            Subject = summary.Subject?.Name ?? "Nao informada",
            Tags = tags,
            Sections = sections.Take(12).ToList()
        };
    }

    private static StudyMaterialOutline BuildFallbackOutline(Summary summary, StructuredSummaryContext structuredContext)
    {
        var tags = structuredContext.Tags.Take(4).ToList();
        var chunks = structuredContext.Sections
            .SelectMany(section => section.KeyPoints)
            .Where(item => !string.IsNullOrWhiteSpace(item))
            .Take(6)
            .ToList();

        return new StudyMaterialOutline
        {
            HighYieldTopics = tags.Count > 0
                ? tags
                : chunks.Select(chunk => Truncate(chunk, 100)).ToList(),
            ExamTraps = new List<string>
            {
                $"Diferenciar os pontos mais parecidos de {summary.Title}.",
                $"Evitar confusoes conceituais dentro de {summary.Title}."
            },
            ClinicalLinks = new List<string>
            {
                $"Relacionar {summary.Title} ao contexto clinico cobrado em prova."
            }
        };
    }

    private static string SerializeStructuredContext(StructuredSummaryContext context, AiBackend backend)
    {
        var maxLength = backend == AiBackend.Ollama
            ? MaxLocalStructuredContextLength
            : MaxRemoteStructuredContextLength;

        return Truncate(JsonSerializer.Serialize(context, JsonOptions), maxLength);
    }

    private static string BuildCompactTopics(string contextJson)
    {
        var compact = Regex.Replace(contextJson, @"\s+", " ").Trim();
        return Truncate(compact, 500);
    }

    private static bool LooksLikeHeading(string line)
    {
        if (line.Length is < 3 or > 80)
        {
            return false;
        }

        if (line.EndsWith(':'))
        {
            return true;
        }

        var wordCount = line.Split(' ', StringSplitOptions.RemoveEmptyEntries).Length;
        return wordCount <= 8 && !line.EndsWith('.') && !line.EndsWith(';');
    }

    private static string NormalizeContextLine(string line)
    {
        var normalized = Regex.Replace(line, @"\s+", " ").Trim();
        return Truncate(normalized, 220);
    }

    private static bool LooksLikeMetadataLine(string line)
    {
        if (string.IsNullOrWhiteSpace(line))
        {
            return true;
        }

        var normalized = line.Trim();

        if (Regex.IsMatch(normalized, @"^\d{1,2}/\d{1,2}(/\d{2,4})?$"))
        {
            return true;
        }

        if (Regex.IsMatch(normalized, @"\baula\b", RegexOptions.IgnoreCase) && normalized.Length <= 80)
        {
            return true;
        }

        var letters = normalized.Where(char.IsLetter).ToArray();
        if (letters.Length >= 8 && letters.Count(char.IsUpper) >= letters.Length * 0.75)
        {
            return true;
        }

        return false;
    }

    private static IEnumerable<string> BuildStudyChunks(string text)
    {
        var paragraphs = text
            .Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(paragraph => paragraph.Length >= 40)
            .Where(paragraph => !LooksLikeHeading(paragraph))
            .Where(paragraph => !LooksLikeMetadataLine(paragraph))
            .ToList();

        foreach (var paragraph in paragraphs)
        {
            yield return paragraph;
        }

        var sentenceChunks = Regex
            .Split(text, @"(?<=[.!?])\s+")
            .Select(sentence => sentence.Trim())
            .Where(sentence => sentence.Length >= 30)
            .Where(sentence => !LooksLikeHeading(sentence))
            .Where(sentence => !LooksLikeMetadataLine(sentence))
            .Chunk(2)
            .Select(chunk => string.Join(" ", chunk));

        foreach (var chunk in sentenceChunks)
        {
            if (chunk.Length >= 40)
            {
                yield return chunk;
            }
        }
    }

    private static string BuildFallbackTaskDescription(Summary summary, GeneratedStudyMaterial material)
    {
        var builder = new StringBuilder();
        builder.AppendLine($"Revise o resumo \"{summary.Title}\" com foco em cobranca academica de alto nivel.");
        builder.AppendLine();
        builder.AppendLine("Identificacao do tema:");
        builder.AppendLine($"- Tema principal: {material.ThemeIdentification.MainTheme}");

        foreach (var subtheme in material.ThemeIdentification.CentralSubthemes.Take(5))
        {
            builder.AppendLine($"- Subtema central: {subtheme}");
        }

        builder.AppendLine($"- Profundidade percebida: {material.ThemeIdentification.PerceivedDepth}");
        builder.AppendLine();
        builder.AppendLine("Perguntas de prova:");

        foreach (var question in material.StudyQuestions.Take(5))
        {
            builder.AppendLine($"- {question.Prompt}");
        }

        if (material.WeakPoints.Count > 0)
        {
            builder.AppendLine();
            builder.AppendLine("Pontos fracos do resumo:");

            foreach (var weakPoint in material.WeakPoints.Take(5))
            {
                builder.AppendLine($"- {weakPoint}");
            }
        }

        return builder.ToString().Trim();
    }

    private static string? ExtractErrorMessage(string responseContent)
    {
        try
        {
            using var document = JsonDocument.Parse(responseContent);

            if (document.RootElement.TryGetProperty("error", out var plainErrorElement) &&
                plainErrorElement.ValueKind == JsonValueKind.String)
            {
                return plainErrorElement.GetString();
            }

            if (document.RootElement.TryGetProperty("error", out var errorElement))
            {
                if (errorElement.ValueKind == JsonValueKind.String)
                {
                    return errorElement.GetString();
                }

                if (errorElement.TryGetProperty("message", out var messageElement))
                {
                    return messageElement.GetString();
                }
            }

            if (document.RootElement.TryGetProperty("message", out var rootMessageElement))
            {
                return rootMessageElement.GetString();
            }
        }
        catch
        {
            return null;
        }

        return null;
    }

    private static string HtmlToPlainText(string html)
    {
        if (string.IsNullOrWhiteSpace(html))
        {
            return string.Empty;
        }

        var withLineBreaks = Regex.Replace(html, @"<br\s*/?>", "\n", RegexOptions.IgnoreCase);
        withLineBreaks = Regex.Replace(withLineBreaks, @"</(p|div|li|ul|ol|h1|h2|h3|h4|h5|h6)>", "\n", RegexOptions.IgnoreCase);
        var withoutTags = Regex.Replace(withLineBreaks, "<[^>]+>", " ");
        var decoded = System.Net.WebUtility.HtmlDecode(withoutTags);
        var normalized = Regex.Replace(decoded, @"[ \t]+", " ");
        normalized = Regex.Replace(normalized, @"\n{2,}", "\n");
        return normalized.Trim();
    }

    private static int CountWords(string plainText)
    {
        if (string.IsNullOrWhiteSpace(plainText))
        {
            return 0;
        }

        return Regex.Matches(plainText, @"\b[\p{L}\p{N}]+\b").Count;
    }

    private static string Truncate(string value, int maxLength)
    {
        if (value.Length <= maxLength)
        {
            return value;
        }

        return value[..(maxLength - 3)].TrimEnd() + "...";
    }
}

public class GeneratedStudyMaterial
{
    public ThemeIdentification ThemeIdentification { get; set; } = new();
    public string DeckName { get; set; } = string.Empty;
    public string DeckDescription { get; set; } = string.Empty;
    public List<GeneratedFlashcard> Flashcards { get; set; } = [];
    public List<GeneratedStudyQuestion> StudyQuestions { get; set; } = [];
    public List<string> WeakPoints { get; set; } = [];
    public string TaskTitle { get; set; } = string.Empty;
    public string TaskDescription { get; set; } = string.Empty;
}

public class ThemeIdentification
{
    public string MainTheme { get; set; } = string.Empty;
    public List<string> CentralSubthemes { get; set; } = [];
    public string PerceivedDepth { get; set; } = string.Empty;
}

public class GeneratedFlashcard
{
    public string Front { get; set; } = string.Empty;
    public string Back { get; set; } = string.Empty;
    public string? Hint { get; set; }
}

public class GeneratedStudyQuestion
{
    public string Prompt { get; set; } = string.Empty;
    public string ExpectedAnswer { get; set; } = string.Empty;
}

internal class ExtractedStudyPlan
{
    public ThemeIdentification ThemeIdentification { get; set; } = new();
    public List<string> WeakPoints { get; set; } = [];
    public List<SummaryEvidence> Evidence { get; set; } = [];
    public string SourceContext { get; set; } = string.Empty;
}

public class StudyMaterialOutline
{
    public List<string> HighYieldTopics { get; set; } = [];
    public List<string> ExamTraps { get; set; } = [];
    public List<string> ClinicalLinks { get; set; } = [];
}

public class StructuredSummaryContext
{
    public string Title { get; set; } = string.Empty;
    public string Subject { get; set; } = string.Empty;
    public List<string> Tags { get; set; } = [];
    public List<StructuredSection> Sections { get; set; } = [];
}

public class StructuredSection
{
    public string Heading { get; set; } = string.Empty;
    public List<string> KeyPoints { get; set; } = [];
}

internal class SummaryEvidence
{
    public string Primary { get; set; } = string.Empty;
    public string Support { get; set; } = string.Empty;
    public string TopicHint { get; set; } = string.Empty;
}

internal class SingleFlashcardPayload
{
    public GeneratedFlashcard? Flashcard { get; set; }
}

internal class SingleQuestionPayload
{
    public GeneratedStudyQuestion? Question { get; set; }
}

internal class FlashcardsPayload
{
    public string? DeckName { get; set; }
    public string? DeckDescription { get; set; }
    public List<GeneratedFlashcard>? Flashcards { get; set; }
}

internal class QuestionsPayload
{
    public ThemeIdentification? ThemeIdentification { get; set; }
    public string? DeckName { get; set; }
    public string? DeckDescription { get; set; }
    public List<GeneratedStudyQuestion>? StudyQuestions { get; set; }
    public List<string>? WeakPoints { get; set; }
    public string? TaskTitle { get; set; }
    public string? TaskDescription { get; set; }
}

internal class ExtractionPayload
{
    public ThemeIdentification? ThemeIdentification { get; set; }
    public List<string>? WeakPoints { get; set; }
    public List<ExtractionEvidenceItem>? Evidence { get; set; }
}

internal class ExtractionEvidenceItem
{
    public string TopicHint { get; set; } = string.Empty;
    public string Primary { get; set; } = string.Empty;
    public string Support { get; set; } = string.Empty;
}

internal class OllamaGenerateResponse
{
    [JsonPropertyName("response")]
    public string? Response { get; set; }
}

internal class RemoteChatCompletionResponse
{
    [JsonPropertyName("choices")]
    public List<RemoteChoice> Choices { get; set; } = [];
}

internal class RemoteChoice
{
    [JsonPropertyName("message")]
    public RemoteMessage? Message { get; set; }
}

internal class RemoteMessage
{
    [JsonPropertyName("content")]
    public string? Content { get; set; }
}

internal enum AiBackend
{
    Remote,
    Ollama
}

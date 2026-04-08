using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StudyBuddyHub.Domain.Entities;
using StudyBuddyHub.Domain.Entities.Enums;
using StudyBuddyHub.Infra.Data.Context;
using StudyBuddyHub.WebApi.Models.Summaries;
using StudyBuddyHub.WebApi.Services;

namespace StudyBuddyHub.WebApi.Controllers;

[Authorize]
[ApiController]
[Route("api/summaries")]
public class SummariesController : ControllerBase
{
    private const int MaxContentLength = 100_000;
    private readonly AppDbContext _dbContext;
    private readonly SummaryStudyMaterialGenerator _studyMaterialGenerator;

    public SummariesController(AppDbContext dbContext, SummaryStudyMaterialGenerator studyMaterialGenerator)
    {
        _dbContext = dbContext;
        _studyMaterialGenerator = studyMaterialGenerator;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var summaries = await _dbContext.Summaries
            .AsNoTracking()
            .Include(x => x.Subject)
            .OrderByDescending(x => x.UpdatedAt ?? x.CreatedAt)
            .ToListAsync(cancellationToken);

        return Ok(summaries);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id, CancellationToken cancellationToken)
    {
        var summary = await _dbContext.Summaries
            .AsNoTracking()
            .Include(x => x.Subject)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (summary is null)
        {
            return NotFound("Resumo nao encontrado.");
        }

        return Ok(summary);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] UpsertSummaryRequest? request, CancellationToken cancellationToken)
    {
        if (request is null)
        {
            return BadRequest("Corpo da requisicao invalido.");
        }

        var validationError = ValidateRequest(request);
        if (validationError is not null)
        {
            return BadRequest(validationError);
        }

        if (!await _dbContext.Subjects.AnyAsync(x => x.Id == request.SubjectId, cancellationToken))
        {
            return BadRequest("Materia informada nao existe.");
        }

        var summary = new Summary();
        ApplyRequest(summary, request);

        await _dbContext.Summaries.AddAsync(summary, cancellationToken);

        try
        {
            await SaveSummaryChangesAsync(cancellationToken);
        }
        catch (InvalidOperationException exception)
        {
            return BadRequest(exception.Message);
        }

        return CreatedAtAction(nameof(GetById), new { id = summary.Id }, summary);
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpsertSummaryRequest? request, CancellationToken cancellationToken)
    {
        if (request is null)
        {
            return BadRequest("Corpo da requisicao invalido.");
        }

        var validationError = ValidateRequest(request);
        if (validationError is not null)
        {
            return BadRequest(validationError);
        }

        var existing = await _dbContext.Summaries.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (existing is null)
        {
            return NotFound("Resumo nao encontrado.");
        }

        if (!await _dbContext.Subjects.AnyAsync(x => x.Id == request.SubjectId, cancellationToken))
        {
            return BadRequest("Materia informada nao existe.");
        }

        ApplyRequest(existing, request);

        try
        {
            await SaveSummaryChangesAsync(cancellationToken);
        }
        catch (InvalidOperationException exception)
        {
            return BadRequest(exception.Message);
        }

        return NoContent();
    }

    [HttpPost("{id:guid}/study-material")]
    public async Task<IActionResult> GenerateStudyMaterial(
        Guid id,
        [FromBody] GenerateStudyMaterialRequest? request,
        CancellationToken cancellationToken)
    {
        var summary = await _dbContext.Summaries
            .AsNoTracking()
            .Include(x => x.Subject)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (summary is null)
        {
            return NotFound("Resumo nao encontrado.");
        }

        GeneratedStudyMaterial material;

        try
        {
            material = await _studyMaterialGenerator.GenerateAsync(
                summary,
                request?.FlashcardCount ?? 5,
                request?.QuestionCount ?? 5,
                cancellationToken);
        }
        catch (InvalidOperationException exception)
        {
            return BadRequest(exception.Message);
        }

        var deckMarker = $"[summary:{summary.Id}]";
        var taskMarker = $"[summary-task:{summary.Id}]";

        var existingDeck = await _dbContext.Decks
            .Include(x => x.Cards)
            .Include(x => x.Questions)
            .FirstOrDefaultAsync(
                x => x.SubjectId == summary.SubjectId &&
                     x.Description != null &&
                     x.Description.Contains(deckMarker),
                cancellationToken);

        if (existingDeck is null)
        {
            existingDeck = new FlashcardDeck
            {
                SubjectId = summary.SubjectId,
                Name = material.DeckName,
                Description = $"{material.DeckDescription} {deckMarker}",
                MasteryLevel = 0,
            };

            await _dbContext.Decks.AddAsync(existingDeck, cancellationToken);
        }
        else
        {
            if (existingDeck.Cards.Count > 0)
            {
                _dbContext.Flashcards.RemoveRange(existingDeck.Cards);
            }

            if (existingDeck.Questions.Count > 0)
            {
                _dbContext.StudyQuestions.RemoveRange(existingDeck.Questions);
            }

            existingDeck.Name = material.DeckName;
            existingDeck.Description = $"{material.DeckDescription} {deckMarker}";
            existingDeck.MasteryLevel = 0;
            existingDeck.LastStudiedAt = null;
        }

        await _dbContext.SaveChangesAsync(cancellationToken);

        var generatedCards = material.Flashcards.Select(card => new Flashcard
        {
            DeckId = existingDeck.Id,
            Front = card.Front,
            Back = card.Back,
            Hint = card.Hint,
            IsNew = true,
            NextReviewAt = null,
        }).ToList();

        await _dbContext.Flashcards.AddRangeAsync(generatedCards, cancellationToken);

        var generatedQuestions = material.StudyQuestions.Select((question, index) => new StudyQuestion
        {
            SummaryId = summary.Id,
            DeckId = existingDeck.Id,
            SortOrder = index,
            Prompt = question.Prompt,
            ExpectedAnswer = question.ExpectedAnswer,
        }).ToList();

        if (generatedQuestions.Count > 0)
        {
            await _dbContext.StudyQuestions.AddRangeAsync(generatedQuestions, cancellationToken);
        }

        var existingTask = await _dbContext.Tasks.FirstOrDefaultAsync(
            x => x.SubjectId == summary.SubjectId &&
                 x.Description != null &&
                 x.Description.Contains(taskMarker),
            cancellationToken);

        if (existingTask is null)
        {
            existingTask = new StudyTask
            {
                SubjectId = summary.SubjectId,
                Title = material.TaskTitle,
                Description = $"{material.TaskDescription}\n\n{taskMarker}",
                DueDate = DateTime.UtcNow.AddDays(1),
                Completed = false,
                Type = TaskType.Study,
                Priority = TaskPriority.Medium,
            };

            await _dbContext.Tasks.AddAsync(existingTask, cancellationToken);
        }
        else
        {
            existingTask.Title = material.TaskTitle;
            existingTask.Description = $"{material.TaskDescription}\n\n{taskMarker}";
            existingTask.DueDate = DateTime.UtcNow.AddDays(1);
            existingTask.Completed = false;
            existingTask.Type = TaskType.Study;
            existingTask.Priority = TaskPriority.Medium;
        }

        await _dbContext.SaveChangesAsync(cancellationToken);

        return Ok(new GenerateStudyMaterialResponse
        {
            DeckId = existingDeck.Id,
            DeckName = existingDeck.Name,
            TaskId = existingTask.Id,
            TaskTitle = existingTask.Title,
            FlashcardsGenerated = generatedCards.Count,
            SuggestedQuestions = material.StudyQuestions.Select(question => question.Prompt).ToArray(),
        });
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var existing = await _dbContext.Summaries.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (existing is null)
        {
            return NotFound("Resumo nao encontrado.");
        }

        _dbContext.Summaries.Remove(existing);
        await _dbContext.SaveChangesAsync(cancellationToken);

        return NoContent();
    }

    private static string? ValidateRequest(UpsertSummaryRequest request)
    {
        if (request.SubjectId == Guid.Empty)
        {
            return "Selecione uma materia valida para o resumo.";
        }

        if (string.IsNullOrWhiteSpace(request.Title))
        {
            return "Informe um titulo para o resumo.";
        }

        if (request.Title.Trim().Length > 200)
        {
            return "O titulo do resumo deve ter no maximo 200 caracteres.";
        }

        if ((request.Excerpt ?? string.Empty).Trim().Length > 1000)
        {
            return "O resumo curto deve ter no maximo 1000 caracteres.";
        }

        if ((request.Tags ?? string.Empty).Trim().Length > 500)
        {
            return "As tags devem ter no maximo 500 caracteres.";
        }

        if ((request.Template ?? string.Empty).Trim().Length > 100)
        {
            return "O template informado e invalido.";
        }

        if ((request.Content ?? string.Empty).Length > MaxContentLength)
        {
            return $"O conteudo do resumo excede o limite suportado pela API ({MaxContentLength} caracteres).";
        }

        return null;
    }

    private static void ApplyRequest(Summary summary, UpsertSummaryRequest request)
    {
        summary.SubjectId = request.SubjectId;
        summary.Title = request.Title.Trim();
        summary.Excerpt = (request.Excerpt ?? string.Empty).Trim();
        summary.Content = (request.Content ?? string.Empty).Trim();
        summary.Tags = (request.Tags ?? string.Empty).Trim();
        summary.Template = string.IsNullOrWhiteSpace(request.Template) ? null : request.Template.Trim();
    }

    private async Task SaveSummaryChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await _dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            throw new InvalidOperationException("Nao foi possivel salvar o resumo com os dados informados.");
        }
    }
}

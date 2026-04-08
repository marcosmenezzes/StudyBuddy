import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CreateFlashcardDialog } from "@/components/dialogs/CreateFlashcardDialog";
import { apiRequest } from "@/lib/api";
import type { DeckDto, FlashcardDto, StudyQuestionDto, TaskDto } from "@/lib/models";
import { formatRelativeDate } from "@/lib/presenters";
import { ConfirmDeleteButton } from "@/components/common/ConfirmDeleteButton";
import {
  AlertTriangle,
  ArrowLeft,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileWarning,
  Layers3,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Zap,
} from "lucide-react";

type StudyInsights = {
  mainTheme: string | null;
  centralSubthemes: string[];
  perceivedDepth: string | null;
  weakPoints: string[];
};

function extractSummaryIdFromDeckDescription(description?: string | null) {
  if (!description) {
    return null;
  }

  return description.match(/\[summary:([^\]]+)\]/i)?.[1] ?? null;
}

function parseStudyInsights(description?: string | null): StudyInsights {
  if (!description) {
    return {
      mainTheme: null,
      centralSubthemes: [],
      perceivedDepth: null,
      weakPoints: [],
    };
  }

  const lines = description
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const centralSubthemes: string[] = [];
  const weakPoints: string[] = [];
  let mainTheme: string | null = null;
  let perceivedDepth: string | null = null;
  let currentSection: "theme" | "questions" | "weak-points" | null = null;

  for (const line of lines) {
    if (line === "Identificacao do tema:") {
      currentSection = "theme";
      continue;
    }

    if (line === "Perguntas de prova:") {
      currentSection = "questions";
      continue;
    }

    if (line === "Pontos fracos do resumo:") {
      currentSection = "weak-points";
      continue;
    }

    if (currentSection === "theme" && line.startsWith("- Tema principal:")) {
      mainTheme = line.replace("- Tema principal:", "").trim() || null;
      continue;
    }

    if (currentSection === "theme" && line.startsWith("- Subtema central:")) {
      const subtheme = line.replace("- Subtema central:", "").trim();

      if (subtheme) {
        centralSubthemes.push(subtheme);
      }

      continue;
    }

    if (currentSection === "theme" && line.startsWith("- Profundidade percebida:")) {
      perceivedDepth = line.replace("- Profundidade percebida:", "").trim() || null;
      continue;
    }

    if (currentSection === "weak-points" && line.startsWith("- ")) {
      weakPoints.push(line.replace("- ", "").trim());
    }
  }

  return {
    mainTheme,
    centralSubthemes,
    perceivedDepth,
    weakPoints,
  };
}

export default function FlashcardEstudo() {
  const { deckId } = useParams<{ deckId: string }>();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [answered, setAnswered] = useState<Record<string, string>>({});
  const [openQuestionId, setOpenQuestionId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("flashcards");

  const { data, isLoading } = useQuery({
    queryKey: ["flashcard-study", deckId],
    queryFn: async () => {
      const decks = await apiRequest<DeckDto[]>("/api/decks");
      const selectedDeck = deckId ? decks.find((deck) => deck.id === deckId) : decks[0];

      if (!selectedDeck) {
        return {
          deck: null,
          cards: [],
          task: null,
          insights: parseStudyInsights(null),
        };
      }

      const summaryId = extractSummaryIdFromDeckDescription(selectedDeck.description);
      let task: TaskDto | null = null;

      if (summaryId) {
        const tasks = await apiRequest<TaskDto[]>("/api/tasks");
        task = tasks.find((item) => item.description?.includes(`[summary-task:${summaryId}]`)) ?? null;
      }

      return {
        deck: selectedDeck,
        cards: selectedDeck.cards ?? [],
        task,
        insights: parseStudyInsights(task?.description),
      };
    },
  });

  const createCard = useMutation({
    mutationFn: (payload: { front: string; back: string; type: string }) =>
      apiRequest<FlashcardDto>("/api/flashcards", {
        method: "POST",
        body: JSON.stringify({
          deckId: data?.deck?.id,
          front: payload.front,
          back: payload.back,
          hint: payload.type,
          isNew: true,
          nextReviewAt: new Date().toISOString(),
        }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["flashcard-study", deckId] });
      await queryClient.invalidateQueries({ queryKey: ["decks-page"] });
    },
  });

  const deleteCard = useMutation({
    mutationFn: (cardId: string) => apiRequest<void>(`/api/flashcards/${cardId}`, { method: "DELETE" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["flashcard-study", deckId] });
      await queryClient.invalidateQueries({ queryKey: ["decks-page"] });
      setCurrentIndex(0);
      setShowAnswer(false);
      setAnswered({});
    },
  });

  const updateCard = useMutation({
    mutationFn: (payload: { id: string; front: string; back: string; type: string }) =>
      apiRequest<void>(`/api/flashcards/${payload.id}`, {
        method: "PUT",
        body: JSON.stringify({
          id: payload.id,
          deckId: data?.deck?.id,
          front: payload.front,
          back: payload.back,
          hint: payload.type,
          isNew: currentCard?.isNew ?? false,
          nextReviewAt: currentCard?.nextReviewAt ?? null,
        }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["flashcard-study", deckId] });
      await queryClient.invalidateQueries({ queryKey: ["decks-page"] });
    },
  });

  const cards = data?.cards ?? [];
  const questions = data?.deck?.questions ?? [];
  const task = data?.task ?? null;
  const insights = data?.insights ?? parseStudyInsights(null);
  const currentCard = cards[currentIndex];
  const progress = cards.length ? (Object.keys(answered).length / cards.length) * 100 : 0;
  const isFinished = cards.length > 0 && Object.keys(answered).length === cards.length;
  const availableTabs = useMemo(
    () => ({
      flashcards: cards.length > 0,
      questions: questions.length > 0,
      theme: Boolean(insights.mainTheme || insights.centralSubthemes.length > 0 || insights.perceivedDepth),
      weakPoints: insights.weakPoints.length > 0,
    }),
    [cards.length, insights, questions.length],
  );

  useEffect(() => {
    const focusSection = location.state?.focusSection as string | undefined;

    if (focusSection === "questions" && availableTabs.questions) {
      setActiveTab("questions");
      setOpenQuestionId((currentOpenId) => currentOpenId ?? questions[0]?.id ?? null);
      return;
    }

    if (focusSection === "weak-points" && availableTabs.weakPoints) {
      setActiveTab("weak-points");
      return;
    }

    if (focusSection === "theme" && availableTabs.theme) {
      setActiveTab("theme");
      return;
    }

    if (!availableTabs.flashcards && availableTabs.questions) {
      setActiveTab("questions");
    }
  }, [availableTabs, location.state, questions]);

  const handleAnswer = (quality: string) => {
    if (!currentCard) {
      return;
    }

    setAnswered((prev) => ({ ...prev, [currentCard.id]: quality }));
    setShowAnswer(false);

    if (currentIndex < cards.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setShowAnswer(false);
    setAnswered({});
  };

  if (isLoading) {
    return (
      <AppLayout>
        <div className="mb-6 space-y-4">
          <Skeleton className="h-5 w-40" />
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-2">
              <Skeleton className="h-8 w-48" />
              <Skeleton className="h-4 w-36" />
            </div>
            <div className="flex gap-2">
              <Skeleton className="h-9 w-28" />
              <Skeleton className="h-9 w-28" />
              <Skeleton className="h-9 w-28" />
            </div>
          </div>
          <Skeleton className="h-2 w-full" />
        </div>
        <div className="mx-auto max-w-4xl">
          <Skeleton className="h-10 w-80 rounded-xl" />
          <Skeleton className="mt-6 h-[380px] w-full rounded-2xl" />
        </div>
      </AppLayout>
    );
  }

  if (!data?.deck) {
    return (
      <AppLayout>
        <div className="max-w-lg mx-auto py-12 text-center">
          <h1 className="text-2xl font-bold text-foreground mb-2">Nenhum deck encontrado</h1>
          <p className="text-muted-foreground mb-6">Crie um deck antes de iniciar uma sessao de estudo.</p>
          <Link to="/flashcards"><Button>Voltar aos decks</Button></Link>
        </div>
      </AppLayout>
    );
  }

  if (cards.length === 0) {
    return (
      <AppLayout>
        <div className="max-w-lg mx-auto py-12 text-center">
          <h1 className="text-2xl font-bold text-foreground mb-2">{data.deck.name}</h1>
          <p className="text-muted-foreground mb-6">Esse deck ainda nao possui cards.</p>
          <CreateFlashcardDialog
            onSave={(payload) => createCard.mutate(payload)}
            trigger={
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Criar primeiro card
              </Button>
            }
          />
        </div>
      </AppLayout>
    );
  }

  if (isFinished) {
    const easy = Object.values(answered).filter((value) => value === "easy").length;
    const good = Object.values(answered).filter((value) => value === "good").length;
    const hard = Object.values(answered).filter((value) => value === "hard").length;

    return (
      <AppLayout>
        <div className="max-w-lg mx-auto py-12 text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-success/20 mx-auto mb-6">
            <CheckCircle2 className="h-10 w-10 text-success" />
          </div>
          <h1 className="text-2xl font-bold text-foreground mb-2">Sessao concluida</h1>
          <p className="text-muted-foreground mb-8">Voce revisou {cards.length} cards de {data.deck.name}.</p>

          <div className="grid grid-cols-3 gap-4 mb-8">
            <div className="rounded-xl border border-border bg-card p-4"><p className="text-2xl font-bold text-success">{easy}</p><p className="text-xs text-muted-foreground">Facil</p></div>
            <div className="rounded-xl border border-border bg-card p-4"><p className="text-2xl font-bold text-primary">{good}</p><p className="text-xs text-muted-foreground">Bom</p></div>
            <div className="rounded-xl border border-border bg-card p-4"><p className="text-2xl font-bold text-accent">{hard}</p><p className="text-xs text-muted-foreground">Dificil</p></div>
          </div>

          <div className="flex gap-3 justify-center">
            <Button variant="outline" onClick={handleRestart} className="gap-2">
              <RotateCcw className="h-4 w-4" />
              Revisar novamente
            </Button>
            <Link to="/flashcards"><Button>Voltar aos decks</Button></Link>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="mb-6">
        <Link to="/flashcards" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4">
          <ArrowLeft className="h-4 w-4" />
          Voltar para flashcards
        </Link>

        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-foreground">{data.deck.name}</h1>
            <p className="text-sm text-muted-foreground">
              Card {currentIndex + 1} de {cards.length}
              {data.deck.lastStudiedAt ? ` • estudado ${formatRelativeDate(data.deck.lastStudiedAt)}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <CreateFlashcardDialog
              onSave={(payload) => createCard.mutate(payload)}
              trigger={<Button variant="outline" size="sm" className="gap-2"><Plus className="h-4 w-4" />Novo card</Button>}
            />
            <CreateFlashcardDialog
              title="Editar Card"
              submitLabel="Salvar Alteracoes"
              initialValues={{
                front: currentCard?.front ?? "",
                back: currentCard?.back ?? "",
                type: currentCard?.hint ?? "concept",
              }}
              onSave={(payload) => {
                if (currentCard) {
                  updateCard.mutate({ id: currentCard.id, ...payload });
                }
              }}
              trigger={
                <Button variant="outline" size="sm" className="gap-2" disabled={!currentCard}>
                  <Pencil className="h-4 w-4" />
                  Editar card
                </Button>
              }
            />
            <ConfirmDeleteButton
              title="Excluir flashcard"
              description="O flashcard atual sera removido permanentemente."
              onConfirm={() => {
                if (currentCard) {
                  deleteCard.mutate(currentCard.id);
                }
              }}
              className="gap-2"
              variant="outline"
              size="sm"
              disabled={!currentCard}
            >
              <Trash2 className="h-4 w-4" />
              Excluir card
            </ConfirmDeleteButton>
            <Button variant="outline" size="sm" onClick={handleRestart} className="gap-2">
              <RotateCcw className="h-4 w-4" />
              Reiniciar
            </Button>
          </div>
        </div>

        <Progress value={progress} className="mt-4 h-2" />
      </div>

      <div className="mx-auto max-w-4xl">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6 flex h-auto flex-wrap justify-start gap-2 rounded-2xl bg-muted/70 p-2">
            <TabsTrigger value="flashcards" className="gap-2 rounded-xl">
              <Layers3 className="h-4 w-4" />
              Flashcards
            </TabsTrigger>
            <TabsTrigger value="questions" className="gap-2 rounded-xl" disabled={!availableTabs.questions}>
              <BrainCircuit className="h-4 w-4" />
              Perguntas
            </TabsTrigger>
            <TabsTrigger value="theme" className="gap-2 rounded-xl" disabled={!availableTabs.theme}>
              <Sparkles className="h-4 w-4" />
              Tema
            </TabsTrigger>
            <TabsTrigger value="weak-points" className="gap-2 rounded-xl" disabled={!availableTabs.weakPoints}>
              <FileWarning className="h-4 w-4" />
              Pontos fracos
            </TabsTrigger>
          </TabsList>

          <TabsContent value="flashcards">
            <div className="max-w-2xl mx-auto">
              <div
                className="flashcard-scene min-h-[350px] cursor-pointer"
                onClick={() => setShowAnswer((prev) => !prev)}
              >
                <div className={`flashcard-inner ${showAnswer ? "is-flipped" : ""}`}>
                  <div className="flashcard-face rounded-2xl border border-border bg-card p-8 hover:shadow-card-hover">
                    <div className="mb-8 flex w-full items-start justify-between">
                      <span className="inline-flex items-center rounded-full border border-primary/15 bg-primary-light px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                        Pergunta
                      </span>
                      <span className="text-xs text-muted-foreground">Toque para virar</span>
                    </div>

                    <div className="flex flex-1 flex-col items-center justify-center">
                      <h2 className="max-w-xl text-balance text-2xl font-semibold leading-tight text-foreground md:text-3xl">
                        {currentCard?.front}
                      </h2>
                    </div>

                    <div className="mt-8 flex w-full items-center justify-center gap-2 text-sm text-muted-foreground">
                      <Eye className="h-4 w-4" />
                      Clique para ver a resposta
                    </div>
                  </div>

                  <div className="flashcard-face flashcard-face-back rounded-2xl border border-border bg-card p-8 hover:shadow-card-hover">
                    <div className="mb-8 flex w-full items-start justify-between">
                      <span className="inline-flex items-center rounded-full border border-success/15 bg-success-light px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-success">
                        Resposta
                      </span>
                      <span className="text-xs text-muted-foreground">Toque para voltar</span>
                    </div>

                    <div className="flex flex-1 items-center justify-center w-full">
                      <div className="w-full max-w-xl text-left">
                        <p className="whitespace-pre-line text-lg leading-relaxed text-foreground md:text-xl">{currentCard?.back}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {showAnswer && (
                <div className="flex justify-center gap-3 mt-6">
                  <Button variant="outline" className="gap-2 border-accent/50 text-accent hover:bg-accent/10" onClick={() => handleAnswer("hard")}>
                    <ThumbsDown className="h-4 w-4" />
                    Dificil
                  </Button>
                  <Button variant="outline" className="gap-2 border-primary/50 text-primary hover:bg-primary/10" onClick={() => handleAnswer("good")}>
                    <ThumbsUp className="h-4 w-4" />
                    Bom
                  </Button>
                  <Button className="gap-2 bg-success hover:bg-success/90 text-success-foreground" onClick={() => handleAnswer("easy")}>
                    <Zap className="h-4 w-4" />
                    Facil
                  </Button>
                </div>
              )}

              <div className="flex justify-between mt-8">
                <Button variant="ghost" size="sm" disabled={currentIndex === 0} onClick={() => { setCurrentIndex((prev) => prev - 1); setShowAnswer(false); }} className="gap-1">
                  <ChevronLeft className="h-4 w-4" />
                  Anterior
                </Button>
                <Button variant="ghost" size="sm" disabled={currentIndex === cards.length - 1} onClick={() => { setCurrentIndex((prev) => prev + 1); setShowAnswer(false); }} className="gap-1">
                  Proximo
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="questions">
            <section className="rounded-2xl border border-border bg-card p-6 shadow-card">
              <div className="mb-5 flex items-start justify-between gap-4">
                <div>
                  <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-accent/20 bg-accent-light px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                    <BrainCircuit className="h-3.5 w-3.5" />
                    Perguntas de prova
                  </div>
                  <h2 className="text-lg font-semibold text-foreground">Treino separado dos flashcards</h2>
                  <p className="text-sm text-muted-foreground">
                    Perguntas discursivas para revisar o resumo em nivel academico e tecnico.
                  </p>
                </div>
                <span className="text-xs text-muted-foreground">{questions.length} pergunta(s)</span>
              </div>

              <div className="space-y-3">
                {questions.map((question, index) => {
                  const isOpen = openQuestionId === question.id;

                  return (
                    <QuestionCard
                      key={question.id}
                      question={question}
                      index={index}
                      isOpen={isOpen}
                      onToggle={() => setOpenQuestionId(isOpen ? null : question.id)}
                    />
                  );
                })}
              </div>
            </section>
          </TabsContent>

          <TabsContent value="theme">
            <section className="rounded-2xl border border-border bg-card p-6 shadow-card">
              <div className="mb-5 flex items-start gap-4">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-foreground">Identificacao do tema</h2>
                  <p className="text-sm text-muted-foreground">Leitura estrutural do resumo para orientar a revisao.</p>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-border bg-background/80 p-5">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Tema principal</p>
                  <p className="text-base font-semibold text-foreground">{insights.mainTheme ?? data.deck.name}</p>
                </div>

                <div className="rounded-2xl border border-border bg-background/80 p-5">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Profundidade percebida</p>
                  <p className="text-sm leading-7 text-foreground">
                    {insights.perceivedDepth ?? "A IA ainda nao registrou uma nota de profundidade para este material."}
                  </p>
                </div>
              </div>

              <div className="mt-5 rounded-2xl border border-border bg-background/80 p-5">
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Subtemas centrais</p>
                {insights.centralSubthemes.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {insights.centralSubthemes.map((subtheme) => (
                      <span key={subtheme} className="inline-flex rounded-full border border-border bg-card px-3 py-1 text-sm text-foreground">
                        {subtheme}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">Nenhum subtema estruturado foi identificado para este resumo.</p>
                )}
              </div>
            </section>
          </TabsContent>

          <TabsContent value="weak-points">
            <section className="rounded-2xl border border-border bg-card p-6 shadow-card">
              <div className="mb-5 flex items-start gap-4">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-warning/15 text-warning">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-foreground">Pontos fracos do resumo</h2>
                  <p className="text-sm text-muted-foreground">Lacunas e pontos superficiais que ainda podem ser cobrados em prova.</p>
                </div>
              </div>

              <div className="space-y-3">
                {insights.weakPoints.map((weakPoint, index) => (
                  <div key={`${weakPoint}-${index}`} className="rounded-2xl border border-border bg-background/80 p-4">
                    <p className="text-sm leading-7 text-foreground">{weakPoint}</p>
                  </div>
                ))}
              </div>
            </section>
          </TabsContent>
        </Tabs>

        {task && (
          <div className="mt-6 rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground shadow-card">
            Tarefa vinculada: <span className="font-medium text-foreground">{task.title}</span>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

function QuestionCard({
  question,
  index,
  isOpen,
  onToggle,
}: {
  question: StudyQuestionDto;
  index: number;
  isOpen: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="rounded-2xl border border-border bg-background/80 p-4">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-start justify-between gap-4 text-left"
      >
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Questao {index + 1}
          </p>
          <h3 className="text-base font-semibold leading-7 text-foreground">{question.prompt}</h3>
        </div>
        <ChevronDown className={`mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div className="mt-4 rounded-xl border border-border bg-card p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary">Resposta esperada</p>
          <p className="whitespace-pre-line text-sm leading-7 text-foreground">{question.expectedAnswer}</p>
        </div>
      )}
    </div>
  );
}

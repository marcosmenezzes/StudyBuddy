import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { CreateDeckDialog } from "@/components/dialogs/CreateDeckDialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Brain, ChevronRight, Layers, Pencil, Play, RotateCcw, Trash2 } from "lucide-react";
import { apiRequest } from "@/lib/api";
import type { DeckDto, SubjectDto } from "@/lib/models";
import { summarizeDeck } from "@/lib/presenters";
import { ConfirmDeleteButton } from "@/components/common/ConfirmDeleteButton";

export default function Flashcards() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["decks-page"],
    queryFn: async () => {
      const [decks, subjects] = await Promise.all([
        apiRequest<DeckDto[]>("/api/decks"),
        apiRequest<SubjectDto[]>("/api/subjects"),
      ]);

      return { decks, subjects };
    },
  });

  const createDeck = useMutation({
    mutationFn: (payload: { name: string; subject: string; description: string }) =>
      apiRequest<DeckDto>("/api/decks", {
        method: "POST",
        body: JSON.stringify({
          subjectId: payload.subject,
          name: payload.name,
          description: payload.description || null,
          masteryLevel: 0,
          lastStudiedAt: null,
        }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["decks-page"] });
    },
  });

  const deleteDeck = useMutation({
    mutationFn: (deckId: string) => apiRequest<void>(`/api/decks/${deckId}`, { method: "DELETE" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["decks-page"] });
      await queryClient.invalidateQueries({ queryKey: ["flashcard-study"] });
    },
  });

  const updateDeck = useMutation({
    mutationFn: (payload: { id: string; name: string; subject: string; description: string; masteryLevel: number; lastStudiedAt?: string | null }) =>
      apiRequest<void>(`/api/decks/${payload.id}`, {
        method: "PUT",
        body: JSON.stringify({
          id: payload.id,
          subjectId: payload.subject,
          name: payload.name,
          description: payload.description || null,
          masteryLevel: payload.masteryLevel,
          lastStudiedAt: payload.lastStudiedAt ?? null,
        }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["decks-page"] });
      await queryClient.invalidateQueries({ queryKey: ["flashcard-study"] });
      await queryClient.invalidateQueries({ queryKey: ["subject-detail"] });
    },
  });

  const decks = (data?.decks ?? []).map(summarizeDeck);
  const subjects = data?.subjects ?? [];
  const totalDue = decks.reduce((acc, deck) => acc + deck.cardsDue, 0);
  const totalNew = decks.reduce((acc, deck) => acc + deck.cardsNew, 0);

  return (
    <AppLayout>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">Flashcards</h1>
          <p className="text-muted-foreground">{isLoading ? "Carregando..." : `${decks.length} decks disponiveis`}</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" className="gap-2"><RotateCcw className="h-4 w-4" />Importar Anki</Button>
          <CreateDeckDialog subjects={subjects.map((subject) => ({ id: subject.id, name: subject.name, color: subject.color }))} onSave={(payload) => createDeck.mutate(payload)} />
        </div>
      </div>

      <div className="mb-8 rounded-xl border border-primary/30 bg-gradient-to-r from-primary-light via-card to-accent-light p-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-glow">
              <Brain className="h-7 w-7" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground">Sessao de estudo rapida</h2>
              <p className="text-sm text-muted-foreground">{totalDue} cards para revisar hoje • {totalNew} novos</p>
            </div>
          </div>
          <Link to="/flashcards/estudo">
            <Button size="lg" className="gap-2 shadow-glow"><Play className="h-5 w-5" />Comecar revisao</Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {decks.map((deck) => (
          <div key={deck.id} className="rounded-xl border border-border bg-card p-5" style={{ borderColor: `${deck.subjectColor}20` }}>
            <div className="mb-4 flex items-start justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl" style={{ backgroundColor: `${deck.subjectColor}20` }}>
                <Layers className="h-6 w-6" style={{ color: deck.subjectColor }} />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full" style={{ backgroundColor: `${deck.subjectColor}20`, color: deck.subjectColor }}>
                  {deck.subject}
                </span>
                <CreateDeckDialog
                  title="Editar Deck"
                  submitLabel="Salvar Alteracoes"
                  subjects={subjects.map((subject) => ({ id: subject.id, name: subject.name, color: subject.color }))}
                  initialValues={{
                    name: deck.name,
                    subject: deck.subjectId,
                    description: deck.description ?? "",
                  }}
                  onSave={(payload) =>
                    updateDeck.mutate({
                      id: deck.id,
                      ...payload,
                      masteryLevel: deck.masteryLevel,
                      lastStudiedAt: deck.lastStudiedAt ?? null,
                    })
                  }
                  trigger={
                    <button type="button" className="flex h-8 w-8 items-center justify-center rounded-md">
                      <Pencil className="h-4 w-4" />
                    </button>
                  }
                />
                <ConfirmDeleteButton
                  title="Excluir deck"
                  description={`O deck "${deck.name}" e seus cards serao excluidos.`}
                  onConfirm={() => deleteDeck.mutate(deck.id)}
                  className="h-8 w-8"
                  variant="ghost"
                  size="icon"
                >
                  <Trash2 className="h-4 w-4" />
                </ConfirmDeleteButton>
              </div>
            </div>
            <h3 className="font-semibold text-foreground mb-3">{deck.name}</h3>
            <div className="mb-4">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-muted-foreground">Dominio</span>
                <span className="font-medium" style={{ color: deck.subjectColor }}>{deck.masteryLevel}%</span>
              </div>
              <Progress value={deck.masteryLevel} className="h-2" />
            </div>
            <div className="grid grid-cols-3 gap-2 mb-4">
              <div className="text-center p-2 rounded-lg bg-muted/50"><p className="text-lg font-bold text-foreground">{deck.cardsDue}</p><p className="text-[10px] text-muted-foreground">Pendentes</p></div>
              <div className="text-center p-2 rounded-lg bg-warning-light"><p className="text-lg font-bold text-warning">{deck.cardsNew}</p><p className="text-[10px] text-muted-foreground">Novos</p></div>
              <div className="text-center p-2 rounded-lg bg-success-light"><p className="text-lg font-bold text-success">{deck.cardsReview}</p><p className="text-[10px] text-muted-foreground">Revisao</p></div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">{deck.lastStudied ? `Estudado ${deck.lastStudied}` : "Ainda nao estudado"}</span>
              <Link to={`/flashcards/estudo/${deck.id}`}>
                <Button size="sm" variant="ghost" className="gap-1 text-xs">
                  Estudar
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </div>
        ))}
      </div>
    </AppLayout>
  );
}

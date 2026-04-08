import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { CreateResumoDialog } from "@/components/dialogs/CreateResumoDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SummaryGenerationProgress } from "@/components/study/SummaryGenerationProgress";
import { BookOpenCheck, Clock, FileText, Pencil, Search, Tag, Trash2 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiRequest } from "@/lib/api";
import type { GeneratedStudyMaterialDto, SubjectDto, SummaryDto } from "@/lib/models";
import { formatRelativeDate } from "@/lib/presenters";
import { ConfirmDeleteButton } from "@/components/common/ConfirmDeleteButton";
import { toast } from "@/components/ui/use-toast";

export default function Resumos() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [generationTargetTitle, setGenerationTargetTitle] = useState("");
  const [flashcardCount, setFlashcardCount] = useState("5");
  const [questionCount, setQuestionCount] = useState("5");

  const { data, isLoading } = useQuery({
    queryKey: ["summaries-page"],
    queryFn: async () => {
      const [summaries, subjects] = await Promise.all([
        apiRequest<SummaryDto[]>("/api/summaries"),
        apiRequest<SubjectDto[]>("/api/subjects"),
      ]);

      return { summaries, subjects };
    },
  });

  const createSummary = useMutation({
    mutationFn: (payload: { title: string; subject: string; template: string; tags: string[] }) =>
      apiRequest<SummaryDto>("/api/summaries", {
        method: "POST",
        body: JSON.stringify({
          subjectId: payload.subject,
          title: payload.title,
          excerpt: "",
          content: "<p></p>",
          tags: payload.tags.join(","),
          template: payload.template === "blank" ? null : payload.template,
        }),
      }),
    onSuccess: async (summary) => {
      await queryClient.invalidateQueries({ queryKey: ["summaries-page"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["subjects-page"] });
      navigate(`/resumos/${summary.id}`);
    },
  });

  const deleteSummary = useMutation({
    mutationFn: (summaryId: string) => apiRequest<void>(`/api/summaries/${summaryId}`, { method: "DELETE" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["summaries-page"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["subjects-page"] });
    },
  });

  const generateStudyMaterial = useMutation({
    mutationFn: (summary: SummaryDto) =>
      apiRequest<GeneratedStudyMaterialDto>(`/api/summaries/${summary.id}/study-material`, {
        method: "POST",
        body: JSON.stringify({
          flashcardCount: 5,
          questionCount: 5,
        }),
      }),
    onSuccess: async (result) => {
      setGenerationTargetTitle("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["decks-page"] }),
        queryClient.invalidateQueries({ queryKey: ["flashcard-study"] }),
        queryClient.invalidateQueries({ queryKey: ["tasks-page"] }),
        queryClient.invalidateQueries({ queryKey: ["subject-detail"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);

      toast({
        title: "Material de estudo gerado",
        description: `${result.flashcardsGenerated} flashcards e uma tarefa de revisao foram preparados.`,
      });

      navigate(`/flashcards/estudo/${result.deckId}`, {
        state: {
          focusSection: "questions",
        },
      });
    },
    onError: (error) => {
      setGenerationTargetTitle("");
      toast({
        title: "Falha ao gerar material",
        description: error instanceof Error ? error.message : "A IA nao conseguiu gerar material confiavel com base no resumo. Tente novamente ou revise o resumo.",
        variant: "destructive",
      });
    },
  });

  const summaries = data?.summaries ?? [];
  const subjects = data?.subjects ?? [];
  const filteredSummaries = useMemo(() => {
    const term = search.toLowerCase();
    return summaries.filter((summary) =>
      !term ||
      summary.title.toLowerCase().includes(term) ||
      summary.tags.toLowerCase().includes(term) ||
      (summary.subject?.name ?? "").toLowerCase().includes(term),
    );
  }, [search, summaries]);

  return (
    <AppLayout>
      <SummaryGenerationProgress isOpen={generateStudyMaterial.isPending} title={generationTargetTitle} />
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">Resumos</h1>
          <p className="text-muted-foreground">{isLoading ? "Carregando..." : `${summaries.length} resumos cadastrados`}</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-2">
            <Label>Flashcards</Label>
            <Select value={flashcardCount} onValueChange={setFlashcardCount}>
              <SelectTrigger className="w-[120px] bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="5">5</SelectItem>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="15">15</SelectItem>
                <SelectItem value="20">20</SelectItem>
                <SelectItem value="30">30</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Perguntas</Label>
            <Select value={questionCount} onValueChange={setQuestionCount}>
              <SelectTrigger className="w-[120px] bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="5">5</SelectItem>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="15">15</SelectItem>
                <SelectItem value="20">20</SelectItem>
                <SelectItem value="30">30</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input type="search" placeholder="Buscar resumos..." className="pl-10 bg-muted/50 border-0" value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
          <CreateResumoDialog subjects={subjects.map((subject) => ({ id: subject.id, name: subject.name, color: subject.color }))} onSave={(payload) => createSummary.mutate(payload)} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredSummaries.map((summary) => (
          <div key={summary.id} className="rounded-xl border border-border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-card">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: `${summary.subject?.color ?? "#2DD4BF"}20` }}>
                <FileText className="h-5 w-5" style={{ color: summary.subject?.color ?? "#2DD4BF" }} />
              </div>
              <div className="flex items-center gap-1">
                <Link
                  to={`/resumos/${summary.id}`}
                  className="flex h-8 w-8 items-center justify-center rounded-md text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                  aria-label={`Abrir editor do resumo ${summary.title}`}
                >
                  <Pencil className="h-4 w-4" />
                </Link>
                <ConfirmDeleteButton
                  title="Excluir resumo"
                  description={`O resumo "${summary.title}" sera excluido permanentemente.`}
                  onConfirm={() => deleteSummary.mutate(summary.id)}
                  className="h-8 w-8"
                  variant="ghost"
                  size="icon"
                >
                  <Trash2 className="h-4 w-4" />
                </ConfirmDeleteButton>
              </div>
            </div>
            <Link to={`/resumos/${summary.id}`} className="block rounded-xl outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
              <span className="mb-2 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide" style={{ backgroundColor: `${summary.subject?.color ?? "#2DD4BF"}20`, color: summary.subject?.color ?? "#2DD4BF" }}>
                {summary.subject?.name ?? "Sem materia"}
              </span>
              <h3 className="mb-2 font-semibold text-foreground">{summary.title}</h3>
              <p className="mb-4 line-clamp-3 text-sm text-muted-foreground">
                {summary.excerpt || "Clique para abrir o editor e comecar a escrever o conteudo completo deste resumo."}
              </p>
              <div className="mb-4 flex flex-wrap gap-1.5">
                {summary.tags.split(",").map((tag) => tag.trim()).filter(Boolean).map((tag) => (
                  <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                    <Tag className="h-2.5 w-2.5" />
                    {tag}
                  </span>
                ))}
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <div className="flex items-center">
                  <Clock className="mr-1 h-3.5 w-3.5" />
                  <span>{formatRelativeDate(summary.updatedAt ?? summary.createdAt)}</span>
                </div>
                <span className="text-primary">Abrir editor</span>
              </div>
            </Link>
            <div className="mt-4 flex items-center justify-end border-t border-border pt-4">
              <Button
                type="button"
                size="sm"
                className="gap-2"
                disabled={generateStudyMaterial.isPending}
                onClick={() => {
                  setGenerationTargetTitle(summary.title);
                  generateStudyMaterial.mutate(summary);
                }}
              >
                <BookOpenCheck className="h-4 w-4" />
                {generateStudyMaterial.isPending ? "Gerando..." : "Estudar resumo"}
              </Button>
            </div>
          </div>
        ))}
      </div>
    </AppLayout>
  );
}

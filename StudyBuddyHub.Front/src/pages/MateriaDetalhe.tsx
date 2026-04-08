import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { Skeleton } from "@/components/ui/skeleton";
import { TaskItem } from "@/components/dashboard/TaskItem";
import { CreateTaskDialog } from "@/components/dialogs/CreateTaskDialog";
import { CreateResumoDialog } from "@/components/dialogs/CreateResumoDialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, BookOpen, CheckCircle2, Clock, FileText, Layers, Tag, Trash2 } from "lucide-react";
import { apiRequest } from "@/lib/api";
import type { DeckDto, SubjectDto, SummaryDto, TaskDto } from "@/lib/models";
import { formatRelativeDate, formatTaskDueDate, toTaskType } from "@/lib/presenters";
import { ConfirmDeleteButton } from "@/components/common/ConfirmDeleteButton";

export default function MateriaDetalhe() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    enabled: Boolean(id),
    queryKey: ["subject-detail", id],
    queryFn: async () => {
      const [subject, tasks, summaries, decks] = await Promise.all([
        apiRequest<SubjectDto>(`/api/subjects/${id}`),
        apiRequest<TaskDto[]>("/api/tasks"),
        apiRequest<SummaryDto[]>("/api/summaries"),
        apiRequest<DeckDto[]>("/api/decks"),
      ]);

      return {
        subject,
        tasks: tasks.filter((task) => task.subjectId === id),
        summaries: summaries.filter((summary) => summary.subjectId === id),
        decks: decks.filter((deck) => deck.subjectId === id),
      };
    },
  });

  const createTask = useMutation({
    mutationFn: (payload: { title: string; subject: string; type: string; dueDate: string; priority: string; description: string }) =>
      apiRequest<TaskDto>("/api/tasks", {
        method: "POST",
        body: JSON.stringify({
          subjectId: payload.subject,
          title: payload.title,
          description: payload.description || null,
          dueDate: payload.dueDate ? new Date(`${payload.dueDate}T12:00:00`).toISOString() : null,
          completed: false,
          type: payload.type.charAt(0).toUpperCase() + payload.type.slice(1),
          priority: payload.priority ? payload.priority.charAt(0).toUpperCase() + payload.priority.slice(1) : "Medium",
        }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["subject-detail", id] });
      await queryClient.invalidateQueries({ queryKey: ["tasks-page"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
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
      await queryClient.invalidateQueries({ queryKey: ["subject-detail", id] });
      await queryClient.invalidateQueries({ queryKey: ["summaries-page"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      navigate(`/resumos/${summary.id}`);
    },
  });

  const deleteSubject = useMutation({
    mutationFn: (subjectId: string) => apiRequest<void>(`/api/subjects/${subjectId}`, { method: "DELETE" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["subjects-page"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      navigate("/materias");
    },
  });

  const deleteTask = useMutation({
    mutationFn: (taskId: string) => apiRequest<void>(`/api/tasks/${taskId}`, { method: "DELETE" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["subject-detail", id] });
      await queryClient.invalidateQueries({ queryKey: ["tasks-page"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const toggleTask = useMutation({
    mutationFn: (taskId: string) => apiRequest<TaskDto>(`/api/tasks/${taskId}/toggle-complete`, { method: "PATCH" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["subject-detail", id] });
      await queryClient.invalidateQueries({ queryKey: ["tasks-page"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["subjects-page"] });
    },
  });

  const deleteSummary = useMutation({
    mutationFn: (summaryId: string) => apiRequest<void>(`/api/summaries/${summaryId}`, { method: "DELETE" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["subject-detail", id] });
      await queryClient.invalidateQueries({ queryKey: ["summaries-page"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["summary-editor"] });
    },
  });

  const deleteDeck = useMutation({
    mutationFn: (deckId: string) => apiRequest<void>(`/api/decks/${deckId}`, { method: "DELETE" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["subject-detail", id] });
      await queryClient.invalidateQueries({ queryKey: ["decks-page"] });
    },
  });

  if (isLoading) {
    return (
      <AppLayout>
        <div className="mb-6 space-y-4">
          <Skeleton className="h-5 w-36" />
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Skeleton className="h-14 w-14 rounded-xl" />
              <div className="space-y-2">
                <Skeleton className="h-8 w-48" />
                <Skeleton className="h-4 w-56" />
              </div>
            </div>
            <Skeleton className="h-9 w-32" />
          </div>
        </div>
        <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 w-full rounded-xl" />
          ))}
        </div>
        <Skeleton className="mb-6 h-10 w-96 rounded-lg" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </AppLayout>
    );
  }

  if (!data) {
    return <AppLayout><p className="text-sm text-muted-foreground">Materia nao encontrada.</p></AppLayout>;
  }

  const { subject, tasks, summaries, decks } = data;
  const progress = tasks.length ? (tasks.filter((task) => task.completed).length / tasks.length) * 100 : 0;

  return (
    <AppLayout>
      <div className="mb-6">
        <Link to="/materias" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4">
          <ArrowLeft className="h-4 w-4" />
          Voltar para materias
        </Link>

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl" style={{ backgroundColor: `${subject.color}20` }}>
            <BookOpen className="h-7 w-7" style={{ color: subject.color }} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{subject.name}</h1>
            <p className="text-muted-foreground">{subject.period}o Periodo • {subject.professor ?? "Professor nao informado"}</p>
          </div>
          </div>
          <ConfirmDeleteButton
            title="Excluir materia"
            description={`A materia "${subject.name}" e o conteudo associado serao removidos.`}
            onConfirm={() => deleteSubject.mutate(subject.id)}
            className="gap-2"
            variant="destructive"
            size="sm"
          >
            <Trash2 className="h-4 w-4" />
            Excluir materia
          </ConfirmDeleteButton>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="rounded-xl border border-border bg-card p-4"><p className="text-2xl font-bold text-foreground">{tasks.filter((task) => task.completed).length}/{tasks.length}</p><p className="text-xs text-muted-foreground">Tarefas</p></div>
        <div className="rounded-xl border border-border bg-card p-4"><p className="text-2xl font-bold text-foreground">{summaries.length}</p><p className="text-xs text-muted-foreground">Resumos</p></div>
        <div className="rounded-xl border border-border bg-card p-4"><p className="text-2xl font-bold text-foreground">{decks.reduce((acc, deck) => acc + (deck.cards?.length ?? 0), 0)}</p><p className="text-xs text-muted-foreground">Flashcards</p></div>
        <div className="rounded-xl border border-border bg-card p-4"><p className="text-2xl font-bold text-foreground">{Math.round(progress)}%</p><p className="text-xs text-muted-foreground">Progresso</p></div>
      </div>

      <Tabs defaultValue="tasks">
        <TabsList className="mb-6 bg-muted/50 p-1">
          <TabsTrigger value="tasks" className="gap-2"><CheckCircle2 className="h-4 w-4" />Tarefas ({tasks.length})</TabsTrigger>
          <TabsTrigger value="resumos" className="gap-2"><FileText className="h-4 w-4" />Resumos ({summaries.length})</TabsTrigger>
          <TabsTrigger value="flashcards" className="gap-2"><Layers className="h-4 w-4" />Decks ({decks.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="tasks">
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-foreground">Tarefas da materia</h3>
              <CreateTaskDialog subjects={[{ id: subject.id, name: subject.name, color: subject.color }]} onSave={(payload) => createTask.mutate(payload)} />
            </div>
            <div className="space-y-3">
              {tasks.map((task) => (
                <TaskItem
                  key={task.id}
                  id={task.id}
                  title={task.title}
                  subject={subject.name}
                  subjectColor={subject.color}
                  type={toTaskType(task.type)}
                  dueDate={formatTaskDueDate(task.dueDate)}
                  completed={task.completed}
                  onToggle={(taskId) => toggleTask.mutate(taskId)}
                  actions={
                    <ConfirmDeleteButton
                      title="Excluir tarefa"
                      description={`A tarefa "${task.title}" sera removida permanentemente.`}
                      onConfirm={() => deleteTask.mutate(task.id)}
                      className="h-8 w-8"
                      variant="ghost"
                      size="icon"
                    >
                      <Trash2 className="h-4 w-4" />
                    </ConfirmDeleteButton>
                  }
                />
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="resumos">
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-foreground">Resumos da materia</h3>
              <CreateResumoDialog subjects={[{ id: subject.id, name: subject.name, color: subject.color }]} onSave={(payload) => createSummary.mutate(payload)} />
            </div>
            <div className="space-y-3">
              {summaries.map((summary) => (
                <div key={summary.id} className="rounded-lg border border-border p-4">
                  <div className="mb-2 flex items-start justify-between gap-3">
                    <Link to={`/resumos/${summary.id}`} className="font-medium text-foreground hover:text-primary">
                      {summary.title}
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
                  <p className="text-sm text-muted-foreground mb-2 line-clamp-2">{summary.excerpt}</p>
                  <div className="flex items-center gap-3">
                    <div className="flex gap-1.5">
                      {summary.tags.split(",").map((tag) => tag.trim()).filter(Boolean).map((tag) => (
                        <span key={tag} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-muted text-muted-foreground">
                          <Tag className="h-2.5 w-2.5" />
                          {tag}
                        </span>
                      ))}
                    </div>
                    <span className="text-xs text-muted-foreground flex items-center gap-1"><Clock className="h-3 w-3" />{formatRelativeDate(summary.updatedAt ?? summary.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="flashcards">
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="space-y-3">
              {decks.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum deck ligado a esta materia.</p> : decks.map((deck) => (
                <div key={deck.id} className="rounded-lg border border-border p-4">
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="font-medium text-foreground">{deck.name}</h4>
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
                  <p className="text-sm text-muted-foreground">{deck.description || "Sem descricao"}</p>
                </div>
              ))}
              <Link to="/flashcards"><Button size="sm" className="gap-2"><Layers className="h-4 w-4" />Ver Flashcards</Button></Link>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </AppLayout>
  );
}

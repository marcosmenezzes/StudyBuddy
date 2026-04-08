import { AppLayout } from "@/components/layout/AppLayout";
import { StatsCard } from "@/components/dashboard/StatsCard";
import { TaskItem } from "@/components/dashboard/TaskItem";
import { SubjectCard } from "@/components/dashboard/SubjectCard";
import { UpcomingEvents } from "@/components/dashboard/UpcomingEvents";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";
import type { CalendarEventDto, SubjectDto, SummaryDto, TaskDto } from "@/lib/models";
import { buildSubjectMetrics, formatTaskDueDate, mapCalendarType, toTaskType } from "@/lib/presenters";
import { BookOpen, Brain, CheckCircle2, ChevronRight, Clock } from "lucide-react";
import { Link } from "react-router-dom";

export default function Index() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: async () => {
      const [subjects, tasks, summaries, events] = await Promise.all([
        apiRequest<SubjectDto[]>("/api/subjects"),
        apiRequest<TaskDto[]>("/api/tasks"),
        apiRequest<SummaryDto[]>("/api/summaries"),
        apiRequest<CalendarEventDto[]>("/api/events"),
      ]);

      return { subjects, tasks, summaries, events };
    },
  });

  const toggleTask = useMutation({
    mutationFn: (taskId: string) => apiRequest<TaskDto>(`/api/tasks/${taskId}/toggle-complete`, { method: "PATCH" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["tasks-page"] });
      await queryClient.invalidateQueries({ queryKey: ["subject-detail"] });
      await queryClient.invalidateQueries({ queryKey: ["subjects-page"] });
    },
  });

  const subjects = data?.subjects ?? [];
  const tasks = data?.tasks ?? [];
  const summaries = data?.summaries ?? [];
  const events = data?.events ?? [];
  const pendingTasks = tasks.filter((task) => !task.completed);
  const completedTasks = tasks.filter((task) => task.completed);
  const subjectCards = subjects
    .map((subject) => buildSubjectMetrics(subject, tasks, summaries))
    .sort((left, right) => right.period - left.period || left.name.localeCompare(right.name))
    .slice(0, 3);
  const previewTasks = pendingTasks.slice(0, 4);
  const upcomingEvents = events
    .slice()
    .sort((left, right) => left.startsAt.localeCompare(right.startsAt))
    .slice(0, 4)
    .map((event) => ({
      id: event.id,
      title: event.title,
      date: new Date(event.startsAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
      time: new Date(event.startsAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
      location: event.location ?? undefined,
      type: mapCalendarType(event.type),
      color: event.color,
    }));

  const stats = [
    { title: "Materias Ativas", value: subjects.length, subtitle: "Cadastradas", icon: BookOpen, variant: "primary" as const },
    { title: "Tarefas Concluidas", value: `${completedTasks.length}/${tasks.length}`, subtitle: "Total geral", icon: CheckCircle2, variant: "success" as const },
    { title: "Tarefas Pendentes", value: pendingTasks.length, subtitle: "Aguardando execucao", icon: Clock, variant: "accent" as const },
    { title: "Resumos", value: summaries.length, subtitle: "Conteudo salvo", icon: Brain, variant: "default" as const },
  ];

  return (
    <AppLayout>
      <div className="mb-8">
        <p className="text-sm font-medium text-muted-foreground">Painel</p>
        <h1 className="text-2xl md:text-3xl font-bold text-foreground">Resumo do seu ambiente</h1>
        <p className="text-muted-foreground">
          {isLoading ? "Carregando dados..." : `Voce tem ${pendingTasks.length} tarefas pendentes e ${upcomingEvents.length} eventos proximos.`}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((stat) => <StatsCard key={stat.title} {...stat} />)}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-foreground">Tarefas pendentes</h2>
              <Link to="/tarefas" className="flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                Ver todas
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="space-y-3">
              {previewTasks.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma tarefa pendente.</p>
              ) : (
                previewTasks.map((task) => (
                  <TaskItem
                    key={task.id}
                    id={task.id}
                    title={task.title}
                    subject={task.subject?.name ?? "Sem materia"}
                    subjectColor={task.subject?.color ?? "#2DD4BF"}
                    type={toTaskType(task.type)}
                    dueDate={formatTaskDueDate(task.dueDate)}
                    completed={task.completed}
                    onToggle={(taskId) => toggleTask.mutate(taskId)}
                  />
                ))
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-foreground">Materias</h2>
              <Link to="/materias" className="flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                Ver todas
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {subjectCards.map((subject) => <SubjectCard key={subject.id} {...subject} />)}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <UpcomingEvents events={upcomingEvents} />
        </div>
      </div>
    </AppLayout>
  );
}

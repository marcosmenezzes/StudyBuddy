import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { SubjectCard } from "@/components/dashboard/SubjectCard";
import { CreateSubjectDialog } from "@/components/dialogs/CreateSubjectDialog";
import { Plus, ChevronDown, ChevronRight, Pencil, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { apiRequest } from "@/lib/api";
import type { SubjectDto, SummaryDto, TaskDto } from "@/lib/models";
import { buildSubjectMetrics } from "@/lib/presenters";
import { ConfirmDeleteButton } from "@/components/common/ConfirmDeleteButton";

export default function Materias() {
  const queryClient = useQueryClient();
  const [openPeriods, setOpenPeriods] = useState<number[]>([]);

  const { data, isLoading } = useQuery({
    queryKey: ["subjects-page"],
    queryFn: async () => {
      const [subjects, tasks, summaries] = await Promise.all([
        apiRequest<SubjectDto[]>("/api/subjects"),
        apiRequest<TaskDto[]>("/api/tasks"),
        apiRequest<SummaryDto[]>("/api/summaries"),
      ]);

      return { subjects, tasks, summaries };
    },
  });

  const createSubject = useMutation({
    mutationFn: (payload: { name: string; period: number; color: string; professor: string }) =>
      apiRequest<SubjectDto>("/api/subjects", {
        method: "POST",
        body: JSON.stringify({
          name: payload.name,
          period: payload.period,
          color: payload.color,
          professor: payload.professor || null,
        }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["subjects-page"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const updateSubject = useMutation({
    mutationFn: (payload: { id: string; name: string; period: number; color: string; professor: string }) =>
      apiRequest<void>(`/api/subjects/${payload.id}`, {
        method: "PUT",
        body: JSON.stringify({
          id: payload.id,
          name: payload.name,
          period: payload.period,
          color: payload.color,
          professor: payload.professor || null,
        }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["subjects-page"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["tasks-page"] });
      await queryClient.invalidateQueries({ queryKey: ["summaries-page"] });
      await queryClient.invalidateQueries({ queryKey: ["decks-page"] });
      await queryClient.invalidateQueries({ queryKey: ["subject-detail"] });
    },
  });

  const deleteSubject = useMutation({
    mutationFn: (subjectId: string) => apiRequest<void>(`/api/subjects/${subjectId}`, { method: "DELETE" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["subjects-page"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["tasks-page"] });
      await queryClient.invalidateQueries({ queryKey: ["summaries-page"] });
      await queryClient.invalidateQueries({ queryKey: ["decks-page"] });
    },
  });

  const subjects = data?.subjects ?? [];
  const tasks = data?.tasks ?? [];
  const summaries = data?.summaries ?? [];
  const cards = subjects.map((subject) => buildSubjectMetrics(subject, tasks, summaries));
  const subjectsByPeriod = cards.reduce<Record<number, typeof cards>>((acc, subject) => {
    acc[subject.period] ??= [];
    acc[subject.period].push(subject);
    return acc;
  }, {});
  const periods = Object.keys(subjectsByPeriod).map(Number).sort((a, b) => b - a);

  return (
    <AppLayout>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">Materias</h1>
          <p className="text-muted-foreground">{isLoading ? "Carregando..." : `${subjects.length} materias cadastradas`}</p>
        </div>
        <CreateSubjectDialog onSave={(payload) => createSubject.mutate(payload)} />
      </div>

      <div className="space-y-6">
        {periods.map((period) => {
          const group = subjectsByPeriod[period];
          const isOpen = openPeriods.length === 0 || openPeriods.includes(period);
          const totalTasks = group.reduce((acc, item) => acc + item.tasksTotal, 0);
          const completedTasks = group.reduce((acc, item) => acc + item.tasksCompleted, 0);
          const progress = totalTasks ? (completedTasks / totalTasks) * 100 : 0;

          return (
            <Collapsible
              key={period}
              open={isOpen}
              onOpenChange={() =>
                setOpenPeriods((prev) => (prev.includes(period) ? prev.filter((item) => item !== period) : [...prev, period]))
              }
            >
              <CollapsibleTrigger asChild>
                <button className={cn("w-full flex items-center justify-between p-4 rounded-xl border border-border bg-card", isOpen && "border-primary/30 bg-primary-light/30")}>
                  <div className="flex items-center gap-4">
                    <div className={cn("flex h-12 w-12 items-center justify-center rounded-xl font-bold text-lg", isOpen ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                      {period}o
                    </div>
                    <div className="text-left">
                      <h2 className="font-semibold text-foreground">{period}o Periodo</h2>
                      <p className="text-sm text-muted-foreground">{group.length} materias • {Math.round(progress)}% concluido</p>
                    </div>
                  </div>
                  {isOpen ? <ChevronDown className="h-5 w-5 text-muted-foreground" /> : <ChevronRight className="h-5 w-5 text-muted-foreground" />}
                </button>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mt-4 pl-0 md:pl-10">
                  {group.map((subject) => (
                    <div key={subject.id} className="relative">
                      <SubjectCard {...subject} />
                      <CreateSubjectDialog
                        title="Editar Materia"
                        submitLabel="Salvar Alteracoes"
                        initialValues={{
                          name: subject.name,
                          period: subject.period,
                          color: subject.color,
                          professor: subject.professor,
                        }}
                        onSave={(payload) => updateSubject.mutate({ id: subject.id, ...payload })}
                        trigger={
                          <button type="button" className="absolute bottom-3 right-14 z-10 flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background/95 shadow-sm">
                            <Pencil className="h-4 w-4" />
                          </button>
                        }
                      />
                      <ConfirmDeleteButton
                        title="Excluir materia"
                        description={`Essa acao vai remover a materia "${subject.name}" e os dados relacionados. Deseja continuar?`}
                        onConfirm={() => deleteSubject.mutate(subject.id)}
                        className="absolute bottom-3 right-3 z-10 h-8 w-8 bg-background/95 shadow-sm"
                        variant="outline"
                        size="icon"
                        stopPropagation
                      >
                        <Trash2 className="h-4 w-4" />
                      </ConfirmDeleteButton>
                    </div>
                  ))}
                  <div className="flex min-h-[200px] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/30 p-6 text-muted-foreground">
                    <Plus className="h-8 w-8" />
                    <span className="text-sm font-medium">Use "Nova Materia" para cadastrar</span>
                  </div>
                </div>
              </CollapsibleContent>
            </Collapsible>
          );
        })}
      </div>
    </AppLayout>
  );
}

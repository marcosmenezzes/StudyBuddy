import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { TaskItem } from "@/components/dashboard/TaskItem";
import { CreateTaskDialog } from "@/components/dialogs/CreateTaskDialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertCircle, Calendar, CheckCircle2, Clock, Filter, Pencil, Trash2 } from "lucide-react";
import { apiRequest } from "@/lib/api";
import type { SubjectDto, TaskDto } from "@/lib/models";
import { formatTaskDueDate, toTaskType } from "@/lib/presenters";
import { ConfirmDeleteButton } from "@/components/common/ConfirmDeleteButton";

export default function Tarefas() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("all");

  const { data, isLoading } = useQuery({
    queryKey: ["tasks-page"],
    queryFn: async () => {
      const [tasks, subjects] = await Promise.all([
        apiRequest<TaskDto[]>("/api/tasks"),
        apiRequest<SubjectDto[]>("/api/subjects"),
      ]);

      return { tasks, subjects };
    },
  });

  const toggleTask = useMutation({
    mutationFn: (id: string) => apiRequest<TaskDto>(`/api/tasks/${id}/toggle-complete`, { method: "PATCH" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["tasks-page"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["subjects-page"] });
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
      await queryClient.invalidateQueries({ queryKey: ["tasks-page"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["subjects-page"] });
    },
  });

  const deleteTask = useMutation({
    mutationFn: (taskId: string) => apiRequest<void>(`/api/tasks/${taskId}`, { method: "DELETE" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["tasks-page"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["subjects-page"] });
    },
  });

  const updateTask = useMutation({
    mutationFn: (payload: { id: string; title: string; subject: string; type: string; dueDate: string; priority: string; description: string; completed: boolean }) =>
      apiRequest<void>(`/api/tasks/${payload.id}`, {
        method: "PUT",
        body: JSON.stringify({
          id: payload.id,
          subjectId: payload.subject,
          title: payload.title,
          description: payload.description || null,
          dueDate: payload.dueDate ? new Date(`${payload.dueDate}T12:00:00`).toISOString() : null,
          completed: payload.completed,
          type: payload.type.charAt(0).toUpperCase() + payload.type.slice(1),
          priority: payload.priority ? payload.priority.charAt(0).toUpperCase() + payload.priority.slice(1) : "Medium",
        }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["tasks-page"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["subjects-page"] });
      await queryClient.invalidateQueries({ queryKey: ["subject-detail"] });
    },
  });

  const tasks = data?.tasks ?? [];
  const subjects = data?.subjects ?? [];
  const filteredTasks = tasks.filter((task) => {
    switch (activeTab) {
      case "today":
        return formatTaskDueDate(task.dueDate) === "Hoje";
      case "pending":
        return !task.completed;
      case "completed":
        return task.completed;
      default:
        return true;
    }
  });

  const pendingCount = tasks.filter((task) => !task.completed).length;
  const completedCount = tasks.filter((task) => task.completed).length;
  const todayCount = tasks.filter((task) => formatTaskDueDate(task.dueDate) === "Hoje").length;

  return (
    <AppLayout>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">Tarefas</h1>
          <p className="text-muted-foreground">{isLoading ? "Carregando..." : `${tasks.length} tarefas no sistema`}</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" className="gap-2"><Filter className="h-4 w-4" />Filtrar</Button>
          <Button variant="outline" size="sm" className="gap-2"><Calendar className="h-4 w-4" />Calendario</Button>
          <CreateTaskDialog subjects={subjects.map((subject) => ({ id: subject.id, name: subject.name, color: subject.color }))} onSave={(payload) => createTask.mutate(payload)} />
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="rounded-xl border border-border bg-card p-4"><p className="text-2xl font-bold text-foreground">{tasks.length}</p><p className="text-xs text-muted-foreground">Total</p></div>
        <div className="rounded-xl border border-border bg-card p-4"><p className="text-2xl font-bold text-foreground">{todayCount}</p><p className="text-xs text-muted-foreground">Hoje</p></div>
        <div className="rounded-xl border border-border bg-card p-4"><p className="text-2xl font-bold text-foreground">{pendingCount}</p><p className="text-xs text-muted-foreground">Pendentes</p></div>
        <div className="rounded-xl border border-border bg-card p-4"><p className="text-2xl font-bold text-foreground">{completedCount}</p><p className="text-xs text-muted-foreground">Concluidas</p></div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-6 bg-muted/50 p-1">
          <TabsTrigger value="all">Todas</TabsTrigger>
          <TabsTrigger value="today" className="gap-2"><Clock className="h-4 w-4" />Hoje</TabsTrigger>
          <TabsTrigger value="pending" className="gap-2"><AlertCircle className="h-4 w-4" />Pendentes</TabsTrigger>
          <TabsTrigger value="completed" className="gap-2"><CheckCircle2 className="h-4 w-4" />Concluidas</TabsTrigger>
        </TabsList>
        <TabsContent value={activeTab}>
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="space-y-3">
              {filteredTasks.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma tarefa encontrada.</p>
              ) : (
                filteredTasks.map((task) => (
                  <TaskItem
                    key={task.id}
                    id={task.id}
                    title={task.title}
                    subject={task.subject?.name ?? "Sem materia"}
                    subjectColor={task.subject?.color ?? "#2DD4BF"}
                    type={toTaskType(task.type)}
                    dueDate={formatTaskDueDate(task.dueDate)}
                    completed={task.completed}
                    onToggle={(id) => toggleTask.mutate(id)}
                    actions={
                      <div className="flex items-center gap-1">
                        <CreateTaskDialog
                          title="Editar Tarefa"
                          submitLabel="Salvar Alteracoes"
                          subjects={subjects.map((subject) => ({ id: subject.id, name: subject.name, color: subject.color }))}
                          initialValues={{
                            title: task.title,
                            subject: task.subjectId,
                            type: task.type.toLowerCase(),
                            dueDate: task.dueDate ? task.dueDate.slice(0, 10) : "",
                            priority: task.priority.toLowerCase(),
                            description: task.description ?? "",
                          }}
                          onSave={(payload) => updateTask.mutate({ id: task.id, completed: task.completed, ...payload })}
                          trigger={
                            <button type="button" className="flex h-8 w-8 items-center justify-center rounded-md">
                              <Pencil className="h-4 w-4" />
                            </button>
                          }
                        />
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
                      </div>
                    }
                  />
                ))
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </AppLayout>
  );
}

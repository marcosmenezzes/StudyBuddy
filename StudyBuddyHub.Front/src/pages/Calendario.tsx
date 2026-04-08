import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { CreateEventDialog } from "@/components/dialogs/CreateEventDialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ChevronLeft, ChevronRight, Clock, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { apiRequest } from "@/lib/api";
import type { CalendarEventDto } from "@/lib/models";
import { mapCalendarType } from "@/lib/presenters";
import { ConfirmDeleteButton } from "@/components/common/ConfirmDeleteButton";

const monthNames = [
  "Janeiro",
  "Fevereiro",
  "Marco",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const weekDays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sab"];

const eventColors = {
  prova: "#EF4444",
  aula: "#3B82F6",
  pratica: "#FB923C",
  estudo: "#2DD4BF",
  entrega: "#A78BFA",
};

const typeLabels = {
  prova: "Prova",
  aula: "Aula",
  pratica: "Pratica",
  estudo: "Estudo",
  entrega: "Entrega",
};

type CalendarCardEvent = {
  id: string;
  title: string;
  type: keyof typeof typeLabels;
  color: string;
  dateKey: string;
  startsAt: Date;
  endsAt: Date;
  location?: string;
};

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatTimeRange(start: Date, end: Date) {
  return `${start.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} - ${end.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
}

function addDuration(start: Date, duration: string) {
  const end = new Date(start);

  switch (duration) {
    case "30min":
      end.setMinutes(end.getMinutes() + 30);
      break;
    case "1h30":
      end.setMinutes(end.getMinutes() + 90);
      break;
    case "2h":
      end.setHours(end.getHours() + 2);
      break;
    case "3h":
      end.setHours(end.getHours() + 3);
      break;
    case "4h":
      end.setHours(end.getHours() + 4);
      break;
    default:
      end.setHours(end.getHours() + 1);
      break;
  }

  return end;
}

export default function Calendario() {
  const queryClient = useQueryClient();
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [isDayDialogOpen, setIsDayDialogOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["events-page"],
    queryFn: () => apiRequest<CalendarEventDto[]>("/api/events"),
  });

  const createEvent = useMutation({
    mutationFn: (payload: { title: string; type: string; date: string; time: string; duration: string; location: string }) => {
      const start = new Date(`${payload.date}T${payload.time || "08:00"}:00`);

      const apiTypeMap: Record<string, string> = {
        prova: "Exam",
        aula: "Class",
        pratica: "Practice",
        estudo: "Study",
        entrega: "Delivery",
      };

      return apiRequest<CalendarEventDto>("/api/events", {
        method: "POST",
        body: JSON.stringify({
          title: payload.title,
          type: apiTypeMap[payload.type] ?? "Study",
          startsAt: start.toISOString(),
          endsAt: addDuration(start, payload.duration).toISOString(),
          color: eventColors[payload.type as keyof typeof eventColors] ?? "#3B82F6",
          location: payload.location || null,
        }),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["events-page"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const deleteEvent = useMutation({
    mutationFn: (eventId: string) => apiRequest<void>(`/api/events/${eventId}`, { method: "DELETE" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["events-page"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const updateEvent = useMutation({
    mutationFn: (payload: { id: string; title: string; type: string; date: string; time: string; duration: string; location: string; color: string }) => {
      const start = new Date(`${payload.date}T${payload.time || "08:00"}:00`);
      const apiTypeMap: Record<string, string> = {
        prova: "Exam",
        aula: "Class",
        pratica: "Practice",
        estudo: "Study",
        entrega: "Delivery",
      };

      return apiRequest<void>(`/api/events/${payload.id}`, {
        method: "PUT",
        body: JSON.stringify({
          id: payload.id,
          title: payload.title,
          type: apiTypeMap[payload.type] ?? "Study",
          startsAt: start.toISOString(),
          endsAt: addDuration(start, payload.duration).toISOString(),
          color: payload.color,
          location: payload.location || null,
        }),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["events-page"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const events = useMemo<CalendarCardEvent[]>(
    () =>
      (data ?? [])
        .map((event) => {
          const startsAt = new Date(event.startsAt);
          const endsAt = new Date(event.endsAt);
          const type = mapCalendarType(event.type);

          return {
            id: event.id,
            title: event.title,
            type,
            color: event.color,
            dateKey: toDateKey(startsAt),
            startsAt,
            endsAt,
            location: event.location ?? undefined,
          };
        })
        .sort((left, right) => left.startsAt.getTime() - right.startsAt.getTime()),
    [data],
  );

  const eventsByDay = useMemo(
    () =>
      events.reduce<Record<string, CalendarCardEvent[]>>((acc, event) => {
        acc[event.dateKey] ??= [];
        acc[event.dateKey].push(event);
        return acc;
      }, {}),
    [events],
  );

  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDate = new Date(firstDay);
    startDate.setDate(firstDay.getDate() - firstDay.getDay());
    const endDate = new Date(lastDay);
    endDate.setDate(lastDay.getDate() + (6 - lastDay.getDay()));

    const days: Date[] = [];
    const cursor = new Date(startDate);
    while (cursor <= endDate) {
      days.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }

    return days;
  }, [currentMonth]);

  const selectedMonthEvents = useMemo(
    () =>
      events.filter(
        (event) =>
          event.startsAt.getFullYear() === currentMonth.getFullYear() &&
          event.startsAt.getMonth() === currentMonth.getMonth(),
      ),
    [currentMonth, events],
  );

  const todayKey = toDateKey(new Date());
  const [selectedDayKey, setSelectedDayKey] = useState(todayKey);

  useEffect(() => {
    const monthKey = toDateKey(currentMonth).slice(0, 7);
    if (!selectedDayKey.startsWith(monthKey)) {
      setSelectedDayKey(toDateKey(currentMonth));
    }
  }, [currentMonth, selectedDayKey]);

  const selectedDate = useMemo(() => {
    const [year, month, day] = selectedDayKey.split("-").map(Number);
    return new Date(year, month - 1, day);
  }, [selectedDayKey]);

  const selectedDayEvents = eventsByDay[selectedDayKey] ?? [];

  return (
    <AppLayout>
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground md:text-3xl">Calendario</h1>
          <p className="text-muted-foreground">
            {isLoading ? "Carregando..." : `${selectedMonthEvents.length} eventos em ${monthNames[currentMonth.getMonth()].toLowerCase()}`}
          </p>
        </div>
        <CreateEventDialog
          onSave={(payload) => createEvent.mutate(payload)}
          trigger={
            <Button size="sm" className="gap-2 bg-primary hover:bg-primary/90">
              <Plus className="h-4 w-4" />
              Novo Evento
            </Button>
          }
        />
      </div>

      <div className="rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-col gap-4 border-b border-border p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-semibold text-foreground">
              {monthNames[currentMonth.getMonth()]} {currentMonth.getFullYear()}
            </h2>
            <p className="text-sm text-muted-foreground">Clique em um dia para ver os eventos cadastrados</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={() => setCurrentMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>
              Hoje
            </Button>
            <Button variant="outline" size="icon" onClick={() => setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-7 border-b border-border bg-muted/30">
          {weekDays.map((day) => (
            <div key={day} className="px-3 py-3 text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {calendarDays.map((date) => {
            const dateKey = toDateKey(date);
            const dayEvents = eventsByDay[dateKey] ?? [];
            const isCurrentMonth = date.getMonth() === currentMonth.getMonth();
            const isToday = dateKey === todayKey;
            const isSelected = dateKey === selectedDayKey;

            return (
              <button
                type="button"
                key={dateKey}
                onClick={() => {
                  setSelectedDayKey(dateKey);
                  setIsDayDialogOpen(true);
                }}
                className={`min-h-[112px] border-b border-r border-border p-3 text-left transition-colors ${isCurrentMonth ? "bg-card" : "bg-muted/20"} ${isSelected ? "bg-primary-light/40" : "hover:bg-muted/30"} ${isToday ? "ring-1 ring-inset ring-primary/40" : ""}`}
              >
                <div className="mb-4 flex items-center justify-between">
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${
                      isSelected
                        ? "bg-primary text-primary-foreground"
                        : isToday
                        ? "bg-primary text-primary-foreground"
                        : isCurrentMonth
                          ? "text-foreground"
                          : "text-muted-foreground"
                    }`}
                  >
                    {date.getDate()}
                  </span>
                  {dayEvents.length > 0 ? <span className="text-[11px] font-medium text-muted-foreground">{dayEvents.length}</span> : null}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {dayEvents.slice(0, 3).map((event) => (
                    <span
                      key={event.id}
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: event.color }}
                    />
                  ))}
                  {dayEvents.length > 3 ? <span className="text-[11px] text-muted-foreground">+{dayEvents.length - 3}</span> : null}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <Dialog open={isDayDialogOpen} onOpenChange={setIsDayDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {selectedDate.toLocaleDateString("pt-BR", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </DialogTitle>
            <DialogDescription>
              {selectedDayEvents.length === 0 ? "Nenhum evento ativo neste dia." : `${selectedDayEvents.length} evento(s) ativo(s) neste dia.`}
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
            {selectedDayEvents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
                Nenhum evento cadastrado para esta data.
              </div>
            ) : (
              selectedDayEvents.map((event) => (
                <div key={event.id} className="rounded-xl border border-border bg-muted/20 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="mb-2 flex items-center gap-2">
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                          style={{ backgroundColor: `${event.color}22`, color: event.color }}
                        >
                          {typeLabels[event.type]}
                        </span>
                      </div>
                      <p className="font-semibold text-foreground">{event.title}</p>
                      <div className="mt-2 space-y-1 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {formatTimeRange(event.startsAt, event.endsAt)}
                        </span>
                        {event.location ? (
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" />
                            {event.location}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <CreateEventDialog
                        title="Editar Evento"
                        submitLabel="Salvar Alteracoes"
                        initialValues={{
                          title: event.title,
                          type: event.type,
                          date: event.dateKey,
                          time: event.startsAt.toTimeString().slice(0, 5),
                          duration: "1h",
                          location: event.location ?? "",
                        }}
                        onSave={(payload) =>
                          updateEvent.mutate({
                            id: event.id,
                            ...payload,
                            color: event.color,
                          })
                        }
                        trigger={
                          <button type="button" className="flex h-8 w-8 items-center justify-center rounded-md">
                            <Pencil className="h-4 w-4" />
                          </button>
                        }
                      />
                      <ConfirmDeleteButton
                        title="Excluir evento"
                        description={`O evento "${event.title}" sera removido do calendario.`}
                        onConfirm={() => deleteEvent.mutate(event.id)}
                        className="h-8 w-8"
                        variant="ghost"
                        size="icon"
                      >
                        <Trash2 className="h-4 w-4" />
                      </ConfirmDeleteButton>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}

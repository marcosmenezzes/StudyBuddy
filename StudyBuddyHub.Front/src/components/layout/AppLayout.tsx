import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Bell, Calendar, Clock3, LogOut, MapPin, Menu, Search, X } from "lucide-react";
import { Sidebar } from "./Sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth";
import { apiRequest } from "@/lib/api";
import type { CalendarEventDto, SubjectDto, SummaryDto, TaskDto } from "@/lib/models";
import { formatTaskDueDate, mapCalendarType } from "@/lib/presenters";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/sonner";

interface AppLayoutProps {
  children: ReactNode;
}

type UpcomingHeaderEvent = {
  id: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  location?: string | null;
  color: string;
  typeLabel: string;
  relativeLabel: string;
};

type SearchSuggestion = {
  id: string;
  title: string;
  subtitle: string;
  kindLabel: string;
  href: string;
  color: string;
  score: number;
};

const NOTIFICATION_STORAGE_KEY = "studybuddyhub.event-notifications";
const notificationThresholds = [
  { key: "1d", label: "Falta 1 dia", ms: 24 * 60 * 60 * 1000 },
  { key: "6h", label: "Faltam 6 horas", ms: 6 * 60 * 60 * 1000 },
  { key: "1h", label: "Falta 1 hora", ms: 60 * 60 * 1000 },
  { key: "15m", label: "Faltam 15 minutos", ms: 15 * 60 * 1000 },
];

const typeLabels: Record<CalendarEventDto["type"], string> = {
  Exam: "Prova",
  Class: "Aula",
  Practice: "Pratica",
  Study: "Estudo",
  Delivery: "Entrega",
};

function formatRelativeEventDistance(startsAt: Date) {
  const diff = startsAt.getTime() - Date.now();

  if (diff <= 0) {
    return "Em andamento ou iniciado";
  }

  const minutes = Math.round(diff / (60 * 1000));
  if (minutes < 60) {
    return `Em ${minutes} min`;
  }

  const hours = Math.round(diff / (60 * 60 * 1000));
  if (hours < 24) {
    return `Em ${hours} h`;
  }

  const days = Math.round(diff / (24 * 60 * 60 * 1000));
  return `Em ${days} dia${days > 1 ? "s" : ""}`;
}

function formatDateTime(startsAt: Date) {
  return startsAt.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function readFiredNotifications() {
  if (typeof window === "undefined") {
    return {};
  }

  try {
    return JSON.parse(window.localStorage.getItem(NOTIFICATION_STORAGE_KEY) ?? "{}") as Record<string, true>;
  } catch {
    return {};
  }
}

function normalizeText(value: string | null | undefined) {
  return (value ?? "").toLowerCase().trim();
}

function getMatchScore(query: string, ...candidates: Array<string | null | undefined>) {
  if (!query) {
    return -1;
  }

  let bestScore = -1;

  for (const candidate of candidates) {
    const normalized = normalizeText(candidate);
    if (!normalized) {
      continue;
    }

    if (normalized === query) {
      bestScore = Math.max(bestScore, 120);
      continue;
    }

    if (normalized.startsWith(query)) {
      bestScore = Math.max(bestScore, 90);
      continue;
    }

    if (normalized.includes(query)) {
      bestScore = Math.max(bestScore, 60);
    }
  }

  return bestScore;
}

function showEventReminderToast(event: UpcomingHeaderEvent, threshold: { key: string; label: string }) {
  const description = `${formatDateTime(event.startsAt)}${event.location ? ` • ${event.location}` : ""}`;

  if (threshold.key !== "1h" && threshold.key !== "15m") {
    toast(`${threshold.label}: ${event.title}`, {
      description,
    });
    return;
  }

  toast.custom(
    (toastId) => (
      <div className="pointer-events-auto flex w-[min(92vw,28rem)] items-start gap-4 rounded-2xl border border-white/15 bg-[#0b1020]/95 p-4 text-white shadow-2xl backdrop-blur-xl">
        <div
          className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
          style={{ backgroundColor: `${event.color}22`, color: event.color }}
        >
          <Calendar className="h-6 w-6" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/60">{threshold.label}</p>
              <p className="mt-1 line-clamp-1 text-lg font-semibold">{event.title}</p>
            </div>
            <button
              type="button"
              className="rounded-full p-1 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
              onClick={() => toast.dismiss(toastId)}
              aria-label="Fechar notificacao"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/75">
            <span
              className="inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em]"
              style={{ backgroundColor: `${event.color}22`, color: event.color }}
            >
              {event.typeLabel}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="h-3.5 w-3.5" />
              {formatDateTime(event.startsAt)}
            </span>
            {event.location ? (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" />
                {event.location}
              </span>
            ) : null}
          </div>

          <p className="mt-3 text-sm text-white/90">
            {threshold.key === "1h"
              ? "Seu evento esta a 1 hora de comecar. Vale revisar o material e se preparar agora."
              : "Faltam 15 minutos. Hora de abrir o material e entrar no ritmo do evento."}
          </p>
        </div>
      </div>
    ),
    {
      duration: 15000,
      position: "top-right",
    },
  );
}

export function AppLayout({ children }: AppLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [eventsDrawerOpen, setEventsDrawerOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const { session, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const { data: rawEvents = [] } = useQuery({
    queryKey: ["header-upcoming-events"],
    queryFn: () => apiRequest<CalendarEventDto[]>("/api/events"),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });

  const { data: searchData } = useQuery({
    queryKey: ["header-search-data"],
    queryFn: async () => {
      const [subjects, tasks, summaries, events] = await Promise.all([
        apiRequest<SubjectDto[]>("/api/subjects"),
        apiRequest<TaskDto[]>("/api/tasks"),
        apiRequest<SummaryDto[]>("/api/summaries"),
        apiRequest<CalendarEventDto[]>("/api/events"),
      ]);

      return { subjects, tasks, summaries, events };
    },
    staleTime: 60_000,
  });

  const upcomingEvents = useMemo<UpcomingHeaderEvent[]>(
    () =>
      rawEvents
        .map((event) => {
          const startsAt = new Date(event.startsAt);
          const endsAt = new Date(event.endsAt);

          return {
            id: event.id,
            title: event.title,
            startsAt,
            endsAt,
            location: event.location ?? null,
            color: event.color,
            typeLabel: typeLabels[event.type] ?? mapCalendarType(event.type),
            relativeLabel: formatRelativeEventDistance(startsAt),
          };
        })
        .filter((event) => event.endsAt.getTime() > Date.now())
        .sort((left, right) => left.startsAt.getTime() - right.startsAt.getTime()),
    [rawEvents],
  );

  const urgentCount = useMemo(
    () => upcomingEvents.filter((event) => event.startsAt.getTime() - Date.now() <= 24 * 60 * 60 * 1000).length,
    [upcomingEvents],
  );

  useEffect(() => {
    if (location.pathname === "/busca") {
      setSearchTerm(searchParams.get("q") ?? "");
      return;
    }

    setSearchTerm("");
    setSearchOpen(false);
  }, [location.pathname, searchParams]);

  const searchSuggestions = useMemo<SearchSuggestion[]>(() => {
    const query = normalizeText(searchTerm);
    if (!query || query.length < 2 || !searchData) {
      return [];
    }

    const suggestions: SearchSuggestion[] = [];

    for (const subject of searchData.subjects) {
      const score = getMatchScore(query, subject.name, subject.professor, subject.description);
      if (score < 0) {
        continue;
      }

      suggestions.push({
        id: `subject:${subject.id}`,
        title: subject.name,
        subtitle: subject.professor ? `${subject.period}o periodo • ${subject.professor}` : `${subject.period}o periodo`,
        kindLabel: "Materia",
        href: `/materias/${subject.id}`,
        color: subject.color,
        score: score + 12,
      });
    }

    for (const task of searchData.tasks) {
      const score = getMatchScore(query, task.title, task.description, task.subject?.name);
      if (score < 0) {
        continue;
      }

      suggestions.push({
        id: `task:${task.id}`,
        title: task.title,
        subtitle: `${task.subject?.name ?? "Sem materia"} • ${formatTaskDueDate(task.dueDate)}`,
        kindLabel: "Tarefa",
        href: "/tarefas",
        color: task.subject?.color ?? "#14B8A6",
        score,
      });
    }

    for (const summary of searchData.summaries) {
      const score = getMatchScore(query, summary.title, summary.tags, summary.excerpt, summary.subject?.name);
      if (score < 0) {
        continue;
      }

      suggestions.push({
        id: `summary:${summary.id}`,
        title: summary.title,
        subtitle: summary.subject?.name ?? "Resumo",
        kindLabel: "Resumo",
        href: `/resumos/${summary.id}`,
        color: summary.subject?.color ?? "#2DD4BF",
        score: score + 4,
      });
    }

    for (const event of searchData.events) {
      const score = getMatchScore(query, event.title, event.location, event.description, event.subject?.name, mapCalendarType(event.type));
      if (score < 0) {
        continue;
      }

      suggestions.push({
        id: `event:${event.id}`,
        title: event.title,
        subtitle: `${mapCalendarType(event.type)} • ${new Date(event.startsAt).toLocaleDateString("pt-BR")}`,
        kindLabel: "Evento",
        href: "/calendario",
        color: event.color,
        score,
      });
    }

    return suggestions
      .sort((left, right) => right.score - left.score || left.title.localeCompare(right.title))
      .slice(0, 6);
  }, [searchData, searchTerm]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const runCheck = () => {
      const fired = readFiredNotifications();
      let changed = false;

      for (const event of upcomingEvents) {
        const diff = event.startsAt.getTime() - Date.now();

        if (diff <= 0) {
          continue;
        }

        for (const threshold of notificationThresholds) {
          const notificationId = `${event.id}:${threshold.key}`;
          if (fired[notificationId]) {
            continue;
          }

          if (diff <= threshold.ms && diff > threshold.ms - 60_000) {
            showEventReminderToast(event, threshold);

            if ("Notification" in window && Notification.permission === "granted") {
              new Notification(event.title, {
                body: `${threshold.label}. ${formatDateTime(event.startsAt)}${event.location ? ` • ${event.location}` : ""}`,
              });
            }

            fired[notificationId] = true;
            changed = true;
          }
        }
      }

      if (changed) {
        window.localStorage.setItem(NOTIFICATION_STORAGE_KEY, JSON.stringify(fired));
      }
    };

    runCheck();
    const intervalId = window.setInterval(runCheck, 60_000);
    return () => window.clearInterval(intervalId);
  }, [upcomingEvents]);

  async function handleOpenEventsDrawer() {
    setEventsDrawerOpen(true);

    if (typeof window === "undefined" || !("Notification" in window)) {
      return;
    }

    if (Notification.permission === "default") {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        toast("Notificacoes ativadas", {
          description: "Voce recebera alertas locais para eventos proximos.",
        });
      }
    }
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmed = searchTerm.trim();
    setSearchOpen(false);
    navigate(trimmed ? `/busca?q=${encodeURIComponent(trimmed)}` : "/busca");
  }

  return (
    <div className="min-h-screen bg-background">
      <Sidebar collapsed={sidebarCollapsed} onToggleCollapsed={() => setSidebarCollapsed((current) => !current)} />

      {sidebarOpen ? (
        <div
          className="fixed inset-0 z-30 bg-foreground/20 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      <div className={cn("transition-all duration-300", sidebarCollapsed ? "lg:pl-20" : "lg:pl-64")}>
        <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-border bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/60 lg:px-8">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setSidebarOpen(true)}>
            <Menu className="h-5 w-5" />
          </Button>

          <div className="max-w-xl flex-1">
            <form className="relative" onSubmit={handleSearchSubmit}>
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Buscar materias, tarefas, resumos..."
                className="border-0 bg-muted/50 pl-10 focus-visible:ring-1 focus-visible:ring-primary/50"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => window.setTimeout(() => setSearchOpen(false), 120)}
              />
              {searchOpen && searchSuggestions.length > 0 ? (
                <div className="absolute left-0 right-0 top-[calc(100%+0.55rem)] z-40 overflow-hidden rounded-2xl border border-border bg-background shadow-2xl">
                  <div className="border-b border-border px-4 py-2 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                    Sugestoes
                  </div>
                  <div className="max-h-[22rem] overflow-y-auto p-2">
                    {searchSuggestions.map((suggestion) => (
                      <Link
                        key={suggestion.id}
                        to={suggestion.href}
                        className="flex items-start gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-muted/60"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => setSearchOpen(false)}
                      >
                        <span
                          className="mt-0.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em]"
                          style={{ backgroundColor: `${suggestion.color}20`, color: suggestion.color }}
                        >
                          {suggestion.kindLabel}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">{suggestion.title}</p>
                          <p className="truncate text-xs text-muted-foreground">{suggestion.subtitle}</p>
                        </div>
                      </Link>
                    ))}
                    <button
                      type="submit"
                      className="mt-1 flex w-full items-center justify-between rounded-xl px-3 py-3 text-left transition-colors hover:bg-primary-light/40"
                    >
                      <span className="text-sm font-medium text-foreground">Ver busca completa por "{searchTerm.trim()}"</span>
                      <Search className="h-4 w-4 text-muted-foreground" />
                    </button>
                  </div>
                </div>
              ) : null}
            </form>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <div className="hidden text-right md:block">
              <p className="text-sm font-medium text-foreground">{session?.fullName ?? "Usuario"}</p>
              <p className="text-xs text-muted-foreground">{session?.email ?? ""}</p>
            </div>

            <Sheet open={eventsDrawerOpen} onOpenChange={setEventsDrawerOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative text-muted-foreground hover:text-foreground"
                  onClick={handleOpenEventsDrawer}
                >
                  <Bell className="h-5 w-5" />
                  {urgentCount > 0 ? (
                    <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-accent-foreground">
                      {urgentCount > 9 ? "9+" : urgentCount}
                    </span>
                  ) : null}
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-full sm:max-w-md">
                <SheetHeader className="pr-8">
                  <SheetTitle>Proximos eventos</SheetTitle>
                  <SheetDescription>
                    Alertas locais para eventos proximos em 1 dia, 6 horas, 1 hora e 15 minutos.
                  </SheetDescription>
                </SheetHeader>

                <div className="mt-6 flex h-full max-h-[calc(100vh-9rem)] flex-col">
                  <div className="mb-4 rounded-2xl border border-border bg-muted/30 p-4">
                    <p className="text-sm font-medium text-foreground">
                      {urgentCount > 0
                        ? `${urgentCount} evento(s) nos proximos 24h`
                        : "Nenhum evento urgente nas proximas 24h"}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Abra esta area ao menos uma vez para liberar a permissao de notificacao do navegador.
                    </p>
                  </div>

                  <div className="flex-1 space-y-3 overflow-y-auto pr-1">
                    {upcomingEvents.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
                        Nenhum evento futuro cadastrado.
                      </div>
                    ) : (
                      upcomingEvents.slice(0, 10).map((event) => (
                        <div key={event.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                          <div className="mb-2 flex items-center justify-between gap-3">
                            <span
                              className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em]"
                              style={{ backgroundColor: `${event.color}22`, color: event.color }}
                            >
                              {event.typeLabel}
                            </span>
                            <span className="text-xs font-medium text-primary">{event.relativeLabel}</span>
                          </div>

                          <p className="text-sm font-semibold text-foreground">{event.title}</p>

                          <div className="mt-3 space-y-1.5 text-xs text-muted-foreground">
                            <div className="flex items-center gap-2">
                              <Clock3 className="h-3.5 w-3.5" />
                              <span>{formatDateTime(event.startsAt)}</span>
                            </div>
                            {event.location ? (
                              <div className="flex items-center gap-2">
                                <MapPin className="h-3.5 w-3.5" />
                                <span>{event.location}</span>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <Button asChild variant="outline" className="mt-4 gap-2">
                    <Link to="/calendario" onClick={() => setEventsDrawerOpen(false)}>
                      <Calendar className="h-4 w-4" />
                      Abrir calendario
                    </Link>
                  </Button>
                </div>
              </SheetContent>
            </Sheet>

            <Button variant="outline" size="sm" className="gap-2" onClick={logout}>
              <LogOut className="h-4 w-4" />
              Sair
            </Button>
          </div>
        </header>

        <main className="p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

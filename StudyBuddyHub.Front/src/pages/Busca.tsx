import type { ReactNode } from "react";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Calendar, ChevronRight, ClipboardList, FileText, Search } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { apiRequest } from "@/lib/api";
import type { CalendarEventDto, SubjectDto, SummaryDto, TaskDto } from "@/lib/models";
import { formatRelativeDate, formatTaskDueDate, mapCalendarType } from "@/lib/presenters";

function normalizeText(value: string | null | undefined) {
  return (value ?? "").toLowerCase();
}

function formatEventDate(startsAt: string) {
  return new Date(startsAt).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Busca() {
  const [searchParams] = useSearchParams();
  const rawQuery = searchParams.get("q") ?? "";
  const query = rawQuery.trim().toLowerCase();

  const { data, isLoading } = useQuery({
    queryKey: ["global-search-page"],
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

  const subjects = useMemo(
    () =>
      (data?.subjects ?? []).filter((subject) =>
        !query ||
        normalizeText(subject.name).includes(query) ||
        normalizeText(subject.professor).includes(query) ||
        normalizeText(subject.description).includes(query),
      ),
    [data?.subjects, query],
  );

  const tasks = useMemo(
    () =>
      (data?.tasks ?? []).filter((task) =>
        !query ||
        normalizeText(task.title).includes(query) ||
        normalizeText(task.description).includes(query) ||
        normalizeText(task.subject?.name).includes(query),
      ),
    [data?.tasks, query],
  );

  const summaries = useMemo(
    () =>
      (data?.summaries ?? []).filter((summary) =>
        !query ||
        normalizeText(summary.title).includes(query) ||
        normalizeText(summary.excerpt).includes(query) ||
        normalizeText(summary.tags).includes(query) ||
        normalizeText(summary.subject?.name).includes(query),
      ),
    [data?.summaries, query],
  );

  const events = useMemo(
    () =>
      (data?.events ?? []).filter((event) =>
        !query ||
        normalizeText(event.title).includes(query) ||
        normalizeText(event.description).includes(query) ||
        normalizeText(event.location).includes(query) ||
        normalizeText(event.subject?.name).includes(query) ||
        normalizeText(mapCalendarType(event.type)).includes(query),
      ),
    [data?.events, query],
  );

  const totalResults = subjects.length + tasks.length + summaries.length + events.length;

  return (
    <AppLayout>
      <div className="mb-8">
        <p className="text-sm font-medium text-muted-foreground">Busca global</p>
        <h1 className="text-2xl font-bold text-foreground md:text-3xl">Resultados para "{rawQuery || "tudo"}"</h1>
        <p className="text-muted-foreground">
          {isLoading ? "Carregando resultados..." : `${totalResults} resultado(s) entre materias, tarefas, resumos e eventos.`}
        </p>
      </div>

      {!rawQuery.trim() ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
          <Search className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
          <p className="font-medium text-foreground">Digite algo na busca do topo.</p>
          <p className="mt-1 text-sm text-muted-foreground">Exemplos: genetica, prova, fisiologia, cardio.</p>
        </div>
      ) : (
        <div className="space-y-8">
          <SearchSection
            title="Materias"
            count={subjects.length}
            emptyMessage="Nenhuma materia encontrada."
            items={subjects.map((subject) => (
              <Link
                key={subject.id}
                to={`/materias/${subject.id}`}
                className="flex items-start justify-between rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-primary-light/20"
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 rounded-xl p-2" style={{ backgroundColor: `${subject.color}20`, color: subject.color }}>
                    <BookOpen className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">{subject.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {subject.period}o periodo{subject.professor ? ` • ${subject.professor}` : ""}
                    </p>
                  </div>
                </div>
                <ChevronRight className="mt-1 h-4 w-4 text-muted-foreground" />
              </Link>
            ))}
          />

          <SearchSection
            title="Tarefas"
            count={tasks.length}
            emptyMessage="Nenhuma tarefa encontrada."
            items={tasks.map((task) => (
              <div key={task.id} className="rounded-2xl border border-border bg-card p-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 rounded-xl bg-secondary p-2 text-secondary-foreground">
                    <ClipboardList className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground">{task.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {task.subject?.name ?? "Sem materia"} • {formatTaskDueDate(task.dueDate)}
                    </p>
                    {task.description ? <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{task.description}</p> : null}
                  </div>
                </div>
              </div>
            ))}
          />

          <SearchSection
            title="Resumos"
            count={summaries.length}
            emptyMessage="Nenhum resumo encontrado."
            items={summaries.map((summary) => (
              <Link
                key={summary.id}
                to={`/resumos/${summary.id}`}
                className="flex items-start justify-between rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-primary-light/20"
              >
                <div className="flex items-start gap-3">
                  <div
                    className="mt-0.5 rounded-xl p-2"
                    style={{ backgroundColor: `${summary.subject?.color ?? "#2DD4BF"}20`, color: summary.subject?.color ?? "#2DD4BF" }}
                  >
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">{summary.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {summary.subject?.name ?? "Sem materia"} • {formatRelativeDate(summary.updatedAt ?? summary.createdAt)}
                    </p>
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{summary.excerpt || "Sem trecho disponivel."}</p>
                  </div>
                </div>
                <ChevronRight className="mt-1 h-4 w-4 text-muted-foreground" />
              </Link>
            ))}
          />

          <SearchSection
            title="Eventos"
            count={events.length}
            emptyMessage="Nenhum evento encontrado."
            items={events.map((event) => (
              <Link
                key={event.id}
                to="/calendario"
                className="flex items-start justify-between rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-primary-light/20"
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 rounded-xl p-2" style={{ backgroundColor: `${event.color}20`, color: event.color }}>
                    <Calendar className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">{event.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {mapCalendarType(event.type)} • {formatEventDate(event.startsAt)}
                    </p>
                    {event.location ? <p className="mt-1 text-sm text-muted-foreground">{event.location}</p> : null}
                  </div>
                </div>
                <ChevronRight className="mt-1 h-4 w-4 text-muted-foreground" />
              </Link>
            ))}
          />
        </div>
      )}
    </AppLayout>
  );
}

type SearchSectionProps = {
  title: string;
  count: number;
  emptyMessage: string;
  items: ReactNode[];
};

function SearchSection({ title, count, emptyMessage, items }: SearchSectionProps) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
        <span className="text-sm text-muted-foreground">{count} resultado(s)</span>
      </div>
      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
            {emptyMessage}
          </div>
        ) : (
          items
        )}
      </div>
    </section>
  );
}

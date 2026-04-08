import { format, formatDistanceToNow, isToday, isTomorrow } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { CalendarEventDto, DeckDto, SubjectDto, SummaryDto, TaskDto } from "@/lib/models";
import type { TaskType } from "@/components/dashboard/TaskItem";

export function toTaskType(type: TaskDto["type"]): TaskType {
  return type.toLowerCase() as TaskType;
}

export function formatTaskDueDate(value?: string | null) {
  if (!value) {
    return undefined;
  }

  const date = new Date(value);

  if (isToday(date)) {
    return "Hoje";
  }

  if (isTomorrow(date)) {
    return "Amanha";
  }

  return format(date, "dd/MM", { locale: ptBR });
}

export function formatRelativeDate(value?: string | null) {
  if (!value) {
    return "Agora";
  }

  return formatDistanceToNow(new Date(value), { addSuffix: true, locale: ptBR });
}

export function buildSubjectMetrics(subject: SubjectDto, tasks: TaskDto[], summaries: SummaryDto[]) {
  const subjectTasks = tasks.filter((task) => task.subjectId === subject.id);
  const subjectSummaries = summaries.filter((summary) => summary.subjectId === subject.id);

  return {
    id: subject.id,
    name: subject.name,
    period: subject.period,
    color: subject.color,
    tasksTotal: subjectTasks.length,
    tasksCompleted: subjectTasks.filter((task) => task.completed).length,
    resumosCount: subjectSummaries.length,
  };
}

export function mapCalendarType(type: CalendarEventDto["type"]) {
  const map: Record<CalendarEventDto["type"], "prova" | "aula" | "pratica" | "estudo" | "entrega"> = {
    Exam: "prova",
    Class: "aula",
    Practice: "pratica",
    Study: "estudo",
    Delivery: "entrega",
  };

  return map[type];
}

export function summarizeDeck(deck: DeckDto) {
  const cards = deck.cards ?? [];

  return {
    id: deck.id,
    name: deck.name,
    subject: deck.subject?.name ?? "Sem materia",
    subjectColor: deck.subject?.color ?? "#2DD4BF",
    cardsTotal: cards.length,
    cardsNew: cards.filter((card) => card.isNew).length,
    cardsReview: cards.filter((card) => !card.isNew).length,
    cardsDue: cards.filter((card) => !card.nextReviewAt || new Date(card.nextReviewAt) <= new Date()).length,
    lastStudied: deck.lastStudiedAt ? formatRelativeDate(deck.lastStudiedAt) : undefined,
    masteryLevel: deck.masteryLevel,
  };
}

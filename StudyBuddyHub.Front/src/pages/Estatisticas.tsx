import { AppLayout } from "@/components/layout/AppLayout";
import { StatsCard } from "@/components/dashboard/StatsCard";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";
import type { DeckDto, SubjectDto, SummaryDto, TaskDto } from "@/lib/models";
import { Brain, CheckCircle2, Clock, Flame } from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const DAY_LABELS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sab"];

function getEventDate(value?: string | null) {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function startOfWeek(date: Date) {
  const normalized = startOfDay(date);
  const diff = normalized.getDay();
  normalized.setDate(normalized.getDate() - diff);
  return normalized;
}

function formatWeekLabel(date: Date) {
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export default function Estatisticas() {
  const { data, isLoading } = useQuery({
    queryKey: ["stats-page"],
    queryFn: async () => {
      const [tasks, summaries, decks, subjects] = await Promise.all([
        apiRequest<TaskDto[]>("/api/tasks"),
        apiRequest<SummaryDto[]>("/api/summaries"),
        apiRequest<DeckDto[]>("/api/decks"),
        apiRequest<SubjectDto[]>("/api/subjects"),
      ]);

      return { tasks, summaries, decks, subjects };
    },
  });

  const tasks = data?.tasks ?? [];
  const summaries = data?.summaries ?? [];
  const decks = data?.decks ?? [];
  const subjects = data?.subjects ?? [];

  const stats = [
    { title: "Tarefas", value: tasks.length, subtitle: "Total geral", icon: Clock, variant: "primary" as const },
    { title: "Concluidas", value: tasks.filter((task) => task.completed).length, subtitle: "Tarefas finalizadas", icon: CheckCircle2, variant: "success" as const },
    { title: "Flashcards", value: decks.reduce((acc, deck) => acc + (deck.cards?.length ?? 0), 0), subtitle: "Cards cadastrados", icon: Brain, variant: "accent" as const },
    { title: "Resumos", value: summaries.length, subtitle: "Material salvo", icon: Flame, variant: "default" as const },
  ];

  const recentActivity = [
    ...tasks.map((task) => getEventDate(task.updatedAt ?? task.createdAt)),
    ...summaries.map((summary) => getEventDate(summary.updatedAt ?? summary.createdAt)),
    ...decks.flatMap((deck) => [
      getEventDate(deck.updatedAt ?? deck.createdAt),
      ...(deck.cards?.map((card) => getEventDate(card.updatedAt ?? card.createdAt)) ?? []),
    ]),
  ].filter((date): date is Date => date !== null);

  const today = startOfDay(new Date());
  const studyHoursData = Array.from({ length: 7 }, (_, offset) => {
    const date = startOfDay(new Date(today));
    date.setDate(today.getDate() - (6 - offset));

    const count = recentActivity.filter((item) => startOfDay(item).getTime() === date.getTime()).length;

    return {
      day: DAY_LABELS[date.getDay()],
      hours: Number((count * 0.5).toFixed(1)),
    };
  });

  const weeklyProgress = Array.from({ length: 4 }, (_, offset) => {
    const weekStart = startOfWeek(new Date(today));
    weekStart.setDate(weekStart.getDate() - (21 - offset * 7));
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);

    const countItemsInRange = (dates: Array<Date | null>) =>
      dates.filter((date): date is Date => date !== null && date >= weekStart && date < weekEnd).length;

    return {
      week: formatWeekLabel(weekStart),
      tarefas: countItemsInRange(tasks.map((task) => getEventDate(task.updatedAt ?? task.createdAt))),
      resumos: countItemsInRange(summaries.map((summary) => getEventDate(summary.updatedAt ?? summary.createdAt))),
    };
  });

  const subjectDistribution = subjects.map((subject) => ({
    name: subject.name,
    value: tasks.filter((task) => task.subjectId === subject.id).length + summaries.filter((summary) => summary.subjectId === subject.id).length,
    color: subject.color,
  })).filter((item) => item.value > 0);

  return (
    <AppLayout>
      <div className="mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-foreground">Estatisticas</h1>
        <p className="text-muted-foreground">{isLoading ? "Carregando..." : "Indicadores do ambiente conectado"}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((stat) => <StatsCard key={stat.title} {...stat} />)}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <div className="rounded-xl border border-border bg-card p-5">
          <h3 className="font-semibold text-foreground mb-6">Atividade semanal</h3>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={studyHoursData}>
                <defs>
                  <linearGradient id="colorHours" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2DD4BF" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#2DD4BF" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="day" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickFormatter={(value) => `${value}h`} />
                <Tooltip />
                <Area type="monotone" dataKey="hours" stroke="#2DD4BF" strokeWidth={2} fillOpacity={1} fill="url(#colorHours)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <h3 className="font-semibold text-foreground mb-6">Distribuicao por materia</h3>
          <div className="flex items-center gap-6">
            <div className="h-[200px] w-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={subjectDistribution} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={2} dataKey="value">
                    {subjectDistribution.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 space-y-2">
              {subjectDistribution.length > 0 ? subjectDistribution.map((subject) => (
                <div key={subject.name} className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full" style={{ backgroundColor: subject.color }} />
                  <span className="text-sm text-foreground flex-1">{subject.name}</span>
                  <span className="text-sm font-medium text-muted-foreground">{subject.value}</span>
                </div>
              )) : <p className="text-sm text-muted-foreground">Nenhuma atividade vinculada a materias ainda.</p>}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <h3 className="font-semibold text-foreground mb-6">Progresso semanal</h3>
        <div className="h-[250px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weeklyProgress}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="week" stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <Tooltip />
              <Bar dataKey="tarefas" fill="#2DD4BF" radius={[4, 4, 0, 0]} />
              <Bar dataKey="resumos" fill="#FB923C" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </AppLayout>
  );
}

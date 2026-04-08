import { cn } from "@/lib/utils";
import { ChevronRight, BookOpen, CheckCircle2, FileText } from "lucide-react";
import { Link } from "react-router-dom";

interface SubjectCardProps {
  id: string;
  name: string;
  period: number;
  color: string;
  icon?: string;
  tasksTotal: number;
  tasksCompleted: number;
  resumosCount: number;
}

export function SubjectCard({
  id,
  name,
  period,
  color,
  tasksTotal,
  tasksCompleted,
  resumosCount,
}: SubjectCardProps) {
  const progress = tasksTotal > 0 ? (tasksCompleted / tasksTotal) * 100 : 0;

  return (
    <Link
      to={`/materias/${id}`}
      className="group block"
    >
      <div
        className={cn(
          "relative overflow-hidden rounded-xl border border-border bg-card p-5 transition-all duration-300",
          "hover:shadow-card-hover hover:-translate-y-1 hover:border-transparent"
        )}
        style={{
          borderColor: `${color}30`,
        }}
      >
        {/* Decorative gradient */}
        <div
          className="absolute top-0 right-0 w-32 h-32 rounded-full blur-3xl opacity-20 transition-opacity duration-300 group-hover:opacity-40"
          style={{ backgroundColor: color }}
        />

        {/* Header */}
        <div className="relative flex items-start justify-between mb-4">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110"
            style={{ backgroundColor: `${color}20` }}
          >
            <BookOpen className="h-6 w-6" style={{ color }} />
          </div>
          <span className="text-xs font-medium text-muted-foreground bg-muted px-2 py-1 rounded-full">
            {period}º Período
          </span>
        </div>

        {/* Title */}
        <h3 className="text-lg font-semibold text-foreground mb-4 group-hover:text-primary transition-colors">
          {name}
        </h3>

        {/* Progress bar */}
        <div className="mb-4">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-muted-foreground">Progresso</span>
            <span className="font-medium" style={{ color }}>
              {Math.round(progress)}%
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500 ease-out"
              style={{
                width: `${progress}%`,
                backgroundColor: color,
              }}
            />
          </div>
        </div>

        {/* Stats */}
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {tasksCompleted}/{tasksTotal}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <FileText className="h-4 w-4" />
              <span>{resumosCount}</span>
            </div>
          </div>
          <ChevronRight
            className="h-5 w-5 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1 group-hover:text-primary"
          />
        </div>
      </div>
    </Link>
  );
}

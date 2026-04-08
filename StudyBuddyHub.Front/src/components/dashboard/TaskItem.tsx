import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Check, Clock, BookOpen, FileText, FlaskConical, PenLine } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";

export type TaskType = "reading" | "exercise" | "lab" | "study" | "note";

interface TaskItemProps {
  id: string;
  title: string;
  subject: string;
  subjectColor: string;
  type: TaskType;
  dueDate?: string;
  completed?: boolean;
  onToggle?: (id: string) => void;
  actions?: ReactNode;
}

const typeIcons: Record<TaskType, typeof BookOpen> = {
  reading: BookOpen,
  exercise: PenLine,
  lab: FlaskConical,
  study: FileText,
  note: FileText,
};

const typeLabels: Record<TaskType, string> = {
  reading: "Leitura",
  exercise: "Exercício",
  lab: "Laboratório",
  study: "Estudo",
  note: "Anotação",
};

export function TaskItem({
  id,
  title,
  subject,
  subjectColor,
  type,
  dueDate,
  completed = false,
  onToggle,
  actions,
}: TaskItemProps) {
  const [isChecked, setIsChecked] = useState(completed);
  const Icon = typeIcons[type];

  useEffect(() => {
    setIsChecked(completed);
  }, [completed]);

  const handleToggle = () => {
    setIsChecked(!isChecked);
    onToggle?.(id);
  };

  return (
    <div
      className={cn(
        "group flex items-center gap-4 rounded-lg border border-border bg-card p-4 transition-all duration-200 hover:shadow-card",
        isChecked && "opacity-60"
      )}
    >
      {/* Checkbox */}
      <div className="flex-shrink-0">
        <Checkbox
          checked={isChecked}
          onCheckedChange={handleToggle}
          className={cn(
            "h-5 w-5 rounded-full border-2 transition-all duration-200",
            isChecked ? "border-success bg-success" : "border-muted-foreground"
          )}
        />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span
            className="inline-flex h-5 px-2 items-center rounded-full text-[10px] font-semibold uppercase tracking-wide"
            style={{
              backgroundColor: `${subjectColor}20`,
              color: subjectColor,
            }}
          >
            {subject}
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Icon className="h-3 w-3" />
            {typeLabels[type]}
          </span>
        </div>
        <p
          className={cn(
            "text-sm font-medium text-foreground truncate transition-all",
            isChecked && "line-through text-muted-foreground"
          )}
        >
          {title}
        </p>
      </div>

      {/* Due date */}
      {dueDate && (
        <div className="flex-shrink-0 flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="h-3.5 w-3.5" />
          <span>{dueDate}</span>
        </div>
      )}

      {actions ? <div className="flex-shrink-0">{actions}</div> : null}

      {/* Completion indicator */}
      {isChecked && (
        <div className="flex-shrink-0 flex h-6 w-6 items-center justify-center rounded-full bg-success animate-check-bounce">
          <Check className="h-3.5 w-3.5 text-success-foreground" />
        </div>
      )}
    </div>
  );
}

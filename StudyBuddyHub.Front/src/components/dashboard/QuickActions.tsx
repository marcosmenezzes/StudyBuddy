import { useState } from "react";
import { Plus, FileText, Layers, Calendar, Timer } from "lucide-react";
import { cn } from "@/lib/utils";
import { CreateTaskDialog } from "@/components/dialogs/CreateTaskDialog";
import { CreateResumoDialog } from "@/components/dialogs/CreateResumoDialog";
import { CreateDeckDialog } from "@/components/dialogs/CreateDeckDialog";
import { CreateEventDialog } from "@/components/dialogs/CreateEventDialog";

interface QuickActionsProps {
  className?: string;
}

export function QuickActions({ className }: QuickActionsProps) {
  const actions = [
    {
      id: "task",
      label: "Nova Tarefa",
      icon: Plus,
      color: "hsl(174, 58%, 40%)",
      dialog: CreateTaskDialog,
    },
    {
      id: "resumo",
      label: "Novo Resumo",
      icon: FileText,
      color: "hsl(12, 76%, 62%)",
      dialog: CreateResumoDialog,
    },
    {
      id: "flashcard",
      label: "Novo Deck",
      icon: Layers,
      color: "hsl(38, 92%, 50%)",
      dialog: CreateDeckDialog,
    },
    {
      id: "evento",
      label: "Evento",
      icon: Calendar,
      color: "hsl(152, 60%, 42%)",
      dialog: CreateEventDialog,
    },
  ];

  return (
    <div className={cn("flex flex-wrap gap-3", className)}>
      {actions.map((action, index) => {
        const DialogComponent = action.dialog;
        return (
          <DialogComponent
            key={action.id}
            trigger={
              <button
                className="group flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground shadow-sm transition-all duration-200 hover:shadow-card hover:-translate-y-0.5 animate-fade-in"
                style={{ animationDelay: `${index * 75}ms` }}
              >
                <div
                  className="flex h-7 w-7 items-center justify-center rounded-full transition-transform duration-200 group-hover:scale-110"
                  style={{ backgroundColor: `${action.color}20` }}
                >
                  <action.icon
                    className="h-4 w-4"
                    style={{ color: action.color }}
                  />
                </div>
                <span>{action.label}</span>
              </button>
            }
          />
        );
      })}
    </div>
  );
}

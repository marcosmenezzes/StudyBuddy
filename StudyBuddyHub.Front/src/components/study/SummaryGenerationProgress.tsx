import { useEffect, useMemo, useState } from "react";
import { BrainCircuit, FileSearch, LoaderCircle, Sparkles } from "lucide-react";
import { Progress } from "@/components/ui/progress";

type SummaryGenerationProgressProps = {
  isOpen: boolean;
  title?: string;
};

const STAGES = [
  { threshold: 18, label: "Lendo o resumo e extraindo os conceitos centrais", icon: FileSearch },
  { threshold: 42, label: "Mapeando temas, subtemas e pontos de alta cobranca", icon: BrainCircuit },
  { threshold: 72, label: "Gerando flashcards tecnicos para revisao ativa", icon: Sparkles },
  { threshold: 92, label: "Montando perguntas dificeis e respostas esperadas", icon: BrainCircuit },
  { threshold: 99, label: "Organizando o material final para abrir no estudo", icon: Sparkles },
];

function getEstimatedProgress(elapsedMs: number) {
  const seconds = elapsedMs / 1000;

  if (seconds < 4) {
    return 10 + seconds * 4;
  }

  if (seconds < 10) {
    return 26 + (seconds - 4) * 5;
  }

  if (seconds < 18) {
    return 56 + (seconds - 10) * 3.25;
  }

  if (seconds < 30) {
    return 82 + (seconds - 18) * 1;
  }

  return 94;
}

export function SummaryGenerationProgress({ isOpen, title }: SummaryGenerationProgressProps) {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      setElapsedMs(0);
      return;
    }

    const startedAt = Date.now();
    const interval = window.setInterval(() => {
      setElapsedMs(Date.now() - startedAt);
    }, 250);

    return () => window.clearInterval(interval);
  }, [isOpen]);

  const progress = useMemo(() => getEstimatedProgress(elapsedMs), [elapsedMs]);
  const activeStage = STAGES.find((stage) => progress <= stage.threshold) ?? STAGES[STAGES.length - 1];
  const ActiveIcon = activeStage.icon;
  const elapsedSeconds = Math.max(1, Math.round(elapsedMs / 1000));

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/75 px-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-[1.75rem] border border-border bg-card p-6 shadow-2xl">
        <div className="mb-5 flex items-start gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <LoaderCircle className="h-6 w-6 animate-spin" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Gerando material por IA</p>
            <h2 className="mt-1 text-lg font-semibold text-foreground">
              {title ? `Preparando estudo para ${title}` : "Preparando estudo do resumo"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              A estimativa abaixo serve para mostrar atividade. Em IA local, o tempo real pode variar conforme o resumo e o modelo.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-background/70 p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ActiveIcon className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium text-foreground">{activeStage.label}</span>
            </div>
            <span className="text-xs text-muted-foreground">{Math.round(progress)}%</span>
          </div>
          <Progress value={progress} className="h-2" />
          <p className="mt-3 text-xs text-muted-foreground">Tempo decorrido: {elapsedSeconds}s</p>
        </div>
      </div>
    </div>
  );
}

import { Flame, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

interface StreakCardProps {
  currentStreak: number;
  bestStreak: number;
  weekProgress: boolean[];
  className?: string;
}

const weekDays = ["D", "S", "T", "Q", "Q", "S", "S"];

export function StreakCard({
  currentStreak,
  bestStreak,
  weekProgress,
  className,
}: StreakCardProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-border bg-gradient-to-br from-accent/10 via-card to-warning/10 p-5",
        className
      )}
    >
      {/* Decorative flames */}
      <div className="absolute -right-4 -top-4 opacity-10">
        <Flame className="h-32 w-32 text-accent" />
      </div>

      <div className="relative">
        {/* Header */}
        <div className="flex items-center gap-2 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/20">
            <Flame className="h-5 w-5 text-accent animate-pulse" />
          </div>
          <div>
            <h3 className="text-sm font-medium text-foreground">Sequência de Estudos</h3>
            <p className="text-xs text-muted-foreground">Continue assim!</p>
          </div>
        </div>

        {/* Current streak */}
        <div className="flex items-baseline gap-2 mb-4">
          <span className="text-5xl font-bold text-foreground">{currentStreak}</span>
          <span className="text-lg text-muted-foreground">dias</span>
        </div>

        {/* Week progress */}
        <div className="flex items-center gap-2 mb-4">
          {weekDays.map((day, index) => (
            <div key={index} className="flex flex-col items-center gap-1">
              <div
                className={cn(
                  "h-8 w-8 rounded-lg flex items-center justify-center transition-all duration-300",
                  weekProgress[index]
                    ? "bg-success text-success-foreground shadow-sm"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {weekProgress[index] ? (
                  <Flame className="h-4 w-4" />
                ) : (
                  <span className="text-xs font-medium">{day}</span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Best streak */}
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <TrendingUp className="h-4 w-4 text-success" />
          <span>Melhor sequência:</span>
          <span className="font-semibold text-foreground">{bestStreak} dias</span>
        </div>
      </div>
    </div>
  );
}

import { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

interface StatsCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  trend?: {
    value: number;
    positive: boolean;
  };
  variant?: "default" | "primary" | "accent" | "success";
  className?: string;
}

export function StatsCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  variant = "default",
  className,
}: StatsCardProps) {
  const variants = {
    default: {
      bg: "bg-card",
      iconBg: "bg-muted",
      iconColor: "text-muted-foreground",
    },
    primary: {
      bg: "bg-gradient-to-br from-primary/10 to-primary/5",
      iconBg: "bg-primary",
      iconColor: "text-primary-foreground",
    },
    accent: {
      bg: "bg-gradient-to-br from-accent/10 to-accent/5",
      iconBg: "bg-accent",
      iconColor: "text-accent-foreground",
    },
    success: {
      bg: "bg-gradient-to-br from-success/10 to-success/5",
      iconBg: "bg-success",
      iconColor: "text-success-foreground",
    },
  };

  const v = variants[variant];

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-xl border border-border p-5 shadow-card transition-all duration-300 hover:shadow-card-hover hover:-translate-y-0.5",
        v.bg,
        className
      )}
    >
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <div className="flex items-baseline gap-2">
            <p className="text-3xl font-bold text-foreground tracking-tight">
              {value}
            </p>
            {trend && (
              <span
                className={cn(
                  "text-xs font-medium px-1.5 py-0.5 rounded-full",
                  trend.positive
                    ? "bg-success-light text-success"
                    : "bg-destructive/10 text-destructive"
                )}
              >
                {trend.positive ? "+" : ""}
                {trend.value}%
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          )}
        </div>
        <div
          className={cn(
            "flex h-12 w-12 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110",
            v.iconBg
          )}
        >
          <Icon className={cn("h-6 w-6", v.iconColor)} />
        </div>
      </div>
    </div>
  );
}

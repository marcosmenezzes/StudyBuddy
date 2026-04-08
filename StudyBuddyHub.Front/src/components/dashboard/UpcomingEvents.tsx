import { Calendar, Clock, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

interface Event {
  id: string;
  title: string;
  date: string;
  time: string;
  location?: string;
  type: "prova" | "aula" | "pratica" | "entrega";
  color: string;
}

interface UpcomingEventsProps {
  events: Event[];
  className?: string;
}

const typeLabels: Record<Event["type"], string> = {
  prova: "Prova",
  aula: "Aula",
  pratica: "Prática",
  entrega: "Entrega",
};

export function UpcomingEvents({ events, className }: UpcomingEventsProps) {
  return (
    <div className={cn("rounded-xl border border-border bg-card p-5", className)}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
            <Calendar className="h-4 w-4 text-primary" />
          </div>
          <h3 className="font-semibold text-foreground">Próximos Eventos</h3>
        </div>
        <button className="text-xs font-medium text-primary hover:underline">
          Ver todos
        </button>
      </div>

      <div className="space-y-3">
        {events.map((event, index) => (
          <div
            key={event.id}
            className="group flex items-start gap-3 rounded-lg border border-border/50 bg-muted/30 p-3 transition-all duration-200 hover:border-border hover:bg-muted/50 animate-fade-in"
            style={{ animationDelay: `${index * 100}ms` }}
          >
            {/* Date badge */}
            <div
              className="flex flex-col items-center justify-center h-12 w-12 rounded-lg text-center flex-shrink-0"
              style={{ backgroundColor: `${event.color}15` }}
            >
              <span
                className="text-lg font-bold leading-none"
                style={{ color: event.color }}
              >
                {event.date.split("/")[0]}
              </span>
              <span className="text-[10px] uppercase text-muted-foreground">
                {event.date.split("/")[1]}
              </span>
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span
                  className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded"
                  style={{
                    backgroundColor: `${event.color}20`,
                    color: event.color,
                  }}
                >
                  {typeLabels[event.type]}
                </span>
              </div>
              <p className="text-sm font-medium text-foreground truncate">
                {event.title}
              </p>
              <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {event.time}
                </span>
                {event.location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {event.location}
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

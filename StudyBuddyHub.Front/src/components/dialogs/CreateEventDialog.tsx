import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus } from "lucide-react";

interface CreateEventDialogProps {
  trigger?: React.ReactNode;
  onSave?: (event: {
    title: string;
    type: string;
    date: string;
    time: string;
    duration: string;
    location: string;
  }) => void;
  initialValues?: {
    title: string;
    type: string;
    date: string;
    time: string;
    duration: string;
    location: string;
  };
  title?: string;
  submitLabel?: string;
}

export function CreateEventDialog({
  trigger,
  onSave,
  initialValues,
  title = "Novo Evento",
  submitLabel = "Criar Evento",
}: CreateEventDialogProps) {
  const [open, setOpen] = useState(false);
  const [titleValue, setTitleValue] = useState("");
  const [type, setType] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [duration, setDuration] = useState("");
  const [location, setLocation] = useState("");

  useEffect(() => {
    if (!open) {
      return;
    }

    setTitleValue(initialValues?.title ?? "");
    setType(initialValues?.type ?? "");
    setDate(initialValues?.date ?? "");
    setTime(initialValues?.time ?? "");
    setDuration(initialValues?.duration ?? "");
    setLocation(initialValues?.location ?? "");
  }, [initialValues, open]);

  const handleSave = () => {
    if (!titleValue.trim() || !type || !date) return;
    onSave?.({ title: titleValue, type, date, time, duration, location });
    setTitleValue("");
    setType("");
    setDate("");
    setTime("");
    setDuration("");
    setLocation("");
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button size="sm" className="gap-2 bg-primary hover:bg-primary/90">
            <Plus className="h-4 w-4" />
            Novo Evento
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor="event-title">Titulo *</Label>
            <Input
              id="event-title"
              placeholder="Ex: Prova de Fisiologia"
              value={titleValue}
              onChange={(e) => setTitleValue(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label>Tipo *</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="prova">Prova</SelectItem>
                <SelectItem value="aula">Aula</SelectItem>
                <SelectItem value="pratica">Pratica</SelectItem>
                <SelectItem value="estudo">Estudo</SelectItem>
                <SelectItem value="entrega">Entrega</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="event-date">Data *</Label>
              <Input
                id="event-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="event-time">Horario</Label>
              <Input
                id="event-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="event-duration">Duracao</Label>
              <Select value={duration} onValueChange={setDuration}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="30min">30 minutos</SelectItem>
                  <SelectItem value="1h">1 hora</SelectItem>
                  <SelectItem value="1h30">1h30</SelectItem>
                  <SelectItem value="2h">2 horas</SelectItem>
                  <SelectItem value="3h">3 horas</SelectItem>
                  <SelectItem value="4h">4 horas</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="event-location">Local</Label>
              <Input
                id="event-location"
                placeholder="Ex: Sala 302"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave} disabled={!titleValue.trim() || !type || !date}>
              {submitLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

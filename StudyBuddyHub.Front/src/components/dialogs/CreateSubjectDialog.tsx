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

interface CreateSubjectDialogProps {
  trigger?: React.ReactNode;
  onSave?: (subject: {
    name: string;
    period: number;
    color: string;
    professor: string;
  }) => void;
  initialValues?: {
    name: string;
    period: number;
    color: string;
    professor?: string | null;
  };
  title?: string;
  submitLabel?: string;
}

const colorOptions = [
  { label: "Teal", value: "#2DD4BF" },
  { label: "Roxo", value: "#A78BFA" },
  { label: "Laranja", value: "#FB923C" },
  { label: "Vermelho", value: "#F87171" },
  { label: "Azul", value: "#38BDF8" },
  { label: "Verde", value: "#22C55E" },
  { label: "Amarelo", value: "#EAB308" },
  { label: "Rosa", value: "#EC4899" },
  { label: "Indigo", value: "#6366F1" },
];

export function CreateSubjectDialog({
  trigger,
  onSave,
  initialValues,
  title = "Nova Materia",
  submitLabel = "Criar Materia",
}: CreateSubjectDialogProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [period, setPeriod] = useState("");
  const [color, setColor] = useState("#2DD4BF");
  const [professor, setProfessor] = useState("");

  useEffect(() => {
    if (!open) {
      return;
    }

    setName(initialValues?.name ?? "");
    setPeriod(initialValues ? String(initialValues.period) : "");
    setColor(initialValues?.color ?? "#2DD4BF");
    setProfessor(initialValues?.professor ?? "");
  }, [initialValues, open]);

  const handleSave = () => {
    if (!name.trim() || !period) return;
    onSave?.({ name, period: Number(period), color, professor });
    setName("");
    setPeriod("");
    setColor("#2DD4BF");
    setProfessor("");
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button size="sm" className="gap-2 bg-primary hover:bg-primary/90">
            <Plus className="h-4 w-4" />
            Nova Materia
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor="subject-name">Nome da materia *</Label>
            <Input
              id="subject-name"
              placeholder="Ex: Fisiologia Cardiovascular"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Periodo *</Label>
              <Select value={period} onValueChange={setPeriod}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((item) => (
                    <SelectItem key={item} value={String(item)}>
                      {item}o Periodo
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Cor</Label>
              <div className="flex flex-wrap gap-2 pt-1">
                {colorOptions.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    className="h-7 w-7 rounded-full border-2 transition-transform hover:scale-110"
                    style={{
                      backgroundColor: item.value,
                      borderColor: color === item.value ? "hsl(var(--foreground))" : "transparent",
                    }}
                    onClick={() => setColor(item.value)}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="subject-professor">Professor</Label>
            <Input
              id="subject-professor"
              placeholder="Nome do professor"
              value={professor}
              onChange={(e) => setProfessor(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave} disabled={!name.trim() || !period}>
              {submitLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus } from "lucide-react";

interface CreateFlashcardDialogProps {
  trigger?: React.ReactNode;
  deckId?: string;
  onSave?: (card: {
    front: string;
    back: string;
    type: string;
  }) => void;
  initialValues?: {
    front: string;
    back: string;
    type: string;
  };
  title?: string;
  submitLabel?: string;
}

export function CreateFlashcardDialog({
  trigger,
  deckId,
  onSave,
  initialValues,
  title = "Novo Flashcard",
  submitLabel = "Criar Card",
}: CreateFlashcardDialogProps) {
  const [open, setOpen] = useState(false);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [type, setType] = useState("concept");

  useEffect(() => {
    if (!open) {
      return;
    }

    setFront(initialValues?.front ?? "");
    setBack(initialValues?.back ?? "");
    setType(initialValues?.type ?? "concept");
  }, [initialValues, open]);

  const handleSave = () => {
    if (!front.trim() || !back.trim()) return;
    onSave?.({ front, back, type });
    setFront("");
    setBack("");
    setType("concept");
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button size="sm" className="gap-2 bg-primary hover:bg-primary/90">
            <Plus className="h-4 w-4" />
            Novo Card
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label>Tipo do card</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="concept">Conceito</SelectItem>
                <SelectItem value="diagnosis">Diagnostico</SelectItem>
                <SelectItem value="treatment">Tratamento</SelectItem>
                <SelectItem value="physiology">Fisiologia</SelectItem>
                <SelectItem value="image">Imagem (Radiologia)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="card-front">Frente (Pergunta) *</Label>
            <Textarea
              id="card-front"
              placeholder="Ex: Quais sao os fatores de risco para IAM?"
              value={front}
              onChange={(e) => setFront(e.target.value)}
              rows={3}
              className="resize-none"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="card-back">Verso (Resposta) *</Label>
            <Textarea
              id="card-back"
              placeholder="Ex: Hipertensao, diabetes, dislipidemia, tabagismo, obesidade..."
              value={back}
              onChange={(e) => setBack(e.target.value)}
              rows={4}
              className="resize-none"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave} disabled={!front.trim() || !back.trim()}>
              {submitLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

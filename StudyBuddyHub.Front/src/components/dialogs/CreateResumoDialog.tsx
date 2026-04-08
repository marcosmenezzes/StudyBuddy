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

interface CreateResumoDialogProps {
  trigger?: React.ReactNode;
  subjects?: Array<{ id: string; name: string; color: string }>;
  onSave?: (resumo: {
    title: string;
    subject: string;
    template: string;
    tags: string[];
  }) => void;
  initialValues?: {
    title: string;
    subject: string;
    template: string;
    tags: string[];
  };
  title?: string;
  submitLabel?: string;
}

const templates = [
  { id: "blank", name: "Em branco" },
  { id: "patologia", name: "Patologia Geral" },
  { id: "farmacologia", name: "Farmacologia" },
  { id: "ficha-clinica", name: "Ficha Clinica" },
  { id: "anatomia", name: "Anatomia" },
];

export function CreateResumoDialog({
  trigger,
  subjects = [],
  onSave,
  initialValues,
  title = "Novo Resumo",
  submitLabel = "Criar Resumo",
}: CreateResumoDialogProps) {
  const [open, setOpen] = useState(false);
  const [titleValue, setTitleValue] = useState("");
  const [subject, setSubject] = useState("");
  const [template, setTemplate] = useState("blank");
  const [tagsInput, setTagsInput] = useState("");

  useEffect(() => {
    if (!open) {
      return;
    }

    setTitleValue(initialValues?.title ?? "");
    setSubject(initialValues?.subject ?? "");
    setTemplate(initialValues?.template ?? "blank");
    setTagsInput(initialValues?.tags.join(", ") ?? "");
  }, [initialValues, open]);

  const handleSave = () => {
    if (!titleValue.trim() || !subject) return;
    const tags = tagsInput.split(",").map((item) => item.trim()).filter(Boolean);
    onSave?.({ title: titleValue, subject, template, tags });
    setTitleValue("");
    setSubject("");
    setTemplate("blank");
    setTagsInput("");
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button size="sm" className="gap-2 bg-primary hover:bg-primary/90">
            <Plus className="h-4 w-4" />
            Novo Resumo
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor="resumo-title">Titulo *</Label>
            <Input id="resumo-title" value={titleValue} onChange={(e) => setTitleValue(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label>Materia *</Label>
            <Select value={subject} onValueChange={setSubject}>
              <SelectTrigger>
                <SelectValue placeholder={subjects.length === 0 ? "Nenhuma materia" : "Selecione a materia"} />
              </SelectTrigger>
              <SelectContent>
                {subjects.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    <div className="flex items-center gap-2">
                      <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                      {item.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Template</Label>
            <Select value={template} onValueChange={setTemplate}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {templates.map((item) => (
                  <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="resumo-tags">Tags</Label>
            <Input id="resumo-tags" value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={!titleValue.trim() || !subject || subjects.length === 0}>{submitLabel}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

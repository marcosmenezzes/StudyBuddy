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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus } from "lucide-react";

interface CreateTaskDialogProps {
  trigger?: React.ReactNode;
  subjects?: Array<{ id: string; name: string; color: string }>;
  onSave?: (task: {
    title: string;
    subject: string;
    type: string;
    dueDate: string;
    priority: string;
    description: string;
  }) => void;
  initialValues?: {
    title: string;
    subject: string;
    type: string;
    dueDate: string;
    priority: string;
    description: string;
  };
  title?: string;
  submitLabel?: string;
}

export function CreateTaskDialog({
  trigger,
  subjects = [],
  onSave,
  initialValues,
  title = "Nova Tarefa",
  submitLabel = "Criar Tarefa",
}: CreateTaskDialogProps) {
  const [open, setOpen] = useState(false);
  const [titleValue, setTitleValue] = useState("");
  const [subject, setSubject] = useState("");
  const [type, setType] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (!open) {
      return;
    }

    setTitleValue(initialValues?.title ?? "");
    setSubject(initialValues?.subject ?? "");
    setType(initialValues?.type ?? "");
    setDueDate(initialValues?.dueDate ?? "");
    setPriority(initialValues?.priority ?? "");
    setDescription(initialValues?.description ?? "");
  }, [initialValues, open]);

  const handleSave = () => {
    if (!titleValue.trim() || !subject || !type) return;
    onSave?.({ title: titleValue, subject, type, dueDate, priority, description });
    setTitleValue("");
    setSubject("");
    setType("");
    setDueDate("");
    setPriority("");
    setDescription("");
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button size="sm" className="gap-2 bg-primary hover:bg-primary/90">
            <Plus className="h-4 w-4" />
            Nova Tarefa
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor="task-title">Titulo *</Label>
            <Input id="task-title" value={titleValue} onChange={(e) => setTitleValue(e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Materia *</Label>
              <Select value={subject} onValueChange={setSubject}>
                <SelectTrigger>
                  <SelectValue placeholder={subjects.length === 0 ? "Nenhuma materia" : "Selecione"} />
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
              <Label>Tipo *</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="reading">Leitura</SelectItem>
                  <SelectItem value="exercise">Exercicio</SelectItem>
                  <SelectItem value="lab">Laboratorio</SelectItem>
                  <SelectItem value="study">Estudo</SelectItem>
                  <SelectItem value="note">Anotacao</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="task-date">Data de entrega</Label>
              <Input id="task-date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>

            <div className="space-y-2">
              <Label>Prioridade</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Baixa</SelectItem>
                  <SelectItem value="medium">Media</SelectItem>
                  <SelectItem value="high">Alta</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="task-desc">Descricao</Label>
            <Textarea id="task-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={!titleValue.trim() || !subject || !type || subjects.length === 0}>{submitLabel}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

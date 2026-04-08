import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowDown,
  Bold,
  BookOpenCheck,
  FileSearch,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Save,
  Search,
  Type,
  Underline,
} from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { SummaryGenerationProgress } from "@/components/study/SummaryGenerationProgress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiRequest } from "@/lib/api";
import type { GeneratedStudyMaterialDto, SubjectDto, SummaryDto } from "@/lib/models";
import { formatRelativeDate } from "@/lib/presenters";
import { toast } from "@/components/ui/use-toast";

const FONT_FAMILIES = [
  { value: "'Plus Jakarta Sans', sans-serif", label: "Plus Jakarta Sans" },
  { value: "'Crimson Pro', serif", label: "Crimson Pro" },
  { value: "Georgia, serif", label: "Georgia" },
  { value: "'Courier New', monospace", label: "Monospace" },
];

const FONT_SIZES = [
  { value: "3", label: "Normal" },
  { value: "4", label: "Grande" },
  { value: "5", label: "Titulo" },
];

function stripHtmlTags(value: string) {
  return value
    .replace(/<mark data-search-highlight="true">/g, "")
    .replace(/<\/mark>/g, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h1|h2|h3|h4|h5|h6)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function buildExcerpt(content: string) {
  const plainText = stripHtmlTags(content);
  return plainText.slice(0, 220);
}

function buildSummaryPayload(
  id: string | undefined,
  subjectId: string,
  title: string,
  contentHtml: string,
  tagsInput: string,
  template: string,
) {
  return {
    id,
    subjectId,
    title: title.trim(),
    excerpt: buildExcerpt(contentHtml),
    content: contentHtml,
    tags: tagsInput
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean)
      .join(","),
    template: template === "blank" ? null : template,
  };
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function clearHighlights(container: HTMLElement) {
  container.querySelectorAll('mark[data-search-highlight="true"]').forEach((mark) => {
    const parent = mark.parentNode;

    if (!parent) {
      return;
    }

    while (mark.firstChild) {
      parent.insertBefore(mark.firstChild, mark);
    }

    parent.removeChild(mark);
    parent.normalize();
  });
}

function highlightText(container: HTMLElement, term: string) {
  clearHighlights(container);

  if (!term.trim()) {
    return 0;
  }

  const regex = new RegExp(escapeRegExp(term), "gi");
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  let node = walker.nextNode();

  while (node) {
    const parentElement = node.parentElement;

    if (parentElement && parentElement.tagName !== "MARK" && node.textContent?.trim()) {
      textNodes.push(node as Text);
    }

    node = walker.nextNode();
  }

  let totalMatches = 0;

  textNodes.forEach((textNode) => {
    const text = textNode.textContent ?? "";
    const matches = Array.from(text.matchAll(regex));

    if (matches.length === 0) {
      return;
    }

    const fragment = document.createDocumentFragment();
    let lastIndex = 0;

    matches.forEach((match) => {
      const matchText = match[0];
      const matchIndex = match.index ?? 0;

      if (matchIndex > lastIndex) {
        fragment.appendChild(document.createTextNode(text.slice(lastIndex, matchIndex)));
      }

      const mark = document.createElement("mark");
      mark.dataset.searchHighlight = "true";
      mark.className = "rounded bg-warning/25 px-0.5 text-foreground";
      mark.textContent = matchText;
      fragment.appendChild(mark);

      totalMatches += 1;
      lastIndex = matchIndex + matchText.length;
    });

    if (lastIndex < text.length) {
      fragment.appendChild(document.createTextNode(text.slice(lastIndex)));
    }

    textNode.parentNode?.replaceChild(fragment, textNode);
  });

  const firstMatch = container.querySelector('mark[data-search-highlight="true"]');
  if (firstMatch instanceof HTMLElement) {
    firstMatch.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  return totalMatches;
}

function focusHighlightedMatch(container: HTMLElement, index: number) {
  const marks = Array.from(container.querySelectorAll('mark[data-search-highlight="true"]'));

  marks.forEach((mark) => {
    mark.classList.remove("bg-warning/40", "ring-2", "ring-primary");
    mark.classList.add("bg-warning/25");
  });

  const activeMark = marks[index];

  if (!(activeMark instanceof HTMLElement)) {
    return 0;
  }

  activeMark.classList.remove("bg-warning/25");
  activeMark.classList.add("bg-warning/40", "ring-2", "ring-primary");
  activeMark.scrollIntoView({ block: "center", behavior: "smooth" });

  return marks.length;
}

export default function ResumoEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<HTMLDivElement | null>(null);
  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [template, setTemplate] = useState("blank");
  const [tagsInput, setTagsInput] = useState("");
  const [contentHtml, setContentHtml] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [matchCount, setMatchCount] = useState(0);
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);
  const [searchDialogOpen, setSearchDialogOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const { data, isLoading } = useQuery({
    enabled: Boolean(id),
    queryKey: ["summary-editor", id],
    queryFn: async () => {
      const [summary, subjects] = await Promise.all([
        apiRequest<SummaryDto>(`/api/summaries/${id}`),
        apiRequest<SubjectDto[]>("/api/subjects"),
      ]);

      return { summary, subjects };
    },
  });

  useEffect(() => {
    if (!data?.summary) {
      return;
    }

    setTitle(data.summary.title);
    setSubjectId(data.summary.subjectId);
    setTemplate(data.summary.template ?? "blank");
    setTagsInput(data.summary.tags);
    setContentHtml(data.summary.content || "");
    setDirty(false);
    setMatchCount(0);
    setActiveMatchIndex(0);
  }, [data]);

  useLayoutEffect(() => {
    if (!editorRef.current) {
      return;
    }

    if (editorRef.current.innerHTML !== (contentHtml || "")) {
      editorRef.current.innerHTML = contentHtml || "";
    }
  }, [contentHtml]);

  const saveSummary = useMutation({
    mutationFn: () =>
      apiRequest<void>(`/api/summaries/${id}`, {
        method: "PUT",
        body: JSON.stringify(buildSummaryPayload(id, subjectId, title, contentHtml, tagsInput, template)),
      }),
    onSuccess: async () => {
      setDirty(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["summary-editor", id] }),
        queryClient.invalidateQueries({ queryKey: ["summaries-page"] }),
        queryClient.invalidateQueries({ queryKey: ["subject-detail"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["subjects-page"] }),
      ]);

      toast({
        title: "Resumo salvo",
        description: "As alteracoes do documento foram persistidas com sucesso.",
      });
    },
    onError: (error) => {
      toast({
        title: "Falha ao salvar",
        description: error instanceof Error ? error.message : "Nao foi possivel salvar o resumo.",
        variant: "destructive",
      });
    },
  });

  const generateStudyMaterial = useMutation({
    mutationFn: async () => {
      if (dirty) {
        await apiRequest<void>(`/api/summaries/${id}`, {
          method: "PUT",
          body: JSON.stringify(buildSummaryPayload(id, subjectId, title, contentHtml, tagsInput, template)),
        });
      }

      return apiRequest<GeneratedStudyMaterialDto>(`/api/summaries/${id}/study-material`, {
        method: "POST",
        body: JSON.stringify({
          flashcardCount: 5,
          questionCount: 5,
        }),
      });
    },
    onSuccess: async (result) => {
      setDirty(false);

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["summary-editor", id] }),
        queryClient.invalidateQueries({ queryKey: ["summaries-page"] }),
        queryClient.invalidateQueries({ queryKey: ["decks-page"] }),
        queryClient.invalidateQueries({ queryKey: ["flashcard-study"] }),
        queryClient.invalidateQueries({ queryKey: ["tasks-page"] }),
        queryClient.invalidateQueries({ queryKey: ["subject-detail"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);

      toast({
        title: "Resumo transformado em estudo",
        description: `${result.flashcardsGenerated} flashcards foram gerados e a tarefa de revisao foi atualizada.`,
      });

      navigate(`/flashcards/estudo/${result.deckId}`, {
        state: {
          focusSection: "questions",
        },
      });
    },
    onError: (error) => {
      toast({
        title: "Falha ao gerar estudo",
        description: error instanceof Error ? error.message : "A IA nao conseguiu gerar material confiavel com base no resumo. Tente novamente ou revise o resumo.",
        variant: "destructive",
      });
    },
  });

  const plainText = useMemo(() => stripHtmlTags(contentHtml), [contentHtml]);
  const characterCount = plainText.length;
  const wordCount = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;
  const estimatedPages = characterCount === 0 ? 1 : Math.max(1, Math.ceil(characterCount / 1800));
  const totalPages = Math.max(estimatedPages, 1);

  const syncCurrentPageFromScroll = () => {
    if (!workspaceRef.current) {
      return;
    }

    const pageHeight = 1120;
    const nextPage = Math.min(totalPages, Math.max(1, Math.round(workspaceRef.current.scrollTop / pageHeight) + 1));
    setCurrentPage(nextPage);
  };

  const syncEditorState = () => {
    if (!editorRef.current) {
      return;
    }

    clearHighlights(editorRef.current);
    const nextHtml = editorRef.current.innerHTML.trim();
    setContentHtml(nextHtml === "<br>" ? "" : nextHtml);
    setDirty(true);
    setMatchCount(0);
    setActiveMatchIndex(0);
  };

  const executeCommand = (command: string, value?: string) => {
    if (!editorRef.current) {
      return;
    }

    editorRef.current.focus();
    document.execCommand(command, false, value);
    syncEditorState();
  };

  const handleSearch = () => {
    if (!editorRef.current) {
      return;
    }

    editorRef.current.innerHTML = contentHtml || "";
    const matches = highlightText(editorRef.current, searchTerm);
    setMatchCount(matches);
    setActiveMatchIndex(0);

    if (matches > 0) {
      focusHighlightedMatch(editorRef.current, 0);
    }
  };

  const clearSearchState = () => {
    setSearchTerm("");
    setMatchCount(0);
    setActiveMatchIndex(0);

    if (editorRef.current) {
      editorRef.current.innerHTML = contentHtml || "";
    }
  };

  const goToNextMatch = () => {
    if (!editorRef.current || matchCount === 0) {
      return;
    }

    const nextIndex = (activeMatchIndex + 1) % matchCount;
    focusHighlightedMatch(editorRef.current, nextIndex);
    setActiveMatchIndex(nextIndex);
  };

  const goToPage = (page: number) => {
    if (!workspaceRef.current) {
      return;
    }

    const nextPage = Math.min(totalPages, Math.max(1, page));
    workspaceRef.current.scrollTo({
      top: (nextPage - 1) * 1120,
      behavior: "smooth",
    });
    setCurrentPage(nextPage);
  };

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") {
        event.preventDefault();
        setSearchDialogOpen(true);
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();

        if (!saveSummary.isPending && title.trim() && subjectId) {
          saveSummary.mutate();
        }
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [saveSummary, subjectId, title]);

  if (isLoading) {
    return (
      <AppLayout>
        <div className="space-y-6">
          <Skeleton className="h-5 w-36" />
          <div className="space-y-4">
            <Skeleton className="h-40 rounded-2xl" />
            <Skeleton className="h-[640px] rounded-2xl" />
          </div>
        </div>
      </AppLayout>
    );
  }

  if (!data?.summary) {
    return (
      <AppLayout>
        <p className="text-sm text-muted-foreground">Resumo nao encontrado.</p>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <SummaryGenerationProgress isOpen={generateStudyMaterial.isPending} title={title} />
      <div className="flex h-[calc(100vh-10.5rem)] flex-col overflow-hidden">
        <div className="mb-4 flex shrink-0 flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Editor de resumo</h1>
            <p className="text-muted-foreground">
              Documento salvo no campo de conteudo longo do banco. Ultima atualizacao {formatRelativeDate(data.summary.updatedAt ?? data.summary.createdAt)}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={() => generateStudyMaterial.mutate()}
              disabled={!title.trim() || !subjectId || generateStudyMaterial.isPending || saveSummary.isPending}
              className="gap-2"
            >
              <BookOpenCheck className="h-4 w-4" />
              {generateStudyMaterial.isPending ? "Gerando estudo..." : "Estudar resumo"}
            </Button>
            <Button onClick={() => saveSummary.mutate()} disabled={!title.trim() || !subjectId || saveSummary.isPending} className="gap-2">
              <Save className="h-4 w-4" />
              {saveSummary.isPending ? "Salvando..." : dirty ? "Salvar resumo" : "Salvo"}
            </Button>
          </div>
        </div>

        <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[1.5rem] border border-border bg-card shadow-card">
        <div className="border-b border-border px-5 py-4">
          <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div className="rounded-lg bg-primary-light/60 px-3 py-2">
                <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Caracteres</p>
                <p className="text-lg font-semibold text-foreground">{characterCount}</p>
              </div>
              <div className="rounded-lg bg-accent-light px-3 py-2">
                <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Palavras</p>
                <p className="text-lg font-semibold text-foreground">{wordCount}</p>
              </div>
              <div className="rounded-lg bg-secondary px-3 py-2">
                <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Paginas</p>
                <p className="text-lg font-semibold text-foreground">~{estimatedPages}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
                Pagina {currentPage}/{totalPages}
              </div>
              <Button variant="outline" size="sm" onClick={() => goToPage(currentPage - 1)} disabled={currentPage <= 1}>
                Anterior
              </Button>
              <Button variant="outline" size="sm" onClick={() => goToPage(currentPage + 1)} disabled={currentPage >= totalPages}>
                Proxima
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setSearchDialogOpen(true)}>
                Ctrl + F
              </Button>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="summary-title">Titulo do resumo</Label>
              <Input
                id="summary-title"
                value={title}
                onChange={(event) => {
                  setTitle(event.target.value);
                  setDirty(true);
                }}
                placeholder="Ex.: Semiologia cardiovascular"
                className="bg-background"
              />
            </div>

            <div className="space-y-2">
              <Label>Materia</Label>
              <Select
                value={subjectId}
                onValueChange={(value) => {
                  setSubjectId(value);
                  setDirty(true);
                }}
              >
                <SelectTrigger className="bg-background">
                  <SelectValue placeholder="Selecione a materia" />
                </SelectTrigger>
                <SelectContent>
                  {data.subjects.map((subject) => (
                    <SelectItem key={subject.id} value={subject.id}>
                      {subject.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Template</Label>
              <Select
                value={template}
                onValueChange={(value) => {
                  setTemplate(value);
                  setDirty(true);
                }}
              >
                <SelectTrigger className="bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="blank">Em branco</SelectItem>
                  <SelectItem value="patologia">Patologia Geral</SelectItem>
                  <SelectItem value="farmacologia">Farmacologia</SelectItem>
                  <SelectItem value="ficha-clinica">Ficha Clinica</SelectItem>
                  <SelectItem value="anatomia">Anatomia</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="summary-tags">Tags</Label>
              <Input
                id="summary-tags"
                value={tagsInput}
                onChange={(event) => {
                  setTagsInput(event.target.value);
                  setDirty(true);
                }}
                placeholder="semiologia, revisao, prova 1"
                className="bg-background"
              />
            </div>
          </div>
        </div>

        <div className="border-b border-border px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <Select defaultValue={FONT_FAMILIES[0].value} onValueChange={(value) => executeCommand("fontName", value)}>
              <SelectTrigger className="w-[220px] bg-background">
                <div className="flex items-center gap-2">
                  <Type className="h-4 w-4 text-muted-foreground" />
                  <SelectValue />
                </div>
              </SelectTrigger>
              <SelectContent>
                {FONT_FAMILIES.map((font) => (
                  <SelectItem key={font.value} value={font.value}>
                    {font.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select defaultValue="3" onValueChange={(value) => executeCommand("fontSize", value)}>
              <SelectTrigger className="w-[140px] bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FONT_SIZES.map((size) => (
                  <SelectItem key={size.value} value={size.value}>
                    {size.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button type="button" variant="outline" size="icon" onClick={() => executeCommand("bold")} aria-label="Negrito">
              <Bold className="h-4 w-4" />
            </Button>
            <Button type="button" variant="outline" size="icon" onClick={() => executeCommand("italic")} aria-label="Italico">
              <Italic className="h-4 w-4" />
            </Button>
            <Button type="button" variant="outline" size="icon" onClick={() => executeCommand("underline")} aria-label="Sublinhado">
              <Underline className="h-4 w-4" />
            </Button>
            <Button type="button" variant="outline" size="icon" onClick={() => executeCommand("hiliteColor", "#FDE68A")} aria-label="Destacar">
              <Highlighter className="h-4 w-4" />
            </Button>
            <Button type="button" variant="outline" size="icon" onClick={() => executeCommand("insertUnorderedList")} aria-label="Lista">
              <List className="h-4 w-4" />
            </Button>
            <Button type="button" variant="outline" size="icon" onClick={() => executeCommand("insertOrderedList")} aria-label="Lista numerada">
              <ListOrdered className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="min-h-0 flex-1 p-5">
          <div
            ref={workspaceRef}
            className="summary-workspace h-full overflow-y-auto rounded-[1.35rem] border border-border bg-secondary/35 p-6"
            onScroll={syncCurrentPageFromScroll}
          >
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              className="summary-editor min-h-[1040px] rounded-[1.25rem] bg-background px-[72px] py-[64px] text-[1.02rem] leading-8 text-foreground outline-none transition-shadow focus:shadow-glow"
              data-placeholder="Escreva o seu resumo aqui. Voce pode usar negrito, destaque, listas e trocar a fonte."
              style={{ minHeight: `${Math.max(totalPages, 1) * 1120}px` }}
              onInput={syncEditorState}
              onFocus={() => {
                if (matchCount > 0) {
                  clearSearchState();
                }
              }}
            />
          </div>
        </div>
        </section>
      </div>

      <Dialog open={searchDialogOpen} onOpenChange={setSearchDialogOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <FileSearch className="h-4 w-4 text-primary" />
              <DialogTitle>Buscar no resumo</DialogTitle>
            </div>
            <DialogDescription>
              Use Ctrl + F para abrir esta busca a qualquer momento sem ocupar a tela lateral.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Buscar palavra ou expressao"
                className="bg-background pl-9"
              />
            </div>

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={handleSearch} disabled={!searchTerm.trim()}>
                Procurar
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={goToNextMatch}
                disabled={matchCount === 0}
                aria-label="Ir para a proxima ocorrencia"
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
              <Button variant="ghost" onClick={clearSearchState} disabled={!searchTerm && matchCount === 0}>
                Limpar
              </Button>
            </div>

            <div className="rounded-2xl bg-muted/70 p-3 text-sm text-muted-foreground">
              {matchCount > 0
                ? `${activeMatchIndex + 1}/${matchCount} ocorrencia(s) destacadas no documento.`
                : "A busca destaca as ocorrencias sem alterar o conteudo salvo."}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}

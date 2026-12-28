import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Pencil,
  Files,
  Wand2,
  ImageIcon,
  Search,
  Loader2,
  Save,
  Upload,
  Trash2,
  Copy,
  Plus,
  ArrowUp,
  ArrowDown,
  Home,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { injectAppAuthMeta } from "@/lib/app-auth";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { getProject, saveVisualEdit } from "@/lib/ai-builder.functions";
import { listSiteMedia, uploadSiteMedia, deleteSiteMedia } from "@/lib/site-media.functions";
import { IntelligentMediaLibrary } from "@/components/ai-builder/intelligent-media-library";
import { SystemRenderEngine } from "@/components/ai-builder/system-render-engine";
import { PreviewErrorBoundary } from "@/components/ai-builder/preview-error-boundary";
import { SystemCodeTab } from "@/components/ai-builder/system-code-tab";


type Tab = "editor" | "paginas" | "estilos" | "midia" | "seo";

const TABS: { key: Tab; label: string; Icon: typeof Pencil }[] = [
  { key: "editor", label: "Editor do Site", Icon: Pencil },
  { key: "paginas", label: "Páginas", Icon: Files },
  { key: "estilos", label: "Estilos", Icon: Wand2 },
  { key: "midia", label: "Mídia", Icon: ImageIcon },
  { key: "seo", label: "SEO", Icon: Search },
];

function parseHtml(html: string): Document {
  return new DOMParser().parseFromString(html || "<!doctype html><html><head></head><body></body></html>", "text/html");
}
function serialize(doc: Document): string {
  return "<!DOCTYPE html>\n" + doc.documentElement.outerHTML;
}

export function SiteWorkspace({
  projectId,
  initialTab = "editor",
  initialSystemTab = "preview",
  onMissingProject,
}: {
  projectId: string | null;
  initialTab?: Tab;
  initialSystemTab?: "preview" | "codigo";
  onMissingProject?: () => void;
}) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [systemTab, setSystemTab] = useState<"preview" | "codigo">(initialSystemTab);
  const qc = useQueryClient();
  const getProjectFn = useServerFn(getProject);
  const saveFn = useServerFn(saveVisualEdit);
  const [saving, setSaving] = useState(false);

  useEffect(() => setTab(initialTab), [initialTab]);

  const project = useQuery({
    queryKey: ["ai-builder-project", projectId],
    queryFn: () => getProjectFn({ data: { id: projectId! } }),
    enabled: !!projectId,
  });

  const html = project.data?.current?.html ?? "";
  const hasSystemSpec = !!project.data?.systemSpec;

  const persist = async (next: string) => {
    if (!projectId) return;
    if (next.length < 100) {
      toast.error("HTML inválido");
      return;
    }
    setSaving(true);
    try {
      await saveFn({ data: { projectId, html: next } });
      await qc.invalidateQueries({ queryKey: ["ai-builder-project", projectId] });
      toast.success("Alterações salvas");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao salvar");
    } finally {
      setSaving(false);
    }
  };

  if (!projectId) {
    return (
      <div className="grid h-full place-items-center p-8 text-center">
        <div className="max-w-md space-y-3">
          <h2 className="text-xl font-bold">Nenhum site selecionado</h2>
          <p className="text-sm text-muted-foreground">
            Abra um projeto existente em <strong>Meus Sites</strong> ou crie um novo para usar este módulo.
          </p>
          <Button onClick={() => onMissingProject?.()}>Abrir Meus Sites</Button>
        </div>
      </div>
    );
  }

  if (project.isLoading) {
    return (
      <div className="grid h-full place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // SYSTEM-FIRST: se houver SystemSpec, ele tem prioridade sobre HTML.
  // Preview (renderer preservado) + aba Código (arquivos reais persistidos).
  if (hasSystemSpec && projectId) {
    return (
      <div className="nx-studio-editor flex h-full flex-col bg-background text-foreground">
        <div className="flex items-center gap-2 border-b bg-card/40 px-3 py-2 text-xs text-muted-foreground">
          <span className="rounded bg-primary/10 px-2 py-0.5 text-primary">SYSTEM</span>
          <span>{project.data?.systemSpec?.system_type ?? "sistema"}</span>
          <div className="ml-auto flex items-center gap-1">
            {(["preview", "codigo"] as const).map((k) => (
              <Button
                key={k}
                type="button"
                variant="ghost"
                size="sm"
                aria-pressed={systemTab === k}
                onClick={() => setSystemTab(k)}
                className={`rounded px-2 py-1 text-xs transition ${
                  systemTab === k ? "bg-primary/10 text-primary" : "hover:bg-foreground/5"
                }`}
              >
                {k === "preview" ? "Visualização" : "Código"}
              </Button>
            ))}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden">
          <div className={systemTab === "preview" ? "h-full" : "hidden h-full"}>
            <PreviewErrorBoundary><SystemRenderEngine projectId={projectId} /></PreviewErrorBoundary>
          </div>
          {systemTab === "codigo" ? <SystemCodeTab projectId={projectId} /> : null}
        </div>
      </div>
    );
  }

  return (
    <div className="nx-studio-editor flex h-full flex-col bg-background text-foreground">
      <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-border bg-card/40 px-3 py-2">
        {TABS.map(({ key, label, Icon }) => (
          <Button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            variant="ghost"
            aria-pressed={tab === key}
            className={`h-9 shrink-0 gap-2 border-b-2 px-3 text-xs transition ${
              tab === key
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="h-4 w-4" /> {label}
          </Button>
        ))}
        <div className="ml-auto flex items-center gap-2 pr-2 text-xs text-muted-foreground">
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span className="hidden sm:inline">{project.data?.project?.name}</span>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        {tab === "editor" && <EditorTab html={html} projectId={projectId} onSave={persist} saving={saving} />}
        {tab === "paginas" && <PagesTab html={html} onSave={persist} />}
        {tab === "estilos" && <StylesTab html={html} onSave={persist} />}
        {tab === "midia" && <IntelligentMediaLibrary projectId={projectId} />}
        {tab === "seo" && <SeoTab html={html} onSave={persist} />}
      </div>
    </div>
  );
}

/* ------------------------------ EDITOR ------------------------------ */

type EditableNode = { selector: string; tag: string; text: string };

function collectEditable(doc: Document): EditableNode[] {
  const out: EditableNode[] = [];
  const sels = ["h1", "h2", "h3", "p", "a", "button", "li", "span"];
  const seen = new Set<Element>();
  doc.body?.querySelectorAll(sels.join(",")).forEach((el) => {
    if (seen.has(el)) return;
    // skip nested editable parents
    if (el.querySelector(sels.join(","))) return;
    const text = el.textContent?.trim() ?? "";
    if (!text || text.length > 400) return;
    seen.add(el);
    // build path selector
    const path: string[] = [];
    let cur: Element | null = el;
    while (cur && cur !== doc.body && path.length < 6) {
      const parent: Element | null = cur.parentElement;
      const idx = parent ? Array.from(parent.children).indexOf(cur) : 0;
      path.unshift(`${cur.tagName.toLowerCase()}:nth-child(${idx + 1})`);
      cur = parent;
    }
    out.push({ selector: `body > ${path.join(" > ")}`, tag: el.tagName.toLowerCase(), text });
  });
  return out.slice(0, 80);
}

function EditorTab({
  html,
  projectId,
  onSave,
  saving,
}: {
  html: string;
  projectId: string;
  onSave: (next: string) => void;
  saving: boolean;
}) {
  const doc = useMemo(() => parseHtml(html), [html]);
  const initial = useMemo(() => collectEditable(doc), [doc]);
  const [edits, setEdits] = useState<Record<number, string>>({});
  const [mode, setMode] = useState<"visual" | "code">("visual");
  const [code, setCode] = useState(html);
  useEffect(() => {
    setEdits({});
    setCode(html);
  }, [html]);

  const applyVisual = () => {
    const next = parseHtml(html);
    initial.forEach((n, i) => {
      if (edits[i] == null) return;
      const el = next.querySelector(n.selector);
      if (el) el.textContent = edits[i];
    });
    onSave(serialize(next));
  };

  return (
    <div className="grid h-full grid-rows-[auto_minmax(0,1fr)] gap-3 p-3 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:grid-rows-1">
      <div className="flex min-h-0 flex-col gap-2 overflow-hidden rounded-lg border bg-[color:var(--surface-1)]">
        <div className="flex items-center gap-1 border-b p-2 text-xs">
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={mode === "visual"}
            onClick={() => setMode("visual")}
            className={`rounded px-2 py-1 ${mode === "visual" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
          >
            Texto
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={mode === "code"}
            onClick={() => setMode("code")}
            className={`rounded px-2 py-1 ${mode === "code" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
          >
            HTML
          </Button>
          <div className="ml-auto">
            <Button
              size="sm"
              disabled={saving}
              onClick={() => (mode === "visual" ? applyVisual() : onSave(code))}
            >
              <Save className="mr-1 h-3.5 w-3.5" /> Salvar
            </Button>
          </div>
        </div>
        {mode === "visual" ? (
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
            {initial.length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhum texto editável detectado.</p>
            )}
            {initial.map((n, i) => (
              <div key={i} className="space-y-1">
                <div className="text-[10px] uppercase text-muted-foreground">{n.tag}</div>
                {n.text.length > 80 ? (
                  <Textarea
                    rows={3}
                    value={edits[i] ?? n.text}
                    onChange={(e) => setEdits((p) => ({ ...p, [i]: e.target.value }))}
                  />
                ) : (
                  <Input
                    value={edits[i] ?? n.text}
                    onChange={(e) => setEdits((p) => ({ ...p, [i]: e.target.value }))}
                  />
                )}
              </div>
            ))}
          </div>
        ) : (
          <Textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="min-h-0 flex-1 resize-none rounded-none border-0 font-mono text-xs"
          />
        )}
      </div>
      <iframe
        title="Preview do site"
        srcDoc={injectAppAuthMeta(mode === "code" ? code : html, projectId, window.location.origin)}
        className="h-full w-full rounded-lg border bg-background"
        sandbox="allow-same-origin allow-scripts"
      />
    </div>
  );
}

/* ------------------------------ PAGES ------------------------------ */

function PagesTab({ html, onSave }: { html: string; onSave: (n: string) => void }) {
  const doc = useMemo(() => parseHtml(html), [html]);
  const sections = useMemo(
    () => Array.from(doc.querySelectorAll("body > section, main > section, body > header, body > footer")),
    [doc],
  );
  const items = sections.map((el, i) => {
    const id = el.id || `secao-${i + 1}`;
    const title =
      el.querySelector("h1,h2,h3")?.textContent?.trim() || el.tagName.toLowerCase();
    return { id, title, el };
  });

  const mutate = (fn: (d: Document) => void) => {
    const next = parseHtml(html);
    fn(next);
    onSave(serialize(next));
  };

  const move = (i: number, dir: -1 | 1) =>
    mutate((d) => {
      const list = Array.from(
        d.querySelectorAll("body > section, main > section, body > header, body > footer"),
      );
      const el = list[i];
      const target = list[i + dir];
      if (!el || !target) return;
      if (dir === -1) target.parentElement?.insertBefore(el, target);
      else target.parentElement?.insertBefore(el, target.nextSibling);
    });

  const remove = (i: number) =>
    mutate((d) => {
      const list = Array.from(
        d.querySelectorAll("body > section, main > section, body > header, body > footer"),
      );
      list[i]?.remove();
    });

  const duplicate = (i: number) =>
    mutate((d) => {
      const list = Array.from(
        d.querySelectorAll("body > section, main > section, body > header, body > footer"),
      );
      const el = list[i];
      if (!el) return;
      const clone = el.cloneNode(true) as Element;
      if (clone.id) clone.id = clone.id + "-copia";
      el.parentElement?.insertBefore(clone, el.nextSibling);
    });

  const rename = (i: number, value: string) =>
    mutate((d) => {
      const list = Array.from(
        d.querySelectorAll("body > section, main > section, body > header, body > footer"),
      );
      const el = list[i];
      if (!el) return;
      const slug = value
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      if (slug) el.id = slug;
    });

  const setHome = (i: number) =>
    mutate((d) => {
      const list = Array.from(
        d.querySelectorAll("body > section, main > section, body > header, body > footer"),
      );
      const el = list[i];
      if (!el || !d.body) return;
      d.body.insertBefore(el, d.body.firstChild);
    });

  const addSection = () =>
    mutate((d) => {
      const sec = d.createElement("section");
      sec.id = `nova-secao-${Date.now()}`;
      sec.style.cssText = "padding:80px 24px;text-align:center;";
      sec.innerHTML =
        '<h2 style="font-size:32px;margin:0 0 12px">Nova seção</h2><p style="opacity:.7">Edite este conteúdo pelo Editor.</p>';
      d.body?.appendChild(sec);
    });

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold">Páginas e seções</h3>
          <p className="text-xs text-muted-foreground">
            Este site é uma página única; gerencie suas seções abaixo.
          </p>
        </div>
        <Button size="sm" onClick={addSection}>
          <Plus className="mr-1 h-4 w-4" /> Nova seção
        </Button>
      </div>
      <div className="space-y-2">
        {items.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhuma seção identificada.</p>
        )}
        {items.map((it, i) => (
          <div
            key={i}
            className="flex flex-col gap-2 rounded-lg border bg-[color:var(--surface-1)] p-3 sm:flex-row sm:items-center"
          >
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{it.title}</div>
              <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                <span>#</span>
                <Input
                  defaultValue={it.id}
                  className="h-7 max-w-[200px] text-xs"
                  onBlur={(e) => {
                    if (e.target.value !== it.id) rename(i, e.target.value);
                  }}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-1">
              <Button size="sm" variant="ghost" onClick={() => setHome(i)} title="Tornar inicial">
                <Home className="h-3.5 w-3.5" />
              </Button>
              <Button size="sm" variant="ghost" onClick={() => move(i, -1)} disabled={i === 0}>
                <ArrowUp className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => move(i, 1)}
                disabled={i === items.length - 1}
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </Button>
              <Button size="sm" variant="ghost" onClick={() => duplicate(i)}>
                <Copy className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (confirm("Excluir esta seção?")) remove(i);
                }}
              >
                <Trash2 className="h-3.5 w-3.5 text-destructive" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------ STYLES ------------------------------ */

const STYLE_ID = "nx-style-overrides";
function readOverrides(doc: Document) {
  const tag = doc.getElementById(STYLE_ID);
  const css = tag?.textContent ?? "";
  const get = (k: string) => css.match(new RegExp(`${k}\\s*:\\s*([^;]+);`))?.[1]?.trim() ?? "";
  return {
    primary: get("--nx-primary") || "#7c3aed",
    bg: get("--nx-bg") || "#ffffff",
    text: get("--nx-text") || "#0f172a",
    font: get("--nx-font")?.replace(/['"]/g, "") || "",
    radius: get("--nx-radius") || "12px",
    fontSize: get("--nx-fs") || "16px",
    dark: /\.nx-dark\b/.test(css),
  };
}

function StylesTab({ html, onSave }: { html: string; onSave: (n: string) => void }) {
  const doc = useMemo(() => parseHtml(html), [html]);
  const [v, setV] = useState(() => readOverrides(doc));
  useEffect(() => setV(readOverrides(parseHtml(html))), [html]);

  const apply = () => {
    const next = parseHtml(html);
    const css = `:root{--nx-primary:${v.primary};--nx-bg:${v.bg};--nx-text:${v.text};--nx-radius:${v.radius};--nx-fs:${v.fontSize}${v.font ? `;--nx-font:'${v.font}'` : ""}}
body{background:var(--nx-bg)!important;color:var(--nx-text)!important;font-size:var(--nx-fs)!important${v.font ? `;font-family:var(--nx-font),system-ui,sans-serif!important` : ""}}
a,button,.btn,[class*="primary"]{--tw-bg-opacity:1}
.bg-primary,[style*="background:#"][data-nx]{background:var(--nx-primary)!important}
.rounded,.rounded-lg,.rounded-xl{border-radius:var(--nx-radius)!important}
${v.dark ? "body{background:#0b1020!important;color:#f8fafc!important}" : ""}`;
    let tag = next.getElementById(STYLE_ID);
    if (!tag) {
      tag = next.createElement("style");
      tag.id = STYLE_ID;
      next.head?.appendChild(tag);
    }
    tag.textContent = css;
    if (v.font) {
      const href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(v.font).replace(/%20/g, "+")}:wght@400;500;600;700&display=swap`;
      let link = next.querySelector(`link[data-nx-font]`) as HTMLLinkElement | null;
      if (!link) {
        link = next.createElement("link") as HTMLLinkElement;
        link.rel = "stylesheet";
        link.setAttribute("data-nx-font", "1");
        next.head?.appendChild(link);
      }
      link.href = href;
    }
    onSave(serialize(next));
  };

  const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );

  return (
    <div className="grid h-full content-start gap-8 overflow-y-auto p-5 xl:grid-cols-2">
      <div className="space-y-3">
        <h3 className="font-semibold">Cores globais</h3>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Primária">
            <Input type="color" value={v.primary} onChange={(e) => setV({ ...v, primary: e.target.value })} />
          </Field>
          <Field label="Fundo">
            <Input type="color" value={v.bg} onChange={(e) => setV({ ...v, bg: e.target.value })} />
          </Field>
          <Field label="Texto">
            <Input type="color" value={v.text} onChange={(e) => setV({ ...v, text: e.target.value })} />
          </Field>
        </div>
        <h3 className="pt-2 font-semibold">Tipografia</h3>
        <Field label="Família (Google Fonts)">
          <Input
            placeholder="Ex.: Inter, Poppins, Manrope"
            value={v.font}
            onChange={(e) => setV({ ...v, font: e.target.value })}
          />
        </Field>
        <Field label="Tamanho base">
          <Input value={v.fontSize} onChange={(e) => setV({ ...v, fontSize: e.target.value })} />
        </Field>
        <h3 className="pt-2 font-semibold">Espaçamento & Bordas</h3>
        <Field label="Raio de borda">
          <Input value={v.radius} onChange={(e) => setV({ ...v, radius: e.target.value })} />
        </Field>
        <div className="flex items-center justify-between pt-2">
          <Label>Tema escuro</Label>
          <Switch checked={v.dark} onCheckedChange={(c) => setV({ ...v, dark: c })} />
        </div>
        <Button variant="premium" className="w-full" onClick={apply}>
          <Save className="mr-2 h-4 w-4" /> Aplicar estilos
        </Button>
      </div>
      <div className="overflow-hidden rounded-lg border bg-background">
        <iframe title="Pré-visualização" srcDoc={html} className="h-full w-full" sandbox="allow-same-origin" />
      </div>
    </div>
  );
}

/* ------------------------------ MEDIA ------------------------------ */

function MediaTab() {
  const listFn = useServerFn(listSiteMedia);
  const uploadFn = useServerFn(uploadSiteMedia);
  const delFn = useServerFn(deleteSiteMedia);
  const qc = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [folder, setFolder] = useState("");

  const list = useQuery({
    queryKey: ["site-media", folder],
    queryFn: () => listFn({ data: { folder } }),
  });

  const onUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    for (const f of Array.from(files)) {
      if (f.size > 8 * 1024 * 1024) {
        toast.error(`${f.name} excede 8MB`);
        continue;
      }
      const base64 = await new Promise<string>((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result).split(",")[1] || "");
        r.onerror = rej;
        r.readAsDataURL(f);
      });
      try {
        await uploadFn({ data: { name: f.name, folder, contentType: f.type || "application/octet-stream", base64 } });
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Falha no upload");
      }
    }
    qc.invalidateQueries({ queryKey: ["site-media"] });
    toast.success("Upload concluído");
  };

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          placeholder="Pasta (opcional)"
          value={folder}
          onChange={(e) => setFolder(e.target.value)}
          className="max-w-[200px]"
        />
        <Button onClick={() => inputRef.current?.click()}>
          <Upload className="mr-2 h-4 w-4" /> Enviar arquivos
        </Button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/*,video/*,.svg,.ico"
          className="hidden"
          onChange={(e) => onUpload(e.target.files)}
        />
        <p className="ml-auto text-xs text-muted-foreground">
          {list.data?.items.length ?? 0} arquivos · imagens, vídeos e ícones
        </p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {list.isLoading ? (
          <div className="grid h-40 place-items-center">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {(list.data?.items ?? []).map((it) => (
              <div key={it.path} className="group overflow-hidden rounded-lg border bg-[color:var(--surface-1)]">
                <div className="aspect-square bg-muted">
                  {it.mime?.startsWith("video/") ? (
                    <video src={it.url} className="h-full w-full object-cover" muted />
                  ) : (
                    <img src={it.url} alt={it.name} className="h-full w-full object-cover" loading="lazy" />
                  )}
                </div>
                <div className="space-y-1 p-2">
                  <div className="truncate text-xs">{it.name}</div>
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2"
                      onClick={() => {
                        navigator.clipboard.writeText(it.url);
                        toast.success("URL copiada");
                      }}
                    >
                      <Copy className="h-3 w-3" />
                    </Button>
                    <a
                      href={it.url}
                      target="_blank"
                      rel="noreferrer"
                      className="grid h-7 w-7 place-items-center rounded hover:bg-muted"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2"
                      onClick={async () => {
                        if (!confirm(`Excluir ${it.name}?`)) return;
                        await delFn({ data: { path: it.path } });
                        qc.invalidateQueries({ queryKey: ["site-media"] });
                      }}
                    >
                      <Trash2 className="h-3 w-3 text-destructive" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
            {(list.data?.items ?? []).length === 0 && (
              <p className="col-span-full p-6 text-center text-sm text-muted-foreground">
                Nenhum arquivo enviado ainda.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------ SEO ------------------------------ */

function readSeo(doc: Document) {
  const head = doc.head;
  const get = (sel: string, attr = "content") =>
    (head?.querySelector(sel) as HTMLMetaElement | HTMLLinkElement | null)?.getAttribute(attr) ?? "";
  return {
    title: doc.title || "",
    description: get('meta[name="description"]'),
    ogTitle: get('meta[property="og:title"]'),
    ogDescription: get('meta[property="og:description"]'),
    ogImage: get('meta[property="og:image"]'),
    favicon: get('link[rel="icon"]', "href") || get('link[rel="shortcut icon"]', "href"),
    canonical: get('link[rel="canonical"]', "href"),
    robots: get('meta[name="robots"]') || "index,follow",
    noindex: /noindex/i.test(get('meta[name="robots"]')),
  };
}

function SeoTab({ html, onSave }: { html: string; onSave: (n: string) => void }) {
  const doc = useMemo(() => parseHtml(html), [html]);
  const [s, setS] = useState(() => readSeo(doc));
  useEffect(() => setS(readSeo(parseHtml(html))), [html]);

  const setMeta = (d: Document, selector: string, attr: string, value: string, create: () => HTMLElement) => {
    let el = d.head?.querySelector(selector) as HTMLElement | null;
    if (!value) {
      el?.remove();
      return;
    }
    if (!el) {
      el = create();
      d.head?.appendChild(el);
    }
    el.setAttribute(attr, value);
  };

  const apply = () => {
    const d = parseHtml(html);
    if (!d.head) d.documentElement.insertBefore(d.createElement("head"), d.body);
    let titleEl = d.head.querySelector("title");
    if (!titleEl) {
      titleEl = d.createElement("title");
      d.head.appendChild(titleEl);
    }
    titleEl.textContent = s.title;
    setMeta(d, 'meta[name="description"]', "content", s.description, () => {
      const m = d.createElement("meta");
      m.setAttribute("name", "description");
      return m;
    });
    setMeta(d, 'meta[property="og:title"]', "content", s.ogTitle, () => {
      const m = d.createElement("meta");
      m.setAttribute("property", "og:title");
      return m;
    });
    setMeta(d, 'meta[property="og:description"]', "content", s.ogDescription, () => {
      const m = d.createElement("meta");
      m.setAttribute("property", "og:description");
      return m;
    });
    setMeta(d, 'meta[property="og:image"]', "content", s.ogImage, () => {
      const m = d.createElement("meta");
      m.setAttribute("property", "og:image");
      return m;
    });
    setMeta(d, 'link[rel="icon"]', "href", s.favicon, () => {
      const l = d.createElement("link");
      l.setAttribute("rel", "icon");
      return l;
    });
    setMeta(d, 'link[rel="canonical"]', "href", s.canonical, () => {
      const l = d.createElement("link");
      l.setAttribute("rel", "canonical");
      return l;
    });
    const robotsValue = s.noindex ? "noindex,nofollow" : s.robots || "index,follow";
    setMeta(d, 'meta[name="robots"]', "content", robotsValue, () => {
      const m = d.createElement("meta");
      m.setAttribute("name", "robots");
      return m;
    });
    onSave(serialize(d));
  };

  return (
    <div className="grid h-full content-start gap-8 overflow-y-auto p-5 xl:grid-cols-2">
      <div className="space-y-3">
        <h3 className="font-semibold">Metadados da página</h3>
        <div className="space-y-1.5">
          <Label>Título ({s.title.length}/60)</Label>
          <Input value={s.title} maxLength={70} onChange={(e) => setS({ ...s, title: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label>Meta descrição ({s.description.length}/160)</Label>
          <Textarea
            rows={3}
            value={s.description}
            maxLength={180}
            onChange={(e) => setS({ ...s, description: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label>URL canônica</Label>
          <Input value={s.canonical} placeholder="https://..." onChange={(e) => setS({ ...s, canonical: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label>Favicon (URL)</Label>
          <Input value={s.favicon} onChange={(e) => setS({ ...s, favicon: e.target.value })} />
        </div>

        <h3 className="pt-2 font-semibold">Open Graph / Social</h3>
        <div className="space-y-1.5">
          <Label>OG Title</Label>
          <Input value={s.ogTitle} onChange={(e) => setS({ ...s, ogTitle: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label>OG Description</Label>
          <Textarea rows={2} value={s.ogDescription} onChange={(e) => setS({ ...s, ogDescription: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label>OG Image (URL)</Label>
          <Input value={s.ogImage} onChange={(e) => setS({ ...s, ogImage: e.target.value })} />
        </div>

        <h3 className="pt-2 font-semibold">Indexação</h3>
        <div className="flex items-center justify-between rounded-lg border p-3">
          <div>
            <Label>Bloquear indexação (noindex)</Label>
            <p className="text-xs text-muted-foreground">Impede que buscadores listem a página.</p>
          </div>
          <Switch checked={s.noindex} onCheckedChange={(c) => setS({ ...s, noindex: c })} />
        </div>

        <Button variant="premium" className="w-full" onClick={apply}>
          <Save className="mr-2 h-4 w-4" /> Salvar SEO
        </Button>
      </div>
      <div className="space-y-3">
        <div className="rounded-lg border bg-[color:var(--surface-1)] p-4">
          <div className="text-xs text-muted-foreground">Prévia Google</div>
          <div className="mt-2 text-lg text-primary">{s.title || "Título da página"}</div>
          <div className="text-xs text-muted-foreground">{s.canonical || "https://seusite.com/"}</div>
          <div className="mt-1 text-sm text-muted-foreground">
            {s.description || "Descrição que aparecerá nos resultados de busca."}
          </div>
        </div>
        <div className="rounded-lg border bg-[color:var(--surface-1)] p-4">
          <div className="text-xs text-muted-foreground">Prévia compartilhamento</div>
          {s.ogImage && (
            <img src={s.ogImage} alt="" className="mt-2 aspect-video w-full rounded object-cover" />
          )}
          <div className="mt-2 font-semibold">{s.ogTitle || s.title}</div>
          <div className="text-xs text-muted-foreground">{s.ogDescription || s.description}</div>
        </div>
        <div className="rounded-lg border bg-[color:var(--surface-1)] p-4 text-xs">
          <div className="font-semibold">Sitemap & robots</div>
          <p className="mt-1 text-muted-foreground">
            O sitemap do projeto publicado é gerado automaticamente em <code>/s/&lt;slug&gt;</code>. Esta página será {s.noindex ? "ocultada" : "incluída"}.
          </p>
        </div>
      </div>
    </div>
  );
}

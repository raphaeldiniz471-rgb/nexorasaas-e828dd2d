import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Rocket,
  Plus,
  Search,
  Star,
  Trash2,
  Monitor,
  Tablet,
  Smartphone,
  Send,
  Loader2,
  Sparkles,
  Download,
  History,
  Bot,
  User,
  ExternalLink,
  Clock,
  MessageSquare,
  Eye,
  Globe,
  Check,
  Copy,
  MoreVertical,
  Pencil,
  Files,
  Archive,
  ArchiveRestore,
  Wand2,
  MousePointerClick,
  Save,
  Activity,
  Code2,
  X,
  Paperclip,
  Share2,
  Maximize2,
  LayoutTemplate,
  Settings,
  Menu,
  RefreshCw,
  LayoutDashboard,
  CreditCard,
  Blocks,
  Database,
  Workflow,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  listProjects,
  createProject,
  deleteProject,
  getProject,
  chatBuilder,
  setActiveVersion,
  renameProject,
  duplicateProject,
  setProjectArchived,
  saveVisualEdit,
} from "@/lib/ai-builder.functions";
import {
  publishProject,
  getProjectPublication,
  unpublishProject,
} from "@/lib/site-publish.functions";
import { BriefingWizard } from "@/components/ai-builder/briefing-wizard";
import { supabase } from "@/integrations/supabase/client";

const PUBLIC_SITE_ORIGIN =
  (import.meta.env.VITE_PUBLIC_URL as string | undefined)?.replace(/\/$/, "") ??
  "https://mynexora.org";

export const Route = createFileRoute("/_authenticated/ai-builder")({
  component: BuilderPage,
  head: () => ({ meta: [{ title: "Nexora AI Builder" }] }),
});

const VIEWPORTS = {
  desktop: { w: "100%", icon: Monitor, label: "Desktop" },
  tablet: { w: "768px", icon: Tablet, label: "Tablet" },
  mobile: { w: "390px", icon: Smartphone, label: "Mobile" },
} as const;
type DeviceKey = keyof typeof VIEWPORTS;

function slugifySiteName(value?: string | null): string {
  return (value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function extractSiteNameFromHtml(html?: string | null): string {
  if (!html) return "";
  const title = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]?.trim();
  const ogTitle = html
    .match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1]
    ?.trim();
  const h1 = html
    .match(/<h1[^>]*>(.*?)<\/h1>/i)?.[1]
    ?.replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return title || ogTitle || h1 || "";
}

function BuilderPage() {
  const qc = useQueryClient();
  const listFn = useServerFn(listProjects);
  const createFn = useServerFn(createProject);
  const delFn = useServerFn(deleteProject);
  const renameFn = useServerFn(renameProject);
  const dupFn = useServerFn(duplicateProject);
  const archiveFn = useServerFn(setProjectArchived);
  const getFn = useServerFn(getProject);
  const chatFn = useServerFn(chatBuilder);
  const setVerFn = useServerFn(setActiveVersion);
  const publishFn = useServerFn(publishProject);
  const getPubFn = useServerFn(getProjectPublication);
  const unpubFn = useServerFn(unpublishProject);
  const saveEditFn = useServerFn(saveVisualEdit);

  const [showArchived, setShowArchived] = useState(false);
  const projects = useQuery({
    queryKey: ["aib-projects", showArchived],
    queryFn: () => listFn({ data: { includeArchived: showArchived } }),
  });
  const greeting = useQuery({
    queryKey: ["aib-greeting"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return { name: "" };
      const { data } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", u.user.id)
        .maybeSingle();
      const raw = (data?.full_name ?? u.user.email?.split("@")[0] ?? "").trim();
      return { name: raw.split(" ")[0] };
    },
    staleTime: 5 * 60 * 1000,
  });
  const [activeId, setActiveId] = useState<string | null>(null);
  const [device, setDevice] = useState<DeviceKey>("desktop");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [mobilePane, setMobilePane] = useState<1 | 2>(1); // 1 chat · 2 preview
  const [publishOpen, setPublishOpen] = useState(false);
  const [slugInput, setSlugInput] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [healthOpen, setHealthOpen] = useState(false);
  const [projectSearch, setProjectSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);
  const [chatWidth, setChatWidth] = useState(35);
  const [capabilitiesOpen, setCapabilitiesOpen] = useState(false);
  const [attachments, setAttachments] = useState<Array<{ name: string; type: string }>>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const touchStartX = useRef<number | null>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);

  const startResize = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const workspace = workspaceRef.current;
    if (!workspace) return;
    const resize = (pointerEvent: PointerEvent) => {
      const bounds = workspace.getBoundingClientRect();
      const percentage = ((pointerEvent.clientX - bounds.left) / bounds.width) * 100;
      setChatWidth(Math.min(55, Math.max(25, percentage)));
    };
    const stop = () => {
      window.removeEventListener("pointermove", resize);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", resize);
    window.addEventListener("pointerup", stop);
  };

  // Auto-select most recent
  useEffect(() => {
    if (!activeId && projects.data?.[0]) setActiveId(projects.data[0].id);
  }, [projects.data, activeId]);

  const detail = useQuery({
    queryKey: ["aib-project", activeId],
    queryFn: () => getFn({ data: { id: activeId! } }),
    enabled: !!activeId,
  });

  const publication = useQuery({
    queryKey: ["aib-publication", activeId],
    queryFn: () => getPubFn({ data: { projectId: activeId! } }),
    enabled: !!activeId,
  });

  const publishedSlug = publication.data?.slug ?? null;
  const publicUrl = publishedSlug ? `${PUBLIC_SITE_ORIGIN}/s/${publishedSlug}` : "";

  const handlePublish = async () => {
    if (!activeId) return;
    const slug = (slugInput || detail.data?.project?.name || "").toString();
    if (!slug.trim()) {
      toast.error("Informe um nome para a URL.");
      return;
    }
    setPublishing(true);
    try {
      const res = await publishFn({ data: { projectId: activeId, slug } });
      toast.success(`Publicado em /s/${res.slug}`);
      await qc.invalidateQueries({ queryKey: ["aib-publication", activeId] });
      setSlugInput(res.slug);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setPublishing(false);
    }
  };

  const handleUnpublish = async () => {
    if (!activeId || !confirm("Despublicar este site?")) return;
    try {
      await unpubFn({ data: { projectId: activeId } });
      await qc.invalidateQueries({ queryKey: ["aib-publication", activeId] });
      toast.success("Site despublicado.");
    } catch (error) {
      toast.error((error as Error).message || "Não foi possível despublicar o site.");
    }
  };

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [detail.data?.messages?.length, sending]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [activeId, sending]);

  const handleCreate = async () => {
    const row = await createFn({ data: { name: "Novo site" } });
    await qc.invalidateQueries({ queryKey: ["aib-projects"] });
    setActiveId(row.id);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Excluir este projeto?")) return;
    await delFn({ data: { id } });
    if (activeId === id) setActiveId(null);
    await qc.invalidateQueries({ queryKey: ["aib-projects"] });
  };

  const handleRename = async (id: string, current: string) => {
    const name = window.prompt("Novo nome do projeto:", current);
    if (!name?.trim()) return;
    await renameFn({ data: { id, name } });
    await qc.invalidateQueries({ queryKey: ["aib-projects"] });
    if (activeId === id) await qc.invalidateQueries({ queryKey: ["aib-project", id] });
  };

  const handleDuplicate = async (id: string) => {
    const res = await dupFn({ data: { id } });
    await qc.invalidateQueries({ queryKey: ["aib-projects"] });
    setActiveId(res.id);
    toast.success("Projeto duplicado");
  };

  const handleArchive = async (id: string, archived: boolean) => {
    await archiveFn({ data: { id, archived } });
    await qc.invalidateQueries({ queryKey: ["aib-projects"] });
    toast.success(archived ? "Projeto arquivado" : "Projeto restaurado");
  };

  const improveSite = () =>
    send(
      "Melhore meu site: refine o design para um nível Apple/Linear, melhore hierarquia visual, responsividade, copy persuasiva, SEO (title/description/og), acessibilidade e performance. Mantenha o conteúdo e cores, apenas evolua a qualidade.",
    );

  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardPrompt, setWizardPrompt] = useState("");
  const [showHome, setShowHome] = useState(true);
  useEffect(() => {
    if (projects.data && projects.data.length > 0) {
      // mantém home aberta apenas até o usuário decidir; não força fechar
    }
  }, [projects.data]);

  const startNewProject = async (focusInput = true) => {
    setShowHome(false);
    if (!activeId) {
      try {
        const row = await createFn({ data: { name: "Novo site" } });
        setActiveId(row.id);
        await qc.invalidateQueries({ queryKey: ["aib-projects"] });
      } catch (e) {
        toast.error((e as Error).message);
      }
    }
    if (focusInput) setTimeout(() => inputRef.current?.focus(), 100);
  };

  const runSend = async (text: string) => {
    const t = text.trim();
    if (!t || sending) return;
    let projectId = activeId;
    if (!projectId) {
      const row = await createFn({ data: { name: t.slice(0, 50) } });
      projectId = row.id;
      setActiveId(projectId);
      await qc.invalidateQueries({ queryKey: ["aib-projects"] });
    }
    setInput("");
    setSending(true);
    try {
      const attachmentContext = attachments.length
        ? `\n\nReferências anexadas: ${attachments.map((file) => `${file.name} (${file.type || "arquivo"})`).join(", ")}. Considere esses materiais como contexto do projeto.`
        : "";
      const res = await chatFn({ data: { projectId, message: `${t}${attachmentContext}` } });
      if (
        (res as { ok?: boolean }).ok === false &&
        (res as { code?: string }).code === "NO_CREDITS"
      ) {
        toast.error("Seu limite de uso foi atingido. Tente novamente mais tarde.");
      } else {
        toast.success("Projeto atualizado");
      }
      setAttachments([]);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["aib-project", projectId] }),
        qc.invalidateQueries({ queryKey: ["aib-projects"] }),
        qc.invalidateQueries({ queryKey: ["aib-publication", projectId] }),
      ]);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  const send = async (text: string) => {
    const t = text.trim();
    if (!t || sending) return;
    // Primeira geração do projeto (sem versões ainda) → abre o briefing.
    const versionsCount = detail.data?.versions?.length ?? 0;
    const isFirstGeneration = !activeId || versionsCount === 0;
    if (isFirstGeneration) {
      setWizardPrompt(t);
      setWizardOpen(true);
      return;
    }
    await runSend(t);
  };


  const switchVersion = async (versionId: string) => {
    if (!activeId) return;
    await setVerFn({ data: { projectId: activeId, versionId } });
    await qc.invalidateQueries({ queryKey: ["aib-project", activeId] });
  };

  const downloadHtml = () => {
    const html = detail.data?.current?.html;
    if (!html) return;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${detail.data?.project?.name ?? "site"}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const html = detail.data?.current?.html ?? "";
  const messages = detail.data?.messages ?? [];
  const vps = VIEWPORTS[device];

  // ===== Visual editor script (injected into iframe when editMode on) =====
  const EDITOR_SCRIPT = `<style>[data-nx-edit]:hover{outline:2px dashed #8b5cf6!important;outline-offset:2px;cursor:text}[data-nx-edit][contenteditable=true]:focus{outline:2px solid #8b5cf6!important}</style><script>(function(){var sel='h1,h2,h3,h4,h5,h6,p,span,a,li,button,strong,em,blockquote,td,th,label';document.querySelectorAll(sel).forEach(function(el){if(el.children.length===0||[].every.call(el.children,function(c){return['BR','STRONG','EM','SPAN','A','B','I','U'].indexOf(c.tagName)>=0})){el.setAttribute('data-nx-edit','1');el.setAttribute('contenteditable','true');el.addEventListener('click',function(e){e.preventDefault()});}});window.addEventListener('message',function(e){if(e.source!==parent||!e.data||e.data.type!=='nx-get-html')return;document.querySelectorAll('[data-nx-edit]').forEach(function(el){el.removeAttribute('data-nx-edit');el.removeAttribute('contenteditable')});parent.postMessage({type:'nx-html',html:'<!DOCTYPE html>'+document.documentElement.outerHTML},e.origin);});})();</script>`;
  const previewHtml =
    editMode && html ? html.replace(/<\/body>/i, EDITOR_SCRIPT + "</body>") : html;

  const handleSaveEdit = async () => {
    if (!activeId || !iframeRef.current) return;
    setSavingEdit(true);
    const handler = (e: MessageEvent) => {
      if (
        e.source !== iframeRef.current?.contentWindow ||
        e.origin !== "null" ||
        e.data?.type !== "nx-html" ||
        typeof e.data.html !== "string"
      )
        return;
      window.removeEventListener("message", handler);
      saveEditFn({ data: { projectId: activeId, html: e.data.html } })
        .then(() => qc.invalidateQueries({ queryKey: ["aib-project", activeId] }))
        .then(() => {
          toast.success("Edições salvas como nova versão");
          setEditMode(false);
        })
        .catch((err) => toast.error((err as Error).message))
        .finally(() => setSavingEdit(false));
    };
    window.addEventListener("message", handler);
    iframeRef.current.contentWindow?.postMessage({ type: "nx-get-html" }, "*");
    setTimeout(() => {
      window.removeEventListener("message", handler);
      setSavingEdit((s) => {
        if (s) toast.error("Tempo esgotado");
        return false;
      });
    }, 5000);
  };

  // ===== Health audit (client-side, sem créditos) =====
  const audit = (() => {
    if (!html) return null;
    const has = (re: RegExp) => re.test(html);
    const imgs = (html.match(/<img\b[^>]*>/gi) ?? []).length;
    const imgsAlt = (html.match(/<img\b[^>]*\balt=/gi) ?? []).length;
    const checks = [
      { ok: has(/<title>[^<]{5,}<\/title>/i), label: "Título (SEO)" },
      {
        ok: has(/<meta[^>]+name=["']description["'][^>]+content=["'][^"']{20,}/i),
        label: "Meta description",
      },
      { ok: has(/<meta[^>]+property=["']og:image["']/i), label: "OG image (compartilhamento)" },
      { ok: has(/<meta[^>]+name=["']viewport["']/i), label: "Viewport mobile" },
      { ok: has(/<h1\b/i), label: "Headline H1 presente" },
      { ok: imgs === 0 || imgsAlt / imgs >= 0.8, label: `Imagens com alt (${imgsAlt}/${imgs})` },
      { ok: !has(/lorem ipsum/i), label: "Sem lorem ipsum" },
      { ok: html.length < 250000, label: "Tamanho saudável (<250KB)" },
    ];
    const score = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
    return { score, checks };
  })();

  const exportReact = () => {
    if (!html) return;
    const escaped = html.replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
    const tsx = `// Exportado da Nexora — cole em pages/index.tsx (Next.js) ou app/page.tsx\nexport default function Page() {\n  const html = \`${escaped}\`;\n  return <div dangerouslySetInnerHTML={{ __html: html }} />;\n}\n`;
    const blob = new Blob([tsx], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${detail.data?.project?.name ?? "site"}.page.tsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-background">
      {showHome && (
        <WelcomeHome
          userName={greeting.data?.name || ""}
          onBuild={() => startNewProject(true)}
          onChat={() => startNewProject(true)}
          onExamples={() => setCapabilitiesOpen(true)}
        />
      )}
      {/* Header */}
      <div className="shrink-0 border-b border-border/40 bg-background/90 backdrop-blur-xl">
        <div className="grid h-12 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-2 sm:flex sm:px-3">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 shrink-0"
              onClick={() => setMenuOpen(true)}
              aria-label="Abrir menu do criador"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-primary to-accent">
              <Rocket className="h-4 w-4 text-primary-foreground" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="truncate text-sm font-semibold leading-none">
                {detail.data?.project?.name ?? "Nexora AI Builder"}
              </div>
              <div className="mt-0.5 hidden text-[10px] text-muted-foreground sm:block">
                Workspace de criação em tempo real
              </div>
            </div>
          </div>
          <Badge
            variant="outline"
            className="hidden h-7 border-primary/30 bg-primary/5 px-2.5 text-[10px] text-primary sm:inline-flex"
          >
            Nexora Studio
          </Badge>
        </div>

        {/* Mobile pane tabs */}
        <div className="lg:hidden px-3 pb-2 flex gap-1">
          {(
            [
              { k: 1, label: "Chat", Icon: MessageSquare },
              { k: 2, label: "Preview", Icon: Eye },
            ] as const
          ).map(({ k, label, Icon }) => (
            <button
              key={k}
              onClick={() => setMobilePane(k)}
              className={`flex-1 h-8 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${mobilePane === k ? "bg-indigo-500/15 text-indigo-200 border border-indigo-500/30" : "bg-muted/40 text-muted-foreground"}`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
      </div>

      {/* ===== Panels ===== */}
      {(() => {
        const ProjectsPanel = (
          <div className="h-full flex flex-col min-h-0 border-r border-border/40">
            <div className="p-3 border-b border-border/40 flex items-center justify-between gap-2">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                Seus projetos
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setShowArchived((v) => !v)}
                  className={`text-[10px] px-2 py-1 rounded-md border ${showArchived ? "bg-indigo-500/10 border-indigo-500/40 text-indigo-200" : "border-border/60 text-muted-foreground"}`}
                >
                  {showArchived ? "Arquivados" : "Ativos"}
                </button>
                <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={handleCreate}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="px-3 pb-2 space-y-2 border-b border-border/40">
              <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/30 px-2.5 focus-within:border-primary/50">
                <Search className="h-3.5 w-3.5 text-muted-foreground" />
                <input
                  value={projectSearch}
                  onChange={(event) => setProjectSearch(event.target.value)}
                  placeholder="Buscar projetos"
                  className="min-w-0 flex-1 bg-transparent py-2 text-xs outline-hidden"
                />
              </div>
              <div className="grid grid-cols-3 gap-1">
                {[
                  { label: "Recentes", Icon: Clock },
                  { label: "Favoritos", Icon: Star },
                  { label: "Templates", Icon: LayoutTemplate },
                ].map(({ label, Icon }) => (
                  <Button
                    key={label}
                    variant="ghost"
                    size="sm"
                    className="h-8 gap-1 px-1 text-[10px] text-muted-foreground"
                    onClick={() => toast.message(`${label} em breve`)}
                  >
                    <Icon className="h-3 w-3" /> {label}
                  </Button>
                ))}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1 min-h-0">
              {projects.data
                ?.filter((project) =>
                  project.name.toLowerCase().includes(projectSearch.toLowerCase()),
                )
                .map((p) => {
                  const pp = p as {
                    id: string;
                    name: string;
                    updated_at: string;
                    created_at?: string;
                    current_version_id?: string | null;
                    is_archived?: boolean;
                  };
                  return (
                    <div
                      key={pp.id}
                      onClick={() => {
                        setActiveId(pp.id);
                        setMobilePane(1);
                        setMenuOpen(false);
                      }}
                      className={`group flex items-center gap-1 rounded-lg px-2 py-2 text-sm cursor-pointer ${activeId === pp.id ? "bg-indigo-500/10 text-indigo-200 border border-indigo-500/30" : "hover:bg-muted/40 border border-transparent"}`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="truncate font-medium">{pp.name}</div>
                        <div className="text-[10px] text-muted-foreground flex items-center gap-1.5 mt-0.5">
                          <Clock className="h-2.5 w-2.5" />
                          {new Date(pp.updated_at).toLocaleDateString("pt-BR", {
                            day: "2-digit",
                            month: "short",
                          })}
                          {pp.current_version_id ? (
                            <span className="text-emerald-400">• rascunho</span>
                          ) : (
                            <span>• vazio</span>
                          )}
                        </div>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <button className="opacity-60 group-hover:opacity-100 h-7 w-7 rounded-md grid place-items-center hover:bg-muted/60 text-muted-foreground">
                            <MoreVertical className="h-3.5 w-3.5" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenuItem onClick={() => handleRename(pp.id, pp.name)}>
                            <Pencil className="h-3.5 w-3.5 mr-2" />
                            Renomear
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDuplicate(pp.id)}>
                            <Files className="h-3.5 w-3.5 mr-2" />
                            Duplicar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleArchive(pp.id, !pp.is_archived)}>
                            {pp.is_archived ? (
                              <>
                                <ArchiveRestore className="h-3.5 w-3.5 mr-2" />
                                Restaurar
                              </>
                            ) : (
                              <>
                                <Archive className="h-3.5 w-3.5 mr-2" />
                                Arquivar
                              </>
                            )}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-rose-400 focus:text-rose-400"
                            onClick={() => handleDelete(pp.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5 mr-2" />
                            Excluir
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  );
                })}
              {!projects.data?.length && (
                <div className="text-xs text-muted-foreground px-2 py-4 text-center">
                  {showArchived
                    ? "Nenhum projeto arquivado."
                    : "Nenhum projeto. Clique em + para criar."}
                </div>
              )}
            </div>
            <div className="border-t border-border/40 p-2 grid grid-cols-2 gap-1">
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="justify-start gap-2 text-xs text-muted-foreground"
              >
                <Link to="/configuracoes">
                  <Settings className="h-3.5 w-3.5" /> Configurações
                </Link>
              </Button>
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="justify-start gap-2 text-xs text-muted-foreground"
              >
                <Link to="/perfil">
                  <User className="h-3.5 w-3.5" /> Perfil
                </Link>
              </Button>
            </div>
          </div>
        );

        const ChatPanel = (
          <div className="h-full flex flex-col min-h-0">
            <div className="h-11 border-b border-border/40 px-3 flex items-center gap-2 shrink-0">
              <div className="text-xs font-medium truncate flex-1">
                {detail.data?.project?.name ?? "Chat IA"}
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={!html || sending}
                onClick={improveSite}
                className="h-7 px-2.5 text-xs gap-1 border-indigo-500/40 hover:bg-indigo-500/10"
              >
                <Wand2 className="h-3.5 w-3.5 text-indigo-400" /> Melhorar
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setCapabilitiesOpen((open) => !open)}
                className="h-7 px-2 text-xs gap-1 text-muted-foreground"
              >
                <Blocks className="h-3.5 w-3.5" /> Capacidades
              </Button>
            </div>
            {capabilitiesOpen && (
              <div className="grid shrink-0 grid-cols-2 gap-2 border-b border-border/40 bg-muted/20 p-3 sm:grid-cols-4">
                {[
                  { Icon: Workflow, label: "Fluxos completos", text: "Páginas, telas e jornadas" },
                  { Icon: Database, label: "Arquitetura", text: "Dados, APIs e integrações" },
                  { Icon: ShieldCheck, label: "Permissões", text: "Acessos e estados seguros" },
                  { Icon: Sparkles, label: "Design premium", text: "UX, imagens e animações" },
                ].map(({ Icon, label, text }) => (
                  <div
                    key={label}
                    className="rounded-lg border border-border/50 bg-background/60 p-2"
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-medium">
                      <Icon className="h-3.5 w-3.5 text-primary" /> {label}
                    </div>
                    <div className="mt-1 text-[10px] text-muted-foreground">{text}</div>
                  </div>
                ))}
              </div>
            )}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0">
              {messages.length === 0 && (
                <div className="relative overflow-hidden rounded-2xl border border-indigo-500/20 bg-[radial-gradient(ellipse_at_top,rgba(79,70,229,0.18),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgba(59,130,246,0.12),transparent_55%),linear-gradient(180deg,#0a0a1a_0%,#050514_100%)] px-4 py-8 sm:px-8 sm:py-12">
                  {/* glow particles */}
                  <div className="pointer-events-none absolute inset-0 opacity-60">
                    <div className="absolute left-[10%] top-[20%] h-1 w-1 rounded-full bg-indigo-300 shadow-[0_0_8px_2px_rgba(129,140,248,0.8)]" />
                    <div className="absolute left-[80%] top-[15%] h-1 w-1 rounded-full bg-blue-300 shadow-[0_0_8px_2px_rgba(96,165,250,0.8)]" />
                    <div className="absolute left-[30%] top-[80%] h-1 w-1 rounded-full bg-indigo-300 shadow-[0_0_8px_2px_rgba(165,180,252,0.8)]" />
                    <div className="absolute left-[65%] top-[70%] h-[3px] w-[3px] rounded-full bg-indigo-200 shadow-[0_0_10px_3px_rgba(165,180,252,0.7)]" />
                  </div>

                  <div className="relative text-center">
                    <div className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.3em] text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-blue-400 to-sky-400">
                      Nexora Construtor
                    </div>
                    <h2 className="mt-3 text-2xl sm:text-4xl font-bold tracking-tight text-white">
                      Bem-vindo{greeting.data?.name ? `, ${greeting.data.name}` : ""}!{" "}
                      <span className="inline-block animate-pulse">👋</span>
                    </h2>
                    <p className="mt-2 text-base sm:text-xl font-semibold text-slate-200">
                      Vamos construir algo incrível hoje?
                    </p>
                    <p className="mt-1 text-xs sm:text-sm text-slate-400">
                      Escolha como deseja começar seu projeto.
                    </p>
                  </div>

                  <div className="relative mt-6 grid gap-3 sm:mt-8 sm:grid-cols-2 sm:gap-4">
                    {/* Card 1 — Construir Site */}
                    <button
                      type="button"
                      onClick={() => inputRef.current?.focus()}
                      className="group relative overflow-hidden rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-950/40 via-slate-950/40 to-slate-950/60 p-5 text-left backdrop-blur-xl transition-all hover:border-indigo-400/60 hover:shadow-[0_0_40px_-10px_rgba(79,70,229,0.6)] hover:-translate-y-0.5"
                    >
                      <div className="pointer-events-none absolute -inset-px rounded-2xl bg-gradient-to-br from-indigo-500/0 via-indigo-500/0 to-blue-500/0 opacity-0 transition-opacity group-hover:opacity-100" />
                      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 shadow-[0_8px_24px_-8px_rgba(79,70,229,0.7)]">
                        <Rocket className="h-7 w-7 text-white" />
                      </div>
                      <h3 className="mt-4 text-lg font-bold text-white">Construir Agora</h3>
                      <p className="mt-1 text-xs text-slate-400">
                        Crie seu site em poucos minutos usando IA.
                      </p>
                      <div className="mt-5 flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-sky-600 text-sm font-semibold text-white shadow-[0_8px_24px_-8px_rgba(99,102,241,0.7)] transition-shadow group-hover:shadow-[0_10px_30px_-8px_rgba(59,130,246,0.8)]">
                        Construir Site <Send className="h-4 w-4" />
                      </div>
                    </button>

                    {/* Card 2 — Conversar Antes de Construir */}
                    <button
                      type="button"
                      onClick={() => inputRef.current?.focus()}
                      className="group relative overflow-hidden rounded-2xl border border-blue-500/30 bg-gradient-to-br from-blue-950/40 via-slate-950/40 to-slate-950/60 p-5 text-left backdrop-blur-xl transition-all hover:border-blue-400/60 hover:shadow-[0_0_40px_-10px_rgba(59,130,246,0.6)] hover:-translate-y-0.5"
                    >
                      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-[0_8px_24px_-8px_rgba(59,130,246,0.7)]">
                        <MessageSquare className="h-7 w-7 text-white" />
                      </div>
                      <h3 className="mt-4 text-lg font-bold text-white">
                        Conversar Antes de Construir
                      </h3>
                      <p className="mt-1 text-xs text-slate-400">
                        Converse com a IA para definir seu projeto antes da geração do site.
                      </p>
                      <div className="mt-5 flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-sm font-semibold text-white shadow-[0_8px_24px_-8px_rgba(59,130,246,0.7)] transition-shadow group-hover:shadow-[0_10px_30px_-8px_rgba(99,102,241,0.8)]">
                        Conversar com a IA <Send className="h-4 w-4" />
                      </div>
                    </button>
                  </div>

                  <div className="relative mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/5 bg-white/[0.02] px-4 py-3 backdrop-blur">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-indigo-500/20 to-blue-500/20">
                        <Sparkles className="h-4 w-4 text-indigo-300" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white">
                          Não sabe por onde começar?
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          A IA planeja arquitetura, UX, dados e design antes de construir.
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {messages.map((m) => {
                const isUser = m.role === "user";
                return (
                  <div
                    key={m.id}
                    className={`flex gap-2 animate-fade-in ${isUser ? "justify-end" : "justify-start"}`}
                  >
                    {!isUser && (
                      <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-500 grid place-items-center shrink-0">
                        <Bot className="h-3.5 w-3.5 text-white" />
                      </div>
                    )}
                    <div
                      className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap leading-relaxed ${
                        isUser
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted/60 text-foreground"
                      }`}
                    >
                      {m.content}
                    </div>
                    {isUser && (
                      <div className="h-7 w-7 rounded-lg bg-muted grid place-items-center shrink-0">
                        <User className="h-3.5 w-3.5" />
                      </div>
                    )}
                  </div>
                );
              })}
              {sending && (
                <div className="flex gap-2 animate-fade-in">
                  <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-500 grid place-items-center">
                    <Bot className="h-3.5 w-3.5 text-white" />
                  </div>
                  <div className="rounded-2xl px-3.5 py-2 text-sm bg-muted/60 inline-flex items-center gap-2">
                    <Loader2 className="h-3 w-3 animate-spin" /> Planejando e construindo…
                  </div>
                </div>
              )}
            </div>
            {attachments.length > 0 && (
              <div className="border-t border-border/40 px-3 pt-2 flex flex-wrap gap-1.5">
                {attachments.map((file) => (
                  <Badge
                    key={`${file.name}-${file.type}`}
                    variant="secondary"
                    className="gap-1 text-[10px]"
                  >
                    <Paperclip className="h-3 w-3" />
                    {file.name}
                    <button
                      type="button"
                      aria-label={`Remover ${file.name}`}
                      onClick={() =>
                        setAttachments((current) => current.filter((item) => item !== file))
                      }
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="border-t border-border/40 p-3 flex gap-2 items-end bg-background/50"
            >
              <label
                className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl border border-border/60 text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
                title="Anexar imagens, logos, PDFs, vídeos ou referências"
              >
                <Paperclip className="h-4 w-4" />
                <input
                  type="file"
                  multiple
                  accept="image/*,application/pdf,video/*"
                  className="hidden"
                  onChange={(event) => {
                    const files = Array.from(event.target.files ?? []);
                    setAttachments((current) => [
                      ...current,
                      ...files.map((file) => ({ name: file.name, type: file.type })),
                    ]);
                    event.target.value = "";
                  }}
                />
              </label>
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                placeholder="Descreva um site, SaaS, CRM, loja ou aplicação…"
                rows={1}
                className="flex-1 resize-none bg-muted/40 border border-border/60 rounded-xl px-3 py-2 text-sm outline-none focus:border-indigo-500/60 max-h-40"
              />
              <Button
                type="submit"
                size="icon"
                disabled={sending || !input.trim()}
                className="rounded-xl h-9 w-9 shrink-0"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </form>
            <div className="px-3 pb-2 text-[10px] text-muted-foreground">
              O arquiteto Nexora mantém o contexto e evolui o projeto sem apagar o que já funciona.
            </div>
          </div>
        );

        const PreviewPanel = (
          <div className="flex h-full min-h-0 flex-col bg-gradient-to-br from-muted/30 to-background">
            <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border/40 px-2">
              <div className="hidden items-center gap-1 sm:flex" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-destructive/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-accent/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-primary/70" />
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 shrink-0"
                disabled={!html}
                onClick={() => setPreviewKey((value) => value + 1)}
                title="Atualizar preview"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
              <div className="hidden min-w-0 flex-1 items-center rounded-lg border border-border/50 bg-background/70 px-3 py-1.5 text-[11px] text-muted-foreground md:flex">
                <Globe className="mr-2 h-3 w-3 shrink-0" />
                <span className="truncate">
                  {publicUrl ||
                    `https://${slugifySiteName(detail.data?.project?.name) || "seu-site"}.nexora.site`}
                </span>
              </div>
              <div className="flex gap-0.5 bg-muted/40 rounded-lg p-0.5">
                {(Object.keys(VIEWPORTS) as DeviceKey[]).map((k) => {
                  const Icon = VIEWPORTS[k].icon;
                  return (
                    <button
                      key={k}
                      onClick={() => setDevice(k)}
                      className={`h-7 w-8 rounded grid place-items-center ${device === k ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                      title={VIEWPORTS[k].label}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </button>
                  );
                })}
              </div>
              {detail.data?.versions?.length ? (
                <select
                  value={detail.data.current?.id ?? ""}
                  onChange={(e) => switchVersion(e.target.value)}
                  className="text-xs bg-muted/40 border border-border/60 rounded-lg px-2 py-1 outline-none min-w-0 max-w-[140px]"
                >
                  {detail.data.versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      v{v.version_number} ·{" "}
                      {new Date(v.created_at).toLocaleTimeString("pt-BR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </option>
                  ))}
                </select>
              ) : null}
              <div className="ml-auto flex gap-1 items-center">
                {editMode ? (
                  <>
                    <Button
                      size="sm"
                      onClick={handleSaveEdit}
                      disabled={savingEdit}
                      className="h-7 px-2.5 text-xs gap-1 bg-indigo-500 hover:bg-indigo-600"
                    >
                      {savingEdit ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}{" "}
                      Salvar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0"
                      disabled={!html}
                      title="Tela cheia"
                      onClick={() => iframeRef.current?.requestFullscreen()}
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0"
                      disabled={!publishedSlug}
                      title="Compartilhar"
                      onClick={async () => {
                        if (!publicUrl) return;
                        if (navigator.share)
                          await navigator.share({
                            title: detail.data?.project?.name ?? "Site Nexora",
                            url: publicUrl,
                          });
                        else await navigator.clipboard.writeText(publicUrl);
                        toast.success("Link pronto para compartilhar");
                      }}
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs"
                      onClick={() => setEditMode(false)}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0"
                      onClick={() => setEditMode(true)}
                      disabled={!html}
                      title="Editar texto no preview"
                    >
                      <MousePointerClick className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0"
                      onClick={() => setHealthOpen(true)}
                      disabled={!html}
                      title="Saúde do site"
                    >
                      <Activity className="h-3.5 w-3.5" />
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0"
                          disabled={!html}
                          title="Exportar"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={downloadHtml}>
                          <Code2 className="h-3.5 w-3.5 mr-2" />
                          HTML
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={exportReact}>
                          <Code2 className="h-3.5 w-3.5 mr-2" />
                          React / Next.js (.tsx)
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0"
                      disabled={!html}
                      title="Abrir em nova aba"
                      onClick={() => {
                        if (!html) return;
                        const w = window.open("about:blank");
                        if (w) {
                          w.document.open();
                          w.document.write(html);
                          w.document.close();
                        }
                      }}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => {
                        setSlugInput(
                          publishedSlug ??
                            slugifySiteName(
                              extractSiteNameFromHtml(detail.data?.current?.html) ||
                                detail.data?.project?.name,
                            ),
                        );
                        setPublishOpen(true);
                      }}
                      disabled={!html}
                      className="h-7 px-2.5 text-xs gap-1 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600"
                    >
                      <Globe className="h-3.5 w-3.5" /> {publishedSlug ? "Publicado" : "Publicar"}
                    </Button>
                  </>
                )}
              </div>
            </div>
            <div className="flex-1 overflow-auto p-2 sm:p-3 flex items-start justify-center min-h-0">
              {html ? (
                <iframe
                  key={previewKey}
                  ref={iframeRef}
                  title="preview"
                  srcDoc={previewHtml}
                  style={{ width: vps.w, maxWidth: "100%" }}
                  className={`h-full min-h-[400px] bg-white rounded-xl shadow-2xl border transition-all ${editMode ? "border-indigo-500/60 ring-2 ring-indigo-500/30" : "border-border/40"}`}
                  sandbox="allow-scripts"
                />
              ) : (
                <div className="h-full w-full grid place-items-center text-center text-muted-foreground p-6">
                  <div className="space-y-3 max-w-md">
                    <div className="h-14 w-14 mx-auto rounded-2xl bg-gradient-to-br from-indigo-500/20 to-blue-500/20 grid place-items-center">
                      <History className="h-7 w-7 text-indigo-400" />
                    </div>
                    <div className="text-base sm:text-lg font-semibold text-foreground">
                      Seu site aparecerá aqui
                    </div>
                    <p className="text-xs sm:text-sm">
                      Descreva sua ideia e a Nexora planejará arquitetura, experiência e
                      funcionalidades antes de construir.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        );

        return (
          <>
            <div className="flex-1 min-h-0">
              {/* Desktop: resizable chat + preview */}
              <div className="hidden lg:block h-full">
                <div ref={workspaceRef} className="flex h-full w-full min-w-0 overflow-hidden">
                  <div
                    className="h-full min-w-0"
                    style={{ flex: `0 0 ${chatWidth}%`, width: `${chatWidth}%` }}
                  >
                    {ChatPanel}
                  </div>
                  <div
                    role="separator"
                    aria-label="Redimensionar chat e preview"
                    aria-orientation="vertical"
                    onPointerDown={startResize}
                    className="group relative z-20 flex h-full w-2 shrink-0 cursor-col-resize touch-none items-center justify-center border-x border-border/40 bg-background"
                  >
                    <span className="h-10 w-1 rounded-full bg-border transition-colors group-hover:bg-primary" />
                  </div>
                  <div className="h-full min-w-0 flex-1">{PreviewPanel}</div>
                </div>
              </div>

              {/* Mobile: one pane per selected tab */}
              <div
                className="lg:hidden h-full overflow-hidden"
                onTouchStart={(e) => {
                  touchStartX.current = e.touches[0].clientX;
                }}
                onTouchEnd={(e) => {
                  if (touchStartX.current == null) return;
                  const dx = e.changedTouches[0].clientX - touchStartX.current;
                  touchStartX.current = null;
                  if (Math.abs(dx) < 50) return;
                  setMobilePane((pane) => (dx < 0 ? 2 : 1));
                }}
              >
                <div className="h-full">
                  {mobilePane === 1 && ChatPanel}
                  {mobilePane === 2 && PreviewPanel}
                </div>
              </div>
            </div>
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetContent
                side="left"
                className="flex w-[min(92vw,380px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[380px]"
              >
                <div className="border-b border-border/40 p-4 pr-12">
                  <SheetTitle className="flex items-center gap-2 text-base">
                    <Rocket className="h-4 w-4 text-primary" /> Nexora Studio
                  </SheetTitle>
                  <SheetDescription className="mt-1 text-xs">
                    Projetos, histórico e atalhos do workspace.
                  </SheetDescription>
                </div>
                <nav className="grid grid-cols-2 gap-1 border-b border-border/40 p-2">
                  {[
                    { label: "Área de trabalho", to: "/dashboard" as const, Icon: LayoutDashboard },
                    { label: "Configurações", to: "/configuracoes" as const, Icon: Settings },
                    { label: "Conta", to: "/perfil" as const, Icon: User },
                    { label: "Créditos", to: "/creditos" as const, Icon: CreditCard },
                  ].map(({ label, to, Icon }) => (
                    <Button
                      key={to}
                      asChild
                      variant="ghost"
                      size="sm"
                      className="justify-start gap-2 text-xs text-muted-foreground"
                    >
                      <Link to={to}>
                        <Icon className="h-3.5 w-3.5" />
                        {label}
                      </Link>
                    </Button>
                  ))}
                </nav>
                <div className="min-h-0 flex-1">{ProjectsPanel}</div>
              </SheetContent>
            </Sheet>
          </>
        );
      })()}

      {publishOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setPublishOpen(false)}
        >
          <Card className="w-full max-w-md p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-500 grid place-items-center">
                <Globe className="h-4 w-4 text-white" />
              </div>
              <div>
                <div className="font-semibold text-sm">Publicar site</div>
                <div className="text-xs text-muted-foreground">
                  Disponibilize seu site em uma URL Nexora
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">Nome da URL</label>
              <div className="flex items-center gap-1 bg-muted/40 border border-border/60 rounded-lg px-2 focus-within:border-emerald-500/60">
                <input
                  autoFocus
                  value={slugInput}
                  onChange={(e) =>
                    setSlugInput(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
                  }
                  placeholder="meusite"
                  className="flex-1 bg-transparent py-2 text-sm outline-none min-w-0"
                />
                <span className="text-xs text-muted-foreground shrink-0">/ URL pública</span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Apenas letras, números e hífens (3-40 caracteres).
              </p>
            </div>

            {publishedSlug && (
              <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                  <Check className="h-3.5 w-3.5" /> Site ao vivo
                </div>
                <div className="flex items-center gap-1">
                  <input
                    readOnly
                    value={publicUrl}
                    className="flex-1 bg-background/60 border border-border/40 rounded px-2 py-1 text-xs min-w-0"
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 w-7 p-0"
                    onClick={() => {
                      navigator.clipboard.writeText(publicUrl);
                      toast.success("Link copiado");
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0" asChild>
                    <a href={publicUrl} target="_blank" rel="noopener">
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </Button>
                </div>
                <p className="text-[10px] text-muted-foreground">
                  Slug público do site: {publishedSlug}. O link acima é o endereço real publicado na
                  internet.
                </p>
              </div>
            )}

            <div className="rounded-lg border border-border/40 p-3 text-xs">
              <div className="font-medium flex items-center gap-1.5">
                <Globe className="h-3 w-3" /> Domínio próprio
              </div>
              <p className="text-muted-foreground mt-1">
                Conecte seu domínio (exclusivo Pro) em{" "}
                <Link to="/dominios" className="text-indigo-300 underline">
                  Meus Domínios
                </Link>
                .
              </p>
            </div>

            <div className="flex gap-2 pt-1">
              {publishedSlug && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleUnpublish}
                  className="text-rose-400 hover:text-rose-300"
                >
                  Despublicar
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPublishOpen(false)}
                className="ml-auto"
              >
                Fechar
              </Button>
              <Button
                size="sm"
                onClick={handlePublish}
                disabled={publishing || !slugInput.trim()}
                className="bg-gradient-to-r from-emerald-500 to-teal-500"
              >
                {publishing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : publishedSlug ? (
                  "Atualizar"
                ) : (
                  "Publicar"
                )}
              </Button>
            </div>
          </Card>
        </div>
      )}
      {healthOpen && audit && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setHealthOpen(false)}
        >
          <Card className="w-full max-w-md p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3">
              <div
                className={`h-12 w-12 rounded-xl grid place-items-center ${audit.score >= 80 ? "bg-emerald-500/15 text-emerald-300" : audit.score >= 50 ? "bg-amber-500/15 text-amber-300" : "bg-rose-500/15 text-rose-300"}`}
              >
                <Activity className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <div className="font-semibold text-sm">Saúde deste site</div>
                <div className="text-2xl font-bold">
                  {audit.score}
                  <span className="text-sm text-muted-foreground">/100</span>
                </div>
              </div>
              <Button
                size="sm"
                variant="ghost"
                className="h-7 w-7 p-0"
                onClick={() => setHealthOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="space-y-1.5">
              {audit.checks.map((c, i) => (
                <div key={i} className="flex items-center gap-2 text-xs">
                  <div
                    className={`h-4 w-4 rounded-full grid place-items-center ${c.ok ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"}`}
                  >
                    {c.ok ? <Check className="h-2.5 w-2.5" /> : <X className="h-2.5 w-2.5" />}
                  </div>
                  <span className={c.ok ? "text-foreground" : "text-muted-foreground"}>
                    {c.label}
                  </span>
                </div>
              ))}
            </div>
            {audit.score < 100 && (
              <Button
                size="sm"
                onClick={() => {
                  setHealthOpen(false);
                  improveSite();
                }}
                className="w-full gap-1 bg-gradient-to-r from-indigo-500 to-blue-500"
              >
                <Wand2 className="h-3.5 w-3.5" /> Corrigir com IA
              </Button>
            )}
          </Card>
        </div>
      )}
      <BriefingWizard
        open={wizardOpen}
        prompt={wizardPrompt}
        loading={sending}
        onClose={() => setWizardOpen(false)}
        onFinish={async (briefing) => {
          setWizardOpen(false);
          await runSend(`${wizardPrompt}${briefing}`);
          setWizardPrompt("");
        }}
      />
    </div>
  );
}

function WelcomeHome({
  userName,
  onBuild,
  onChat,
  onExamples,
}: {
  userName: string;
  onBuild: () => void;
  onChat: () => void;
  onExamples: () => void;
}) {
  const first = userName || "criador";
  return (
    <div className="absolute inset-0 z-30 overflow-y-auto bg-[#0a0a14]">
      {/* Glow background */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-32 left-1/4 h-96 w-96 rounded-full bg-indigo-600/20 blur-[120px]" />
        <div className="absolute bottom-0 right-0 h-[28rem] w-[28rem] rounded-full bg-fuchsia-600/15 blur-[140px]" />
        <div
          className="absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 30%, #fff 1px, transparent 1px), radial-gradient(circle at 70% 70%, #a78bfa 1px, transparent 1px)",
            backgroundSize: "120px 120px, 200px 200px",
          }}
        />
      </div>

      <div className="relative mx-auto flex min-h-full max-w-5xl flex-col items-center justify-center px-6 py-16 text-center">
        <div className="mb-4 text-[11px] font-semibold uppercase tracking-[0.32em] text-fuchsia-400">
          Nexora Construtor
        </div>
        <h1 className="bg-gradient-to-b from-white to-white/70 bg-clip-text text-4xl font-bold leading-tight text-transparent sm:text-5xl md:text-6xl">
          Bem-vindo, {first}! <span className="inline-block">👋</span>
        </h1>
        <p className="mt-3 text-xl font-medium text-white/85 sm:text-2xl">
          Vamos construir algo incrível hoje?
        </p>
        <p className="mt-2 text-sm text-white/55">
          Escolha como deseja começar seu projeto.
        </p>

        <div className="mt-10 grid w-full max-w-3xl gap-5 sm:grid-cols-2">
          <button
            onClick={onBuild}
            className="group relative overflow-hidden rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-950/60 via-[#11122a] to-[#0c0d1f] p-7 text-left transition hover:border-indigo-400/60 hover:shadow-[0_0_60px_-15px_rgba(139,92,246,0.55)]"
          >
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 shadow-[0_10px_30px_-10px_rgba(139,92,246,0.7)]">
              <Rocket className="h-8 w-8 text-white" />
            </div>
            <div className="mt-5 text-center text-xl font-semibold text-white">Construir Agora</div>
            <p className="mt-2 text-center text-sm text-white/60">
              Crie seu site em poucos minutos usando IA.
            </p>
            <div className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-900/40 transition group-hover:from-violet-400 group-hover:to-indigo-500">
              Construir Site <span aria-hidden>→</span>
            </div>
          </button>

          <button
            onClick={onChat}
            className="group relative overflow-hidden rounded-2xl border border-sky-500/30 bg-gradient-to-br from-sky-950/60 via-[#0e1428] to-[#0a0f22] p-7 text-left transition hover:border-sky-400/60 hover:shadow-[0_0_60px_-15px_rgba(56,189,248,0.5)]"
          >
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 shadow-[0_10px_30px_-10px_rgba(59,130,246,0.7)]">
              <MessageSquare className="h-8 w-8 text-white" />
            </div>
            <div className="mt-5 text-center text-xl font-semibold text-white">
              Conversar Antes de Construir
            </div>
            <p className="mt-2 text-center text-sm text-white/60">
              Converse com a IA para definir seu projeto antes da geração do site.
            </p>
            <div className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-900/40 transition group-hover:from-sky-400 group-hover:to-blue-500">
              Conversar com a IA <span aria-hidden>→</span>
            </div>
          </button>
        </div>

        <div className="mt-8 flex w-full max-w-3xl items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 backdrop-blur">
          <div className="flex min-w-0 items-center gap-3 text-left">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-fuchsia-500/20 to-violet-500/20 text-fuchsia-300">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-white">
                Não sabe por onde começar?
              </div>
              <div className="truncate text-xs text-white/55">
                Veja exemplos de projetos que você pode criar com a Nexora.
              </div>
            </div>
          </div>
          <button
            onClick={onExamples}
            className="shrink-0 rounded-lg border border-violet-500/40 px-4 py-2 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/10"
          >
            Ver exemplos
          </button>
        </div>
      </div>
    </div>
  );
}

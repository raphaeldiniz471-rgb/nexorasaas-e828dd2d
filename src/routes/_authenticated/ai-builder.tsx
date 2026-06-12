import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Rocket, Plus, Trash2, Monitor, Tablet, Smartphone, Send, Loader2,
  Sparkles, Zap, Download, History, Bot, User, ExternalLink, Clock,
  MessageSquare, Eye, Globe, Check, Copy, MoreVertical, Pencil, Files, Archive, ArchiveRestore, Wand2, FolderOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from "@/components/ui/resizable";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  listProjects, createProject, deleteProject, getProject, chatBuilder, setActiveVersion,
  renameProject, duplicateProject, setProjectArchived,
  classifyIntent, COST, INTENT_LABEL,
} from "@/lib/ai-builder.functions";
import { publishProject, getProjectPublication, unpublishProject } from "@/lib/site-publish.functions";
import { getCreditsState } from "@/lib/credits.functions";


export const Route = createFileRoute("/_authenticated/ai-builder")({
  component: BuilderPage,
  head: () => ({ meta: [{ title: "Nexora AI Builder" }] }),
});

const SUGGESTIONS = [
  "Site para barbearia premium",
  "Landing page para curso online",
  "Site institucional para clínica",
  "Página de vendas SaaS B2B",
  "E-commerce moderno de moda",
  "Portfólio de designer",
];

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
  const ogTitle = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1]?.trim();
  const h1 = html.match(/<h1[^>]*>(.*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return title || ogTitle || h1 || "";
}

function formatCountdown(target?: string): string {
  if (!target) return "—";
  const diff = new Date(target).getTime() - Date.now();
  if (diff <= 0) return "renovando…";
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  return `${h}h ${m}m`;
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
  const creditsFn = useServerFn(getCreditsState);
  const publishFn = useServerFn(publishProject);
  const getPubFn = useServerFn(getProjectPublication);
  const unpubFn = useServerFn(unpublishProject);

  const [showArchived, setShowArchived] = useState(false);
  const projects = useQuery({ queryKey: ["aib-projects", showArchived], queryFn: () => listFn({ data: { includeArchived: showArchived } }) });
  const credits = useQuery({ queryKey: ["credits-state"], queryFn: () => creditsFn(), refetchInterval: 30000 });

  const [activeId, setActiveId] = useState<string | null>(null);
  const [device, setDevice] = useState<DeviceKey>("desktop");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [mobilePane, setMobilePane] = useState<0 | 1 | 2>(1); // 0 projetos · 1 chat · 2 preview
  const [publishOpen, setPublishOpen] = useState(false);
  const [slugInput, setSlugInput] = useState("");
  const [publishing, setPublishing] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const touchStartX = useRef<number | null>(null);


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
  const publicUrl = publishedSlug ? `https://${publishedSlug}.mynexora.org` : "";

  const handlePublish = async () => {
    if (!activeId) return;
    const slug = (slugInput || detail.data?.project?.name || "").toString();
    if (!slug.trim()) { toast.error("Informe um nome para o subdomínio."); return; }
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
    await unpubFn({ data: { projectId: activeId } });
    await qc.invalidateQueries({ queryKey: ["aib-publication", activeId] });
    toast.success("Site despublicado.");
  };

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [detail.data?.messages?.length, sending]);

  useEffect(() => { inputRef.current?.focus(); }, [activeId, sending]);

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


  const send = async (text: string) => {
    const t = text.trim();
    if (!t || sending) return;
    const hasVersion = !!detail.data?.current;
    const intent = classifyIntent(t, hasVersion);
    const cost = COST[intent];
    const ok = window.confirm(
      `Esta ação consumirá ${cost} Crédito${cost > 1 ? "s" : ""} Nexora.\n\n${INTENT_LABEL[intent]}\n\nConfirmar?`,
    );
    if (!ok) return;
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
      const res = await chatFn({ data: { projectId, message: t } });
      if ((res as { ok?: boolean }).ok === false && (res as { code?: string }).code === "NO_CREDITS") {
        toast.error("Você ficou sem Créditos Nexora.", {
          action: { label: "Comprar", onClick: () => (window.location.href = "/creditos") },
        });
      } else if (res.cost > 0) {
        toast.success(`Atualizado · -${res.cost} crédito${res.cost > 1 ? "s" : ""}`);
      } else {
        toast.message("Resposta gerada sem consumo de créditos.");
      }
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["aib-project", projectId] }),
        qc.invalidateQueries({ queryKey: ["credits-state"] }),
        qc.invalidateQueries({ queryKey: ["aib-projects"] }),
      ]);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSending(false);
    }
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

  return (
    <div className="-m-3 sm:-m-4 md:-m-6 h-[calc(100vh-3.5rem)] flex flex-col bg-background">
      {/* Header */}
      <div className="border-b border-border/40 bg-background/80 backdrop-blur shrink-0">
        <div className="h-12 px-3 sm:px-4 flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-violet-500 to-blue-500 grid place-items-center shrink-0">
            <Rocket className="h-4 w-4 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-semibold leading-none text-sm truncate">Nexora AI Builder</div>
            <div className="text-[10px] text-muted-foreground hidden sm:block mt-0.5">Crie sites premium conversando com a IA</div>
          </div>
          <Badge variant="outline" className="gap-1 border-violet-500/40 h-7 px-2 text-xs shrink-0">
            <Zap className="h-3 w-3 text-violet-400" /> {credits.data ? credits.data.total : "—"}
          </Badge>
          <Button asChild size="sm" className="h-7 px-2.5 text-xs bg-gradient-to-r from-violet-500 to-blue-500 shrink-0">
            <Link to="/creditos">💎</Link>
          </Button>
        </div>

        {/* Mobile tab switch */}
        <div className="lg:hidden px-3 pb-2 flex gap-1">
          <button onClick={() => setMobileTab("chat")}
            className={`flex-1 h-8 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 ${mobileTab === "chat" ? "bg-violet-500/15 text-violet-200 border border-violet-500/30" : "bg-muted/40 text-muted-foreground"}`}>
            <MessageSquare className="h-3.5 w-3.5" /> Chat
          </button>
          <button onClick={() => setMobileTab("preview")}
            className={`flex-1 h-8 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 ${mobileTab === "preview" ? "bg-violet-500/15 text-violet-200 border border-violet-500/30" : "bg-muted/40 text-muted-foreground"}`}>
            <Eye className="h-3.5 w-3.5" /> Preview
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[320px_1fr] min-h-0">
        {/* Left: projects + chat */}
        <div className={`${mobileTab === "chat" ? "flex" : "hidden"} lg:flex border-r border-border/40 flex-col min-h-0`}>
          {/* Projects list */}
          <div className="p-3 border-b border-border/40 space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Seus projetos</div>
              <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={handleCreate}><Plus className="h-3.5 w-3.5" /></Button>
            </div>
            <div className="max-h-28 overflow-y-auto space-y-1">
              {projects.data?.map((p) => (
                <div key={p.id} className={`group flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm cursor-pointer ${activeId === p.id ? "bg-violet-500/10 text-violet-200" : "hover:bg-muted/40"}`}>
                  <button className="flex-1 text-left truncate" onClick={() => setActiveId(p.id)}>{p.name}</button>
                  <button className="opacity-60 hover:opacity-100 text-muted-foreground hover:text-rose-400" onClick={() => handleDelete(p.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {!projects.data?.length && (
                <div className="text-xs text-muted-foreground px-2 py-1">Nenhum projeto ainda.</div>
              )}
            </div>
          </div>

          {/* Chat */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0">
            {messages.length === 0 && (
              <div className="space-y-3">
                <Card className="p-3 bg-gradient-to-br from-violet-500/10 to-transparent border-violet-500/30">
                  <div className="flex items-center gap-2 text-sm font-semibold text-violet-200">
                    <Sparkles className="h-4 w-4" /> Comece descrevendo seu site
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">A IA Nexora atua como agência: design, copy, UX e conversão.</p>
                </Card>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} onClick={() => send(s)}
                      className="text-xs px-3 py-1.5 rounded-full border border-border/60 hover:border-violet-500/60 hover:bg-violet-500/5">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m) => {
              const isUser = m.role === "user";
              return (
                <div key={m.id} className={`flex gap-2 ${isUser ? "justify-end" : "justify-start"}`}>
                  {!isUser && (
                    <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-violet-500 to-blue-500 grid place-items-center shrink-0">
                      <Bot className="h-3.5 w-3.5 text-white" />
                    </div>
                  )}
                  <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap leading-relaxed ${
                    isUser ? "bg-primary text-primary-foreground" : "bg-muted/60 text-foreground"
                  }`}>{m.content}</div>
                  {isUser && (
                    <div className="h-7 w-7 rounded-lg bg-muted grid place-items-center shrink-0">
                      <User className="h-3.5 w-3.5" />
                    </div>
                  )}
                </div>
              );
            })}
            {sending && (
              <div className="flex gap-2">
                <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-violet-500 to-blue-500 grid place-items-center">
                  <Bot className="h-3.5 w-3.5 text-white" />
                </div>
                <div className="rounded-2xl px-3.5 py-2 text-sm bg-muted/60 inline-flex items-center gap-2">
                  <Loader2 className="h-3 w-3 animate-spin" /> Gerando site…
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); send(input); }}
            className="border-t border-border/40 p-3 flex gap-2 items-end bg-background/50"
          >
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
              placeholder="Descreva ou edite seu site…"
              rows={1}
              className="flex-1 resize-none bg-muted/40 border border-border/60 rounded-xl px-3 py-2 text-sm outline-none focus:border-violet-500/60 max-h-40"
            />
            <Button type="submit" size="icon" disabled={sending || !input.trim()} className="rounded-xl h-9 w-9 shrink-0">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </form>
          <div className="px-3 pb-2 text-[10px] text-muted-foreground inline-flex items-center gap-1">
            <Clock className="h-3 w-3" /> Renova em {formatCountdown(credits.data?.nextResetAt)}
          </div>
        </div>

        {/* Right: preview */}
        <div className={`${mobileTab === "preview" ? "flex" : "hidden"} lg:flex flex-col min-h-0 bg-gradient-to-br from-muted/30 to-background`}>
          <div className="h-11 border-b border-border/40 px-2 flex items-center gap-2 shrink-0">
            <div className="flex gap-0.5 bg-muted/40 rounded-lg p-0.5">
              {(Object.keys(VIEWPORTS) as DeviceKey[]).map((k) => {
                const Icon = VIEWPORTS[k].icon;
                return (
                  <button key={k} onClick={() => setDevice(k)}
                    className={`h-7 w-8 rounded grid place-items-center ${device === k ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                    title={VIEWPORTS[k].label}>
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
                  <option key={v.id} value={v.id}>v{v.version_number} · {new Date(v.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</option>
                ))}
              </select>
            ) : null}

            <div className="ml-auto flex gap-1 items-center">
              <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={downloadHtml} disabled={!html}>
                <Download className="h-3.5 w-3.5" />
              </Button>
              <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => {
                if (!html) return;
                const w = window.open("about:blank");
                if (w) { w.document.open(); w.document.write(html); w.document.close(); }
              }} disabled={!html}>
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setSlugInput(publishedSlug ?? slugifySiteName(extractSiteNameFromHtml(detail.data?.current?.html) || detail.data?.project?.name));
                  setPublishOpen(true);
                }}
                disabled={!html}
                className="h-7 px-2.5 text-xs gap-1 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600"
              >
                <Globe className="h-3.5 w-3.5" />
                {publishedSlug ? "Publicado" : "Publicar"}
              </Button>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-2 sm:p-3 flex items-start justify-center min-h-0">
            {html ? (
              <iframe
                title="preview"
                srcDoc={html}
                style={{ width: vps.w, maxWidth: "100%" }}
                className="h-full min-h-[400px] bg-white rounded-xl shadow-2xl border border-border/40 transition-all"
                sandbox="allow-scripts allow-same-origin"
              />
            ) : (
              <div className="h-full w-full grid place-items-center text-center text-muted-foreground p-6">
                <div className="space-y-3 max-w-md">
                  <div className="h-14 w-14 mx-auto rounded-2xl bg-gradient-to-br from-violet-500/20 to-blue-500/20 grid place-items-center">
                    <History className="h-7 w-7 text-violet-400" />
                  </div>
                  <div className="text-base sm:text-lg font-semibold text-foreground">Seu site aparecerá aqui</div>
                  <p className="text-xs sm:text-sm">Descreva no chat e a IA Nexora vai gerar um site premium em segundos.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {publishOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setPublishOpen(false)}>
          <Card className="w-full max-w-md p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-500 grid place-items-center">
                <Globe className="h-4 w-4 text-white" />
              </div>
              <div>
                <div className="font-semibold text-sm">Publicar site</div>
                <div className="text-xs text-muted-foreground">Disponibilize seu site num subdomínio Nexora</div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">Subdomínio</label>
              <div className="flex items-center gap-1 bg-muted/40 border border-border/60 rounded-lg px-2 focus-within:border-emerald-500/60">
                <input
                  autoFocus
                  value={slugInput}
                  onChange={(e) => setSlugInput(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                  placeholder="meusite"
                  className="flex-1 bg-transparent py-2 text-sm outline-none min-w-0"
                />
                <span className="text-xs text-muted-foreground shrink-0">/ URL pública</span>
              </div>
              <p className="text-[11px] text-muted-foreground">Apenas letras, números e hífens (3-40 caracteres).</p>
            </div>

            {publishedSlug && (
              <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                  <Check className="h-3.5 w-3.5" /> Site ao vivo
                </div>
                <div className="flex items-center gap-1">
                  <input readOnly value={publicUrl} className="flex-1 bg-background/60 border border-border/40 rounded px-2 py-1 text-xs min-w-0" />
                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => { navigator.clipboard.writeText(publicUrl); toast.success("Link copiado"); }}>
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0" asChild>
                    <a href={publicUrl} target="_blank" rel="noopener"><ExternalLink className="h-3.5 w-3.5" /></a>
                  </Button>
                </div>
                <p className="text-[10px] text-muted-foreground">Slug público do site: {publishedSlug}. O link acima é o endereço real publicado na internet.</p>
              </div>
            )}

            <div className="rounded-lg border border-border/40 p-3 text-xs">
              <div className="font-medium flex items-center gap-1.5"><Globe className="h-3 w-3" /> Domínio próprio</div>
              <p className="text-muted-foreground mt-1">Conecte seu domínio (exclusivo Pro) em <Link to="/dominios" className="text-violet-300 underline">Meus Domínios</Link>.</p>
            </div>

            <div className="flex gap-2 pt-1">
              {publishedSlug && (
                <Button variant="outline" size="sm" onClick={handleUnpublish} className="text-rose-400 hover:text-rose-300">Despublicar</Button>
              )}
              <Button variant="ghost" size="sm" onClick={() => setPublishOpen(false)} className="ml-auto">Fechar</Button>
              <Button size="sm" onClick={handlePublish} disabled={publishing || !slugInput.trim()} className="bg-gradient-to-r from-emerald-500 to-teal-500">
                {publishing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : publishedSlug ? "Atualizar" : "Publicar"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

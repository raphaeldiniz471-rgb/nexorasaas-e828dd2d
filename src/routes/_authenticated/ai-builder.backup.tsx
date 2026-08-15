import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useRef, useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  LayoutTemplate,
  Paperclip,
  Eye,
  Send,
  Loader2,
  Menu,
  Globe,
  Plus,
  Rocket,
  Settings,
  User,
  CreditCard,
  LayoutDashboard,
  Blocks,
  ArrowLeft,
  Sparkles,
  ShoppingCart,
  Bot,
} from "lucide-react";


export const Route = createFileRoute("/_authenticated/ai-builder/backup")({
  component: BuilderPage,
});


import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";

import {
  listProjects,
  createProject,
  deleteProject,
  renameProject,
  duplicateProject,
  setProjectArchived,
  getProject,
  chatBuilder,
  setActiveVersion,
  publishProject,
  getProjectPublication,
  unpublishProject,
  setProjectCover,
  uploadSiteMedia,
  saveVisualEdit,
  setProjectCategory,
  generateAndPersistSystem,
  saveWizardMasterDocument,
  proposeEdit,
  confirmEdit,
  discardEdit,
  orchestrateEdit,
} from "@/lib/ai-builder.functions";

import { SystemRenderEngine } from "@/components/ai-builder/system-render-engine";
import { SiteWorkspace } from "@/components/ai-builder/site-workspace";
import { CategoryGate } from "@/components/ai-builder/category-gate";
import { BuildCinematic } from "@/components/ai-builder/build-cinematic";
import { BriefingWizard } from "@/components/ai-builder/briefing-wizard";
import { MobileSwipePanes } from "@/components/ai-builder/MobileSwipePanes";
import { pipelineRouter, inferPipelineCategory } from "@/lib/pipeline-router";
import {
  detectExplicitApplicationIntent,
  classifyProjectIntent,
  requiresDiscoveryInterview,
} from "@/lib/project-intent-classifier";

import { AppSidebar } from "@/components/app-sidebar";
import { SidebarProvider } from "@/components/ui/sidebar";

// Mocks de UI preservados
const BuilderSidebar = <AppSidebar />;



type DeviceKey = "desktop" | "tablet" | "mobile";
const VIEWPORTS = {
  desktop: { w: "100%", h: "100%" },
  tablet: { w: "768px", h: "1024px" },
  mobile: { w: "375px", h: "667px" },
};

function tracePreview(event: string, data: any) {
  console.log(`[preview-trace] ${event}`, data);
}

function buildSiteMasterAnswers(prompt: string) {
  return { prompt };
}

export function BuilderPage() {
  const qc = useQueryClient();
  const listFn = useServerFn(listProjects);
  const createFn = useServerFn(createProject);
  const setCategoryFn = useServerFn(setProjectCategory);
  const genSystemFn = useServerFn(generateAndPersistSystem);
  const chatFn = useServerFn(chatBuilder);
  const saveMasterFn = useServerFn(saveWizardMasterDocument);
  const orchestrateEditFn = useServerFn(orchestrateEdit);
  const setVerFn = useServerFn(setActiveVersion);

  const [activeId, setActiveId] = useState<string | null>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("aib-active-id");
    }
    return null;
  });

  useEffect(() => {
    if (activeId) {
      localStorage.setItem("aib-active-id", activeId);
    } else {
      localStorage.removeItem("aib-active-id");
    }
  }, [activeId]);

  const [device, setDevice] = useState<DeviceKey>("desktop");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<{ role: "user" | "assistant"; text: string }[]>([]);

  const [sending, setSending] = useState(false);
  const [buildOpen, setBuildOpen] = useState(false);
  const [buildStep, setBuildStep] = useState(0);
  const [buildError, setBuildError] = useState<string | null>(null);
  const hasContentRef = useRef(false);
  const [mobilePane, _setMobilePane] = useState<1 | 2>(1);
  const mobilePaneRef = useRef<1 | 2>(1);
  const allowPreviewReasonRef = useRef<null | "user_click_visualize" | "user_click_publish_preview">(null);
  
  const [lastTargetId, setLastTargetId] = useState<string | null>(null);
  const [clarification, setClarification] = useState<any>(null);
  const [previewKey, setPreviewKey] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [slugInput, setSlugInput] = useState("");
  const [internalView, setInternalView] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<any[]>([]);

  // States para modais que o código original referenciava
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardPrompt, setWizardPrompt] = useState("");
  const [categoryGate, setCategoryGate] = useState({ open: false, prompt: "", projectId: "" });

  const projects = useQuery({
    queryKey: ["aib-projects"],
    queryFn: () => listFn({ data: { includeArchived: false } }),
  });

  const detail = useQuery({
    queryKey: ["aib-project", activeId],
    queryFn: async () => {
      if (!activeId) return null;
      try {
        const fn = useServerFn(getProject);
        const res = await fn({ data: { id: activeId } });
        return res;
      } catch (e: any) {
        console.error("[ai-builder] Error loading project detail:", e);
        toast.error("Erro ao carregar detalhes do projeto. Tente recarregar.");
        throw e;
      }
    },
    enabled: !!activeId,
    retry: 2,
    staleTime: 5000,
  });

  const greeting = useQuery({
    queryKey: ["aib-greeting"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return { name: "" };
      const { data } = await supabase.from("profiles").select("full_name").eq("id", u.user.id).maybeSingle();
      return { name: data?.full_name?.split(" ")[0] ?? u.user.email?.split("@")[0] ?? "" };
    },
  });

  const setMobilePane: React.Dispatch<React.SetStateAction<1 | 2>> = (value) => {
    const next = typeof value === "function" ? (value as (p: 1 | 2) => 1 | 2)(mobilePaneRef.current) : value;
    if (next === 2 && allowPreviewReasonRef.current == null) return;
    mobilePaneRef.current = next;
    _setMobilePane(next);
  };

  const openPreview = (reason: "user_click_visualize" | "user_click_publish_preview") => {
    allowPreviewReasonRef.current = reason;
    setMobilePane(2);
  };

  const runSend = async (t: string, overrideCategory?: string, autoMaster = false) => {
    let projectId = activeId;
    const savedProjectCategory = (detail.data?.project as any)?.category ?? null;
    let projectCategory = overrideCategory ?? inferPipelineCategory(t) ?? savedProjectCategory;

    if (!projectId) {
      const row = await createFn({ data: { name: "Novo projeto", category: projectCategory ?? undefined } });
      projectId = row.id;
      setActiveId(projectId);
      await qc.invalidateQueries({ queryKey: ["aib-projects"] });
    } else if (projectCategory && projectCategory !== savedProjectCategory) {
      await setCategoryFn({ data: { id: projectId, category: projectCategory } });
    }

    if (!projectCategory) {
      setCategoryGate({ open: true, prompt: t, projectId });
      return;
    }

    if (autoMaster && projectId) {
      await saveMasterFn({
        data: { projectId, answers: buildSiteMasterAnswers(t) as any, sourcePrompt: t },
      });
    }

    setInput("");
    setSending(true);
    const cinematic = !hasContentRef.current;
    if (cinematic) { setBuildError(null); setBuildStep(1); setBuildOpen(true); }

    try {
      await pipelineRouter({
        prompt: t,
        projectId: projectId!,
        category: projectCategory!,
        runSystem: ({ projectId: pid, prompt, category }) => genSystemFn({ data: { projectId: pid, prompt, category: category as any } }),
        runWeb: async ({ projectId: pid, prompt }) => chatFn({ data: { projectId: pid, message: prompt } }),
      });
      toast.success("Modificação feita no seu projeto");
      setMessages((p) => [...p, { role: "assistant", text: "Projeto evoluído como uma nova versão, preservando a base anterior." }]);

      await Promise.all([
        qc.invalidateQueries({ queryKey: ["aib-project", projectId] }),
        qc.invalidateQueries({ queryKey: ["aib-projects"] }),
      ]);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSending(false);
    }
  };

  const send = async (text: string) => {
    const t = text.trim();
    if (!t || sending) return;
    setMessages((p) => [...p, { role: "user", text: t }]);


    const versionsCount = detail.data?.versions?.length ?? 0;
    const projectAlreadyHasSystem = !!(detail.data as any)?.systemSpec;
    const isFirstGeneration = !activeId || (!projectAlreadyHasSystem && versionsCount === 0);

    if (isFirstGeneration) {
      if (detectExplicitApplicationIntent(t)) {
        await runSend(t, "application", true);
        return;
      }
      const intent = classifyProjectIntent(t, (detail.data as any)?.systemSpec);
      if (!requiresDiscoveryInterview(t, (detail.data as any)?.systemSpec)) {
        await runSend(t, intent || "website", true);
        return;
      }
      setWizardPrompt(t);
      setWizardOpen(true);
      return;
    }

    if (activeId) {
      setSending(true);
      try {
        const orch = await orchestrateEditFn({ 
          data: { 
            projectId: activeId, 
            prompt: t,
            context: { lastTargetId }
          } 
        });
        
        const data = orch as any;
        if (data?.lastTargetId) setLastTargetId(data.lastTargetId);

        if (data?.status === "clarification_needed" && data.clarification) {
          setClarification(data.clarification);
          setSending(false);
          return;
        }

        setClarification(null);

        if (data && (data.status === "applied" || data.status === "partial") && data.applied > 0) {
          toast.success(data.summary || "Alteração aplicada.");
          setMessages((p) => [...p, { role: "assistant", text: data.summary || "Projeto evoluído como uma nova versão, preservando a base anterior." }]);

          if (data.results && Array.isArray(data.results)) {
            for (const res of data.results) {
              if (res.ok && res.entity === "page_components" && res.entityId) {
                const channel = supabase.channel(`project-updates-${activeId}`);
                channel.send({
                  type: 'broadcast',
                  event: 'local_sync',
                  payload: { entityId: res.entityId, version: data.spec_version }
                });
              }
            }
          }
          setPreviewKey((v) => v + 1);
          await Promise.all([
            qc.invalidateQueries({ queryKey: ["aib-project", activeId] }),
            qc.invalidateQueries({ queryKey: ["builder-pages", activeId] }),
            qc.invalidateQueries({ queryKey: ["page-components", activeId] }),
          ]);
          setInput("");
        } else {
          toast.error(`Não consegui aplicar: ${data?.summary || "sem alterações executáveis"}.`);
        }
      } catch (e: any) {
        toast.error(e.message);
      } finally {
        setSending(false);
      }
      return;
    }
    await runSend(t);
  };

  const hasSystemSpec = !!(detail.data as any)?.systemSpec;
  const html = detail.data?.current?.html ?? (detail.data as any)?.project?.html ?? "";
  const hasContent = !!html || hasSystemSpec;
  hasContentRef.current = hasContent;

  const isLoading = detail.isLoading && !!activeId;

  const ChatPanel = (
    <div className="flex flex-col h-full bg-[#050514] relative overflow-hidden">
      {/* Background Decorative Glows */}
      <div className="absolute top-0 left-1/4 w-64 h-64 bg-violet-600/10 blur-[100px] pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-blue-600/5 blur-[120px] pointer-events-none" />

      <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6 scrollbar-none relative z-10 max-w-2xl mx-auto w-full">
        {/* Compact Greeting Card */}
        {messages.length === 0 && (
          <div className="flex items-center gap-4 rounded-3xl border border-white/5 bg-white/[0.02] p-6 mb-12 backdrop-blur-md">
            <div className="h-14 w-14 shrink-0 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-700 grid place-items-center shadow-lg shadow-violet-900/20">
              <Sparkles className="h-7 w-7 text-white" />
            </div>
            <div className="min-w-0">
              <div className="text-2xl font-bold text-white tracking-tight leading-none mb-2">
                Olá{greeting.data?.name ? `, ${greeting.data.name}` : ""}! 👋
              </div>
              <p className="text-sm text-white/40 font-medium">
                Construtor Inteligente da Nexora — descreva seu projeto ou peça alterações.
              </p>
            </div>
          </div>
        )}

        {/* Messaging Area - Clean Start Enforced */}
        <div className="space-y-6 pb-20">
          {messages.map((m, i) =>
            m.role === "user" ? (
              <div key={i} className="flex items-start justify-end gap-3 group animate-in fade-in slide-in-from-right-4 duration-500">
                <div className="max-w-[85%] rounded-[24px] rounded-tr-sm bg-violet-600 px-6 py-4 text-[16px] leading-relaxed text-white shadow-2xl shadow-violet-900/20 font-medium">
                  {m.text}
                </div>
                <div className="mt-1 h-10 w-10 shrink-0 rounded-full bg-white/5 border border-white/10 grid place-items-center">
                  <User className="h-5 w-5 text-white/30" />
                </div>
              </div>
            ) : (
              <div key={i} className="flex items-start gap-3 animate-in fade-in slide-in-from-left-4 duration-500">
                <div className="h-10 w-10 shrink-0 rounded-full bg-violet-600/20 border border-violet-500/30 grid place-items-center shadow-inner">
                  <Bot className="h-5 w-5 text-violet-400" />
                </div>
                <div className="max-w-[85%] rounded-[24px] rounded-tl-sm border border-white/5 bg-white/[0.04] px-6 py-4 text-[16px] leading-relaxed text-white/90 shadow-xl backdrop-blur-sm">
                  {m.text}
                </div>
              </div>
            )
          )}
        </div>

        {/* Repositioned Preview Button - Balanced for the container */}
        <div className="fixed left-8 bottom-32 z-30 pointer-events-none hidden lg:block">
          <Button 
            onClick={() => openPreview("user_click_publish_preview")}
            className="pointer-events-auto h-14 px-8 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-bold shadow-2xl shadow-blue-600/40 flex items-center gap-3 transition-all active:scale-95 border border-blue-400/20 text-lg"
          >
            <Eye className="h-6 w-6" /> Ver preview
          </Button>
        </div>
      </div>

      {/* Composer Section - Anchored Bottom */}
      <div className="p-4 md:p-8 space-y-4 relative z-20 bg-gradient-to-t from-[#050514] via-[#050514]/95 to-transparent mt-auto">
        <div className="max-w-2xl mx-auto w-full">
          <form 
            onSubmit={(e) => { e.preventDefault(); send(input); }} 
            className="relative rounded-[32px] border border-white/10 bg-white/[0.03] backdrop-blur-3xl p-5 shadow-2xl transition-all duration-300 focus-within:border-violet-500/40 focus-within:ring-1 focus-within:ring-violet-500/20 group"
          >
            {clarification ? (
              <div className="p-5 rounded-2xl bg-violet-600/10 border border-violet-500/20 mb-4 animate-in fade-in zoom-in-95 duration-400">
                <div className="text-xs font-bold text-violet-300 mb-3 uppercase tracking-wider">{clarification.question}</div>
                <div className="flex flex-wrap gap-2.5">
                  {clarification.options.map((opt: any) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={async () => {
                        if (!activeId || sending) return;
                        const choice = opt.value ?? opt.label;
                        setSending(true);
                        setClarification(null);
                        try {
                          const res = await orchestrateEditFn({
                            data: { projectId: activeId, prompt: `Escolhi: ${opt.label}`, context: { choice, lastTargetId } },
                          });
                          if ((res as any).lastTargetId) setLastTargetId((res as any).lastTargetId);
                          toast.success("Escolha aplicada");
                        } catch (e: any) {
                          toast.error(e.message);
                        } finally {
                          setSending(false);
                        }
                      }}
                      className="rounded-full border border-violet-500/30 bg-violet-600/20 px-4 py-2 text-xs font-semibold text-white transition-all hover:bg-violet-600/40 active:scale-95"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Descreva seu projeto, negócio ou ideia..."
                className="w-full min-h-[80px] max-h-[180px] resize-none bg-transparent px-3 py-1 text-[17px] text-white placeholder:text-white/20 outline-none scrollbar-none transition-all"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
              />
            )}
            
            <div className="flex items-center justify-between gap-2 pt-4 border-t border-white/5 mt-3">
              <div className="flex items-center gap-3">
                <Button type="button" variant="ghost" size="icon" className="h-11 w-11 text-white/30 hover:text-violet-400 hover:bg-violet-500/10 rounded-2xl transition-colors">
                  <Paperclip className="h-6 w-6" />
                </Button>
                <Button
                  type="button"
                  onClick={() => openPreview("user_click_visualize")}
                  variant="ghost"
                  className="h-11 gap-3 px-5 text-base font-bold text-white/50 hover:text-white hover:bg-white/5 rounded-2xl transition-all border border-transparent hover:border-white/10"
                >
                  <Eye className="h-5 w-5" /> Visualizar
                </Button>
                <div className="h-11 w-11 grid place-items-center text-violet-500/50">
                  <Sparkles className="h-6 w-6" />
                </div>
              </div>
              
              <Button 
                disabled={sending || !input.trim()} 
                size="icon" 
                className="h-14 w-14 rounded-[22px] bg-violet-600 hover:bg-violet-500 text-white shadow-xl shadow-violet-600/40 transition-all active:scale-90 disabled:opacity-20 disabled:grayscale"
              >
                {sending ? <Loader2 className="h-7 w-7 animate-spin" /> : <Send className="h-7 w-7" />}
              </Button>
            </div>
          </form>

          {/* Bottom Status / Mobile Actions */}
          <div className="flex flex-col items-center gap-5 pt-4">
            <div className="lg:hidden w-full">
              <Button 
                onClick={() => openPreview("user_click_publish_preview")}
                className="w-full h-14 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-bold shadow-xl shadow-blue-600/30 flex items-center justify-center gap-3 text-lg"
              >
                <Eye className="h-6 w-6" /> Ver preview
              </Button>
            </div>
            
            <div className="flex items-center gap-3 py-2 px-6 rounded-full bg-white/[0.02] border border-white/5 backdrop-blur-sm">
              <div className="h-5 w-5 rounded-full bg-violet-500/20 border border-violet-500/30 grid place-items-center">
                <div className="h-2 w-2 rounded-full bg-violet-400 animate-pulse" />
              </div>
              <p className="text-[12px] font-bold text-white/30 uppercase tracking-[0.2em]">
                O arquiteto Nexora mantém o contexto e evolui o que já funciona.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );



  const PreviewPanel = (
    <aside className="h-full bg-[#070817] flex flex-col">
      <div className="flex-1 p-4 overflow-hidden flex flex-col">
        <div className="flex items-center gap-2 text-sm font-bold text-white mb-4">
          <LayoutTemplate className="h-4 w-4 text-violet-300" /> Visão do Projeto
        </div>
        <div className="flex-1 bg-white rounded-lg overflow-hidden border border-white/10 relative">
          <div 
            className="mx-auto h-full transition-all duration-300 shadow-2xl"
            style={{ 
              width: VIEWPORTS[device].w, 
              height: VIEWPORTS[device].h,
              maxWidth: "100%" 
            }}
          >
            {hasSystemSpec && activeId ? (
              <SystemRenderEngine key={previewKey} projectId={activeId} />
            ) : (
               <div className="h-full flex items-center justify-center text-black/50 text-sm bg-slate-50">
                  Aguardando geração...
               </div>
            )}
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <SidebarProvider defaultOpen={false}>
      <div className="flex h-screen bg-[#050514] overflow-hidden w-full">
        <div className="hidden lg:block border-r border-white/10 shrink-0">
          {BuilderSidebar}
        </div>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-20 border-b border-white/10 flex items-center justify-between px-6 bg-[#050514]/80 backdrop-blur-xl z-30">
          <div className="flex items-center gap-6">
            <Button 
              variant="ghost" 
              size="icon" 
              className="text-white/40 hover:text-white hover:bg-white/5 rounded-xl h-10 w-10 border border-white/5"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-700 grid place-items-center shadow-lg shadow-violet-900/20">
                <Sparkles className="h-5 w-5 text-white" />
              </div>
              <div>
                <div className="text-white font-bold tracking-tight text-sm">Nexora AI Builder</div>
                {activeId && (
                  <div className="text-[10px] text-white/30 font-mono uppercase tracking-widest mt-0.5">
                    ID: {activeId.slice(0, 8)}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center bg-white/[0.03] border border-white/10 rounded-xl p-1 shadow-inner">
              {(["desktop", "tablet", "mobile"] as DeviceKey[]).map((k) => (
                <Button
                  key={k}
                  variant="ghost"
                  size="sm"
                  className={`h-8 px-3 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-all ${
                    device === k 
                      ? "bg-violet-600 text-white shadow-lg shadow-violet-900/40" 
                      : "text-white/30 hover:text-white/60"
                  }`}
                  onClick={() => setDevice(k)}
                >
                  {k}
                </Button>
              ))}
            </div>

            <div className="h-8 w-px bg-white/10 mx-2 hidden sm:block" />

            <div className="flex items-center gap-2">
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => setActiveId(null)}
                className="text-white/60 hover:text-white font-bold text-xs"
              >
                <Plus className="h-4 w-4 mr-2" /> Novo
              </Button>
              
              <Button className="h-10 px-6 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold shadow-xl shadow-violet-600/30 border border-violet-400/20 transition-all active:scale-95">
                <Rocket className="h-4 w-4 mr-2" /> Publish
              </Button>
              
              <Button variant="ghost" size="icon" className="text-white/40 hover:text-white">
                <Settings className="h-5 w-5" />
              </Button>
            </div>
          </div>
        </header>
        <main className="flex-1 flex overflow-hidden relative">
          {isLoading ? (
            <div className="flex-1 flex flex-col items-center justify-center bg-[#050514] gap-4">
              <Loader2 className="h-8 w-8 animate-spin text-violet-500" />
              <p className="text-white/40 text-sm animate-pulse">Sincronizando workspace...</p>
            </div>
          ) : hasContent ? (
            <div className="flex-1">
              <SiteWorkspace projectId={activeId!} />
            </div>
          ) : (
            <div className="flex-1 flex overflow-hidden">
              <MobileSwipePanes
                pane={mobilePane}
                onChange={setMobilePane}
                chat={ChatPanel}
                preview={PreviewPanel}
              />
              <div className="hidden lg:block flex-1">{ChatPanel}</div>
              <div className="hidden xl:block w-[400px] border-l border-white/10">
                {PreviewPanel}
              </div>
            </div>
          )}
        </main>
      </div>

      <BuildCinematic
        open={buildOpen}
        step={buildStep}
        error={buildError}
        onExit={() => setBuildOpen(false)}
      />

      {wizardOpen && (
        <BriefingWizard
          open={wizardOpen}
          prompt={wizardPrompt}
          loading={sending}
          onClose={() => setWizardOpen(false)}
          onFinish={async (briefing) => {
            setWizardOpen(false);
            if (activeId) {
              await saveMasterFn({
                data: { projectId: activeId, answers: { briefing } as any, sourcePrompt: briefing },
              });
              await runSend(briefing);
            }
          }}
        />
      )}


      {categoryGate.open && (
        <Sheet open={categoryGate.open} onOpenChange={(o) => setCategoryGate((p) => ({ ...p, open: o }))}>
          <SheetContent side="bottom" className="h-[80vh] bg-[#050514] border-white/10">
            <SheetTitle className="text-white">Defina a Categoria</SheetTitle>
            <SheetDescription className="text-white/60">A Nexora precisa saber o que você está construindo.</SheetDescription>
            <div className="mt-4 h-full overflow-y-auto">
              <CategoryGate
                projectId={categoryGate.projectId}
                onDone={() => {
                  setCategoryGate((p) => ({ ...p, open: false }));
                  runSend(categoryGate.prompt);
                }}
              />
            </div>
          </SheetContent>
        </Sheet>
      )}
      </div>
    </SidebarProvider>
  );
}

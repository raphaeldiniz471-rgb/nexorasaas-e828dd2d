import { ProjectThumbnail } from "@/components/ai-builder/project-thumbnail";
import { PreviewAddressBar } from "@/components/ai-builder/preview-address-bar";
import { getProjectThumbnail } from "@/lib/project-thumbnail.functions";
import { CreationChecklist } from "@/components/creation-checklist";
import { ProjectConsoleView } from "@/components/project-console/console-view";
import { formatUserAssetsBlock, USER_ASSETS_MARKER, extractUserAssetUrls } from "@/lib/user-assets";
import { ProjectCodeView } from "@/components/ai-builder/project-code-view";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CreditConfirmDialog, type CreditEstimate } from "@/components/billing/credit-confirm-dialog";
import { estimateBuilderMessage } from "@/lib/credit-engine/credit-engine.functions";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Library,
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
  Puzzle,

  ArrowLeft,
  CheckCircle2,
  Users,
  Plug,
  PencilLine,
  MoreHorizontal,
  Cloud,
  BarChart3,
  FileText,
  Upload,
  ChevronRight as SwipeChevron,
  Stethoscope, UtensilsCrossed, ShoppingBag, Boxes,
} from "lucide-react";
import { MobileSwipePanes } from "@/components/ai-builder/MobileSwipePanes";
import { hintSeen, markHintSeen } from "@/components/ai-builder/swipe-gesture";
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
  createProject,
  deleteProject,
  getProject,
  chatBuilder,
  setActiveVersion,
  renameProject,
  duplicateProject,
  setProjectArchived,
  saveVisualEdit,
  setProjectCategory,
  runUniversalBenchmark,
} from "@/lib/ai-builder.functions";

import { generateAndPersistSystem } from "@/lib/system-spec.functions";
import { saveWizardMasterDocument } from "@/lib/master-document.functions";
import { proposeEdit, confirmEdit, discardEdit } from "@/lib/editor.functions";
import { orchestrateEdit } from "@/lib/edit-orchestrator-brain.functions";
import { editLane } from "@/lib/nexora-engine-v2/editor/route";
import { editSiteByChat } from "@/lib/site-chat-edit.functions";
import { editAppV2ByChat, submitIntegrationCardV2 } from "@/lib/nexora-engine-v2/editor/editor-v2.functions";
import { editProjectCodeByChat } from "@/lib/code-chat-edit.functions";
import { inferPipelineCategory, isSystemCategory, pipelineRouter } from "@/lib/pipeline-router";
import { requiresDiscoveryInterview, classifyProjectIntent, detectExplicitApplicationIntent } from "@/lib/project-intent-classifier";
import { buildSiteMasterAnswers } from "@/lib/site-auto-master.server";
import {
  publishProject,
  getProjectPublication,
  unpublishProject,
  setProjectCover,
} from "@/lib/site-publish.functions";
import { uploadSiteMedia } from "@/lib/site-media.functions";
import { BriefingWizard } from "@/components/ai-builder/briefing-wizard";
import { ColorPalettePanel } from "@/components/ai-builder/color-palette-panel";
import { appendPaletteCombo, appendCustomColors } from "@/lib/color-palettes";
import {
  COLOR_CHOICES,
  appendColorChoice,
  appendColorText,
  hasColorHint,
} from "@/lib/site-color-ask";
import { SaasDiscoveryWizard, buildDiscoveryBriefing } from "@/components/ai-builder/saas-discovery-wizard";
import { SaasJobProgress } from "@/components/saas/saas-job-progress";
import { SoftwarePreview } from "@/components/saas/software-preview";
import { pendingSaasJob } from "@/lib/nexora-engine-v2/saas/jobs.functions";
import { analyzeSaasPromptCompleteness } from "@/lib/saas-prompt-completeness";
import { QuestionsCard, parseQuestions } from "@/components/ai-builder/questions-card";
import { BuildCinematic, BUILD_STEPS } from "@/components/ai-builder/build-cinematic";
import { tracePreview } from "@/lib/preview-trace";
import { supabase } from "@/integrations/supabase/client";
import { MySitesPage as ProjetosModule } from "@/routes/_authenticated/meus-sites";
import { PublishedDomainsModule as DominiosModule } from "@/components/ai-builder/published-domains-module";
import { ConnectorsHub as ConfiguracoesModule } from "@/components/ai-builder/connectors-hub";
import { SiteAnalyticsModule as RelatoriosModule } from "@/components/ai-builder/site-analytics-module";
import { SiteWorkspace } from "@/components/ai-builder/site-workspace";
import { AreaBanner } from "@/components/ai-builder/area-banner";
import { WorkspaceScreen } from "@/components/workspace/workspace-screen";
import { SystemRenderEngine } from "@/components/ai-builder/system-render-engine";
import { PreviewErrorBoundary } from "@/components/ai-builder/preview-error-boundary";
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from "@/components/ui/resizable";
import { audit as auditSite, autoFix as autoFixSite } from "@/lib/site-autofix";
import { normalizeWhatsAppLinks } from "@/lib/whatsapp-normalize";
import { renderCanonicalSiteHtml } from "@/lib/site-canonical-render";
import { injectAppAuthMeta, sessionHint } from "@/lib/app-auth";
import { ownerAppSession } from "@/lib/app-owner.functions";

import { describeEditIntent } from "@/lib/site-edit-intent";

import { useSettings } from "@/components/settings-provider";
import { SidebarCredits } from "@/components/sidebar-credits";

const PUBLIC_SITE_ORIGIN =
  (import.meta.env.VITE_PUBLIC_URL as string | undefined)?.replace(/\/$/, "") ??
  "https://mynexora.org";

type MenuAction =
  | { type: "share" }
  | { type: "publish" }
  | { type: "view"; view: "conectores" | "analytics" | "editor" | "midia" | "seo" | "codigo" | "paginas" | "estilos" | "dominios" }
  | { type: "console"; tab: string }
  | { type: "route"; to: string };

type MenuEntry =
  | { kind: "group"; label: string }
  | { kind: "item"; label: string; hint?: string; Icon: typeof Share2; action: MenuAction };

const BUILDER_MENU: MenuEntry[] = [
  { kind: "group", label: "Entrega" },
  { kind: "item", label: "Publicar", hint: "Colocar no ar", Icon: Upload, action: { type: "publish" } },
  { kind: "item", label: "Compartilhar", hint: "Copiar link público", Icon: Share2, action: { type: "share" } },
  { kind: "item", label: "Domínios", hint: "Endereço próprio e SSL", Icon: Globe, action: { type: "view", view: "dominios" } },
  { kind: "group", label: "Engenharia" },
  { kind: "item", label: "Código", hint: "Arquivos e exportação", Icon: Code2, action: { type: "view", view: "codigo" } },
  { kind: "item", label: "Banco de dados", hint: "Tabelas e cofre", Icon: Files, action: { type: "route", to: "/banco-de-dados" } },
  { kind: "item", label: "Conectores", hint: "Chaves e integrações", Icon: Plug, action: { type: "view", view: "conectores" } },
  { kind: "group", label: "Design" },
  { kind: "item", label: "Editor do site", hint: "Textos e blocos", Icon: FileText, action: { type: "view", view: "editor" } },
  { kind: "item", label: "Páginas", hint: "Estrutura e ordem", Icon: Files, action: { type: "view", view: "paginas" } },
  { kind: "item", label: "Estilos", hint: "Cores, fonte e cantos", Icon: Wand2, action: { type: "view", view: "estilos" } },
  { kind: "item", label: "Mídia", hint: "Imagens e arquivos", Icon: Eye, action: { type: "view", view: "midia" } },
  { kind: "group", label: "Operação" },
  { kind: "item", label: "Análises", hint: "Acessos e contatos", Icon: BarChart3, action: { type: "view", view: "analytics" } },
  { kind: "item", label: "Pagamentos", hint: "Recebimentos", Icon: CreditCard, action: { type: "route", to: "/pagamentos" } },
  { kind: "item", label: "SEO", hint: "Google e redes sociais", Icon: Search, action: { type: "view", view: "seo" } },
  { kind: "item", label: "Configurações", hint: "Ajustes do projeto", Icon: Settings, action: { type: "console", tab: "settings" } },
];





export const Route = createFileRoute("/_authenticated/ai-builder")({
  component: BuilderPage,
  head: () => ({ meta: [
    { title: "Criador de projetos · Nexora Studio" },
    { name: "description", content: "Crie e edite seus projetos no Nexora Studio." },
    { property: "og:title", content: "Criador de projetos · Nexora Studio" },
    { property: "og:description", content: "Criação, edição e prévias dos seus projetos na Nexora." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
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

async function compressImageFile(file: File): Promise<File> {
  const supported = ["image/jpeg", "image/png", "image/webp"].includes(file.type);
  if (!supported) return file;
  const objectUrl = URL.createObjectURL(file);
  const image = new Image();
  const canvas = document.createElement("canvas");
  try {
    image.src = objectUrl;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Não foi possível abrir esta imagem."));
    });
    const longestSide = Math.max(image.naturalWidth, image.naturalHeight);
    if (file.size <= 1.2 * 1024 * 1024 && longestSide <= 1600) return file;
    const scale = Math.min(1, 1600 / longestSide);
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Seu navegador não conseguiu preparar esta imagem.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Não foi possível comprimir esta imagem.")), "image/jpeg", 0.82);
    });
    const baseName = file.name.replace(/\.[^.]+$/, "") || "imagem";
    return new File([blob], `${baseName}.jpg`, { type: "image/jpeg", lastModified: Date.now() });
  } catch (error) {
    if (file.size <= 6 * 1024 * 1024) return file;
    throw new Error("Não foi possível processar esta imagem. Tente uma imagem de até 6 MB.");
  } finally {
    image.onload = null;
    image.onerror = null;
    image.src = "";
    canvas.width = 0;
    canvas.height = 0;
    URL.revokeObjectURL(objectUrl);
  }
}

export function BuilderPage() {
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const qc = useQueryClient();
  const createFn = useServerFn(createProject);
  const delFn = useServerFn(deleteProject);
  const renameFn = useServerFn(renameProject);
  const dupFn = useServerFn(duplicateProject);
  const archiveFn = useServerFn(setProjectArchived);
  const getFn = useServerFn(getProject);
  const chatFn = useServerFn(chatBuilder);
  const { language } = useSettings();
  const setVerFn = useServerFn(setActiveVersion);
  const publishFn = useServerFn(publishProject);
  const getPubFn = useServerFn(getProjectPublication);
  const unpubFn = useServerFn(unpublishProject);
  const setCoverFn = useServerFn(setProjectCover);
  const uploadFn = useServerFn(uploadSiteMedia);
  const saveEditFn = useServerFn(saveVisualEdit);
  const setCategoryFn = useServerFn(setProjectCategory);
  const genSystemFn = useServerFn(generateAndPersistSystem);
  const saveMasterFn = useServerFn(saveWizardMasterDocument);
  const [saasJobId, setSaasJobId] = useState<string | null>(null);
  const proposeEditFn = useServerFn(proposeEdit);
  const confirmEditFn = useServerFn(confirmEdit);
  const discardEditFn = useServerFn(discardEdit);
  const orchestrateEditFn = useServerFn(orchestrateEdit);
  const editSiteChatFn = useServerFn(editSiteByChat);
  const editAppV2Fn = useServerFn(editAppV2ByChat);
  const submitCardFn = useServerFn(submitIntegrationCardV2);
  const [payCard, setPayCard] = useState<import("@/lib/nexora-engine-v2/editor").IntegrationCard | null>(null);
  const [payCardSecret, setPayCardSecret] = useState("");
  const [payCardBusy, setPayCardBusy] = useState(false);
  const editCodeChatFn = useServerFn(editProjectCodeByChat);
  // Contexto vivo da sessão de edição: permite "essa seção", "esse botão".
  const editSessionRef = useRef<{ lastSectionId?: string | null; lastElementId?: string | null }>({});
  // CHAT EM TEMPO REAL — mensagem otimista do usuário + status vivo da mudança.
  const [liveTurn, setLiveTurn] = useState<{ prompt: string; status: string; images: string[] } | null>(null);
  // Miniaturas das fotos enviadas junto de cada comando (aparecem no balão do chat).
  const [sentThumbs, setSentThumbs] = useState<Record<string, string[]>>({});
  const liveTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clearLiveTimers = () => {
    liveTimers.current.forEach(clearTimeout);
    liveTimers.current = [];
  };
  const rememberThumbs = (prompt: string) => {
    const urls = attachments
      .filter((a) => a.type.startsWith("image/") && a.url)
      .map((a) => a.url!) as string[];
    if (urls.length) setSentThumbs((cur) => ({ ...cur, [prompt.trim()]: urls }));
    return urls;
  };
  const startLiveTurn = (prompt: string) => {
    clearLiveTimers();
    const intent = describeEditIntent(prompt);
    const images = rememberThumbs(prompt);
    setLiveTurn({ prompt, status: intent.steps[0] ?? intent.progress, images });
    intent.steps.slice(1).forEach((step, i) => {
      liveTimers.current.push(
        setTimeout(() => setLiveTurn((cur) => (cur ? { ...cur, status: step } : cur)), 900 * (i + 1)),
      );
    });
    liveTimers.current.push(
      setTimeout(() => setLiveTurn((cur) => (cur ? { ...cur, status: intent.progress } : cur)), 900 * intent.steps.length),
    );
  };

  const endLiveTurn = () => {
    clearLiveTimers();
    setLiveTurn(null);
  };
  // Edição pelo chat gera nova versão; o link público só muda ao republicar.
  const [pendingPublish, setPendingPublish] = useState<{ summary: string; slug: string } | null>(null);
  const [pendingEdit, setPendingEdit] = useState<{ id: string; plan: { summary: string; ops: unknown[]; scope: string } } | null>(null);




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
  const pendingSaasFn = useServerFn(pendingSaasJob);
  // Retoma a construção do SaaS se a aba foi fechada/recarregada antes da entrega final.
  useEffect(() => {
    if (!activeId) return;
    let off = false;
    pendingSaasFn({ data: { projectId: activeId } }).then((r) => { if (!off && r.id) setSaasJobId((cur) => cur ?? r.id); }).catch(() => {});
    return () => { off = true; };
  }, [activeId, pendingSaasFn]);
  const [device, setDevice] = useState<DeviceKey>("desktop");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const estimateFn = useServerFn(estimateBuilderMessage);
  const [pendingCredit, setPendingCredit] = useState<{ estimate: CreditEstimate; text: string } | null>(null);
  const [buildOpen, setBuildOpen] = useState(false);
  const [buildStep, setBuildStep] = useState(0);
  const [buildError, setBuildError] = useState<string | null>(null);
  const hasContentRef = useRef(false);
  const [mobilePane, _setMobilePane] = useState<1 | 2>(1); // 1 chat · 2 preview
  const mobilePaneRef = useRef<1 | 2>(1);
  const allowPreviewReasonRef = useRef<null | "user_click_visualize" | "user_click_publish_preview">(null);
  const setMobilePane: React.Dispatch<React.SetStateAction<1 | 2>> = (value) => {
    const next = typeof value === "function" ? (value as (p: 1 | 2) => 1 | 2)(mobilePaneRef.current) : value;
    // Trava dura: só permite ir para Preview (2) via openPreview(reason).
    if (next === 2 && allowPreviewReasonRef.current == null) {
      tracePreview("setMobilePane:BLOCKED", {
        from: mobilePaneRef.current,
        to: next,
        stack: new Error().stack?.split("\n").slice(1, 6).join(" | "),
      });
      return;
    }
    tracePreview("setMobilePane", {
      from: mobilePaneRef.current,
      to: next,
      reason: allowPreviewReasonRef.current,
      projectId: (typeof window !== "undefined" ? (window as unknown as { __nx_activeId?: string }).__nx_activeId : undefined) ?? null,
    });
    if (next === 2) allowPreviewReasonRef.current = null; // consome o token
    mobilePaneRef.current = next;
    _setMobilePane(next);
  };
  const openPreview = (reason: "user_click_visualize" | "user_click_publish_preview") => {
    if (reason !== "user_click_visualize" && reason !== "user_click_publish_preview") {
      tracePreview("openPreview:invalid_reason", { reason });
      return;
    }
    allowPreviewReasonRef.current = reason;
    setMobilePane(2);
  };

  const [publishOpen, setPublishOpen] = useState(false);
  const [slugInput, setSlugInput] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [healthOpen, setHealthOpen] = useState(false);
  const [projectSearch, setProjectSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<DeviceKey>("desktop");
  const previewStageRef = useRef<HTMLDivElement | null>(null);
  const [previewStage, setPreviewStage] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = previewStageRef.current;
    if (!el) return;
    const update = () => setPreviewStage({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [previewOpen, previewDevice]);
  const [fixRunning, setFixRunning] = useState(false);
  const [fixProgress, setFixProgress] = useState(0);
  const [fixReport, setFixReport] = useState<{ before: number; after: number; applied: string[] } | null>(null);
  const [chatWidth, setChatWidth] = useState(35);
  const [capabilitiesOpen, setCapabilitiesOpen] = useState(false);
  const [attachments, setAttachments] = useState<Array<{ id: string; name: string; type: string; url?: string; file?: File }>>([]);
  const attachmentsRef = useRef(attachments);
  attachmentsRef.current = attachments;
  const clearAttachments = () => {
    attachmentsRef.current.forEach((attachment) => {
      if (attachment.url?.startsWith("blob:")) URL.revokeObjectURL(attachment.url);
    });
    attachmentsRef.current = [];
    setAttachments([]);
  };
  useEffect(() => () => {
    attachmentsRef.current.forEach((attachment) => {
      if (attachment.url?.startsWith("blob:")) URL.revokeObjectURL(attachment.url);
    });
  }, []);
  const [internalView, setInternalView] = useState<null | "projetos" | "conectores" | "dominios" | "analytics" | "editor" | "paginas" | "estilos" | "midia" | "seo" | "console" | "codigo" | "workspace">(
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("view") === "workspace" ? "workspace" : null,
  );
  const [consoleTab, setConsoleTab] = useState<string>("overview");
  const [moreOpen, setMoreOpen] = useState(false);
  const navigate = useNavigate();
  const [clarification, setClarification] = useState<any>(null);
  // CORES ESCOLHIDAS PELA PESSOA: quando o pedido não diz a cor, o chat pergunta
  // antes de gerar e a resposta entra no prompt (o motor usa exatamente ela).
  const colorLock = useRef(false);
  const [colorAsk, setColorAsk] = useState<{ prompt: string; category: string } | null>(null);
  const [colorFree, setColorFree] = useState("");
  /** DESAMBIGUAÇÃO DO EDITOR: perguntas com opções reais do projeto. */
  const [editAsk, setEditAsk] = useState<{
    prompt: string;
    question: {
      clause: string;
      question: string;
      selection: "single" | "multi";
      destructive: boolean;
      options: Array<{ id: string; label: string }>;
    };
    picked: string[];
    specify: string;
    specifying: boolean;
  } | null>(null);


  const [categoryGate, setCategoryGate] = useState<{ open: boolean; prompt: string; projectId: string | null }>({ open: false, prompt: "", projectId: null });
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const fullPreviewFrameRef = useRef<HTMLIFrameElement>(null);
  const touchStartX = useRef<number | null>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const openedProjectFromUrl = useRef(false);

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

  // Nunca selecionar projeto automaticamente — entrada padrão = "Criar Novo Site".
  // Projetos existentes ficam acessíveis apenas pela aba "Meus Sites".

  const detail = useQuery({
    queryKey: ["aib-project", activeId],
    queryFn: () => {
      if (!activeId) throw new Error("Selecione um projeto.");
      return getFn({ data: { id: activeId } });
    },
    enabled: !!activeId,
  });

  /* PREVIEW EM TEMPO REAL — o resultado da edição já traz o HTML novo, então
   * o quadro do site troca na hora (sem esperar o refetch do servidor). */
  const applyLiveHtml = (res: { html?: string | null; versionId?: string | null; versionNumber?: number | null; renamedTo?: string | null }) => {
    if ((!res?.html && !res?.renamedTo) || !activeId) return;
    qc.setQueryData(["aib-project", activeId], (old: any) =>
      old
        ? {
            ...old,
            project: res.renamedTo ? { ...old.project, name: res.renamedTo } : old.project,
            current: res.html
              ? {
                  ...(old.current ?? {}),
                  id: res.versionId ?? old.current?.id,
                  version_number: res.versionNumber ?? old.current?.version_number,
                  html: res.html,
                }
              : old.current,
          }
        : old,
    );
  };



  /* ATUALIZAÇÃO DO PREVIEW — remonta o quadro do site e avisa o renderizador
   * para buscar de novo o conteúdo salvo (mesmo sem mudança de versão). */
  const bumpPreview = () => {
    setPreviewKey((v) => v + 1);
    if (typeof window !== "undefined" && activeId) {
      const detailPayload = { projectId: activeId, at: Date.now() };
      window.dispatchEvent(new CustomEvent("nexora:preview-refresh", { detail: detailPayload }));
      window.setTimeout(() => {
        window.dispatchEvent(new CustomEvent("nexora:preview-refresh", { detail: detailPayload }));
      }, 80);
    }
  };

  const publication = useQuery({
    queryKey: ["aib-publication", activeId],
    queryFn: () => getPubFn({ data: { projectId: activeId! } }),
    enabled: !!activeId,
  });

  const publishedSlug = publication.data?.slug ?? null;
  const publicUrl =
    (publication.data as { publicUrl?: string } | null | undefined)?.publicUrl ??
    (publishedSlug ? `https://mynexora.org/s/${publishedSlug}` : "");

  const runMenuAction = (action: MenuAction) => {
    if (action.type === "route") {
      if (action.to === "/banco-de-dados") { void navigate({ to: "/banco-de-dados", search: { projectId: activeId ?? undefined } }); return; }
      void navigate({ to: action.to });
      return;
    }
    if (action.type === "publish") {
      setSlugInput(
        publishedSlug ??
          (detail.data?.project?.name || "meu-site")
            .toString()
            .toLowerCase()
            .replace(/[^a-z0-9-]/g, "-")
            .replace(/^-+|-+$/g, "")
            .slice(0, 40),
      );
      setPublishOpen(true);
      return;
    }
    if (action.type === "share") {
      if (!publicUrl) {
        toast.error("Publique o site primeiro para compartilhar o link.");
        return;
      }
      const nav = navigator as Navigator & { share?: (d: { url: string; title?: string }) => Promise<void> };
      if (nav.share) {
        void nav.share({ url: publicUrl, title: detail.data?.project?.name ?? "Meu site" }).catch(() => {});
      } else {
        void navigator.clipboard.writeText(publicUrl);
        toast.success("Link copiado.");
      }
      return;
    }
    if (action.type === "console") {
      if (!activeId) {
        toast.error("Crie ou abra um projeto primeiro.");
        return;
      }
      setConsoleTab(action.tab);
      setInternalView("console");
      return;
    }
    setInternalView(action.view);
  };


  const coverQuery = useQuery({
    queryKey: ["aib-cover", activeId],
    queryFn: async () => {
      if (!activeId) return null;
      const { data } = await supabase
        .from("ai_builder_projects")
        .select("cover_image_url")
        .eq("id", activeId)
        .maybeSingle();
      return (data as { cover_image_url?: string | null } | null)?.cover_image_url ?? null;
    },
    enabled: !!activeId,
  });
  const coverUrl = coverQuery.data ?? null;
  const [coverBusy, setCoverBusy] = useState(false);

  const refreshCover = () => qc.invalidateQueries({ queryKey: ["aib-cover", activeId] });

  const handleCoverFile = async (file: File) => {
    if (!activeId) return;
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
      toast.error("Use PNG, JPG ou WebP.");
      return;
    }
    setCoverBusy(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve((r.result as string).split(",")[1] ?? "");
        r.onerror = () => reject(new Error("Falha ao ler arquivo"));
        r.readAsDataURL(file);
      });
      const up = await uploadFn({
        data: { name: file.name, folder: `covers/${activeId}`, contentType: file.type, base64 },
      });
      await setCoverFn({ data: { projectId: activeId, url: up.url } });
      await refreshCover();
      await qc.invalidateQueries({ queryKey: ["my-sites"] });
      toast.success("Imagem de capa atualizada.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setCoverBusy(false);
    }
  };

  const handleCoverAuto = async () => {
    if (!activeId) return;
    const slug = publishedSlug ?? slugifySiteName(detail.data?.project?.name);
    if (!slug) {
      toast.error("Publique o site primeiro para gerar a capa automática.");
      return;
    }
    setCoverBusy(true);
    try {
      const auto = `https://image.thum.io/get/width/1920/crop/1080/noanimate/refresh/1/https://mynexora.org/s/${slug}`;
      await setCoverFn({ data: { projectId: activeId, url: auto } });
      await refreshCover();
      await qc.invalidateQueries({ queryKey: ["my-sites"] });
      toast.success("Capa automática gerada.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setCoverBusy(false);
    }
  };

  const handleCoverRemove = async () => {
    if (!activeId) return;
    setCoverBusy(true);
    try {
      await setCoverFn({ data: { projectId: activeId, url: null } });
      await refreshCover();
      await qc.invalidateQueries({ queryKey: ["my-sites"] });
    } finally {
      setCoverBusy(false);
    }
  };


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
      toast.success(`Publicado em ${(res as { publicUrl?: string }).publicUrl ?? `mynexora.org/s/${res.slug}`}`);
      await qc.invalidateQueries({ queryKey: ["aib-publication", activeId] });
      await qc.invalidateQueries({ queryKey: ["aib-cover", activeId] });
      await qc.invalidateQueries({ queryKey: ["my-sites"] });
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
  }, [detail.data?.messages?.length, sending, liveTurn?.status]);

  // REALTIME — novas mensagens do chat aparecem sem refresh manual.
  useEffect(() => {
    if (!activeId) return;
    const channel = supabase
      .channel(`aib-messages-${activeId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "ai_builder_messages", filter: `project_id=eq.${activeId}` },
        () => {
          void qc.invalidateQueries({ queryKey: ["aib-project", activeId] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [activeId, qc]);

  useEffect(() => () => clearLiveTimers(), []);


  useEffect(() => {
    inputRef.current?.focus();
  }, [activeId, sending]);

  // Trava anti-duplo clique: cliques simultâneos reaproveitam a MESMA criação.
  const createInFlight = useRef<Promise<{ id: string; category?: string | null }> | null>(null);
  const sendLock = useRef(false);
  const createOnce = (name: string, category?: string) => {
    if (!createInFlight.current) {
      createInFlight.current = (createFn({ data: { name, category } }) as Promise<{ id: string; category?: string | null }>)
        .finally(() => { createInFlight.current = null; });
    }
    return createInFlight.current;
  };

  const uploadImageAttachments = async (projectId: string): Promise<string[]> => {
    const imageAttachments = attachments.filter((att) => att.file && att.type.startsWith("image/"));
    const uploaded: string[] = [];
    for (const att of imageAttachments) {
      try {
        const file = att.file!;
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve((reader.result as string).split(",")[1] ?? "");
          reader.onerror = () => reject(new Error("Falha ao ler arquivo"));
          reader.readAsDataURL(file);
        });
        const result = await uploadFn({ data: { name: file.name, folder: "prompt/" + projectId, contentType: att.type, base64 } });
        if (result?.url) uploaded.push(result.url);
        else toast.error(`Não foi possível enviar "${file.name}".`);
      } catch (error) {
        console.error("[ai-builder] falha ao enviar anexo", error);
        toast.error(`Falha ao enviar "${att.name}": ${(error as Error).message || "tente novamente"}`);
      }
    }
    return uploaded;
  };

  const handleCreate = async () => {
    try {
      const row = await createOnce("Novo site");
      await qc.invalidateQueries({ queryKey: ["my-sites"] });
      setActiveId(row.id);
    } catch (e) {
      toast.error((e as Error).message || "Não foi possível criar o projeto. Tente novamente.");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Excluir este projeto?")) return;
    await delFn({ data: { id } });
    if (activeId === id) setActiveId(null);
    await qc.invalidateQueries({ queryKey: ["my-sites"] });
  };

  const handleRename = async (id: string, current: string) => {
    const name = window.prompt("Novo nome do projeto:", current);
    if (!name?.trim()) return;
    await renameFn({ data: { id, name } });
    await qc.invalidateQueries({ queryKey: ["my-sites"] });
    if (activeId === id) await qc.invalidateQueries({ queryKey: ["aib-project", id] });
  };

  const handleDuplicate = async (id: string) => {
    const res = await dupFn({ data: { id } });
    await qc.invalidateQueries({ queryKey: ["my-sites"] });
    setActiveId(res.id);
    toast.success("Projeto duplicado");
  };

  const handleArchive = async (id: string, archived: boolean) => {
    await archiveFn({ data: { id, archived } });
    await qc.invalidateQueries({ queryKey: ["my-sites"] });
    toast.success(archived ? "Projeto arquivado" : "Projeto restaurado");
  };

  const improveSite = () =>
    send(
      "Melhore meu site: refine o design para um nível Apple/Linear, melhore hierarquia visual, responsividade, copy persuasiva, SEO (title/description/og), acessibilidade e performance. Mantenha o conteúdo e cores, apenas evolua a qualidade.",
    );

  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardPrompt, setWizardPrompt] = useState("");

  useEffect(() => {
    if (openedProjectFromUrl.current || typeof window === "undefined") return;
    openedProjectFromUrl.current = true;
    const projectId = new URLSearchParams(window.location.search).get("project");
    if (!projectId) return;
    setActiveId(projectId);
    setInternalView(null);
    setMobilePane(1);
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const resetToNewSite = () => {
    setActiveId(null);
    setInternalView(null);
    setInput("");
    clearAttachments();
    setTimeout(() => inputRef.current?.focus(), 80);
  };

  const startNewProject = async (focusInput = true) => {
    if (!activeId) {
      try {
        const row = await createOnce("Novo site");
        setActiveId(row.id);
        await qc.invalidateQueries({ queryKey: ["my-sites"] });
      } catch (e) {
        toast.error((e as Error).message);
      }
    }
    if (focusInput) setTimeout(() => inputRef.current?.focus(), 100);
  };


  const runSend = async (
    text: string,
    overrideCategory?: string | null,
    autoMaster = false,
    forceNewProject = false,
  ) => {
    const t = text.trim();
    if (!t || sending || sendLock.current) return;
    sendLock.current = true;
    try {
      return await runSendInner(t, overrideCategory, autoMaster, forceNewProject);
    } finally {
      sendLock.current = false;
    }
  };

  const runSendInner = async (
    t: string,
    overrideCategory?: string | null,
    autoMaster = false,
    forceNewProject = false,
  ) => {
    if (t.includes("NEXORA P5 UNIVERSAL BENCHMARK") || t.includes("NEXORA P5 — BENCHMARK UNIVERSAL")) {
      setSending(true);
      toast.info("Iniciando Benchmark Universal de 20 SaaS nichados...");
      try {
        const res = await runUniversalBenchmark();
        const reportText = `✅ **UNIVERSAL_BENCHMARK = COMPLETED**\n\n**SAAS_TESTED:** ${res.summary.SAAS_TESTED}\n**SAAS_FUNCTIONAL:** ${res.summary.SAAS_FUNCTIONAL}/20\n**SAAS_PARTIAL:** ${res.summary.SAAS_PARTIAL}/20\n**SAAS_FAILED:** ${res.summary.SAAS_FAILED}/20\n**AVERAGE_SCORE:** ${res.summary.AVERAGE_SCORE}\n**SECURITY_SCORE:** ${res.summary.SECURITY_SCORE}\n\nO benchmark real foi executado em ${res.summary.DURATION}.`;
        const { data: userData } = await supabase.auth.getUser();
        if (userData.user) {
          await supabase.from("ai_builder_messages").insert({
            project_id: activeId || "00000000-0000-0000-0000-000000000000",
            user_id: userData.user.id,
            role: "assistant",
            content: reportText
          });
        }
        toast.success("Benchmark concluído!");
        await qc.invalidateQueries({ queryKey: ["aib-project", activeId] });
        return;
      } catch (e: any) {
        toast.error("Erro no Benchmark: " + e.message);
        return;
      } finally {
        setSending(false);
      }
    }

    if (t.includes("NEXORA P6 BENCHMARK") || t.includes("NEXORA P6 — UNIVERSAL EVOLUTION")) {
      setSending(true);
      toast.info("Iniciando NEXORA P6: Universal Evolution Benchmark (20 SaaS x Evoluções)...");
      try {
        const { runP6EvolutionBenchmark } = await import("@/lib/ai-builder.functions");
        const res = await runP6EvolutionBenchmark();
        const reportText = `🚀 **NEXORA P6 = ${res.summary.VERDICT}**\n\n**SAAS_EVOLVED:** ${res.summary.SAAS_TESTED}\n**TOTAL_EVOLUTIONS:** ${res.summary.TOTAL_EVOLUTIONS}\n**SUCCESS_RATE:** ${res.summary.SUCCESS_RATE}%\n**RLS_INTEGRITY:** ${res.summary.RLS_INTEGRITY}%\n**AUTONOMY:** ${res.summary.AUTONOMY}%\n**DURATION:** ${res.summary.DURATION}\n\nO Benchmark P6 validou a capacidade de evolução contínua sem quebras de RLS ou drift arquitetural.`;
        const { data: userData } = await supabase.auth.getUser();
        if (userData.user) {
          await supabase.from("ai_builder_messages").insert({
            project_id: activeId || "00000000-0000-0000-0000-000000000000",
            user_id: userData.user.id,
            role: "assistant",
            content: reportText
          });
        }
        toast.success("Benchmark P6 concluído!");
        await qc.invalidateQueries({ queryKey: ["aib-project", activeId] });
        return;
      } catch (e: any) {
        toast.error("Erro no Benchmark P6: " + e.message);
        return;
      } finally {
        setSending(false);
      }
    }

    // Feedback instantâneo: limpa o input e abre o painel de build ANTES de
    // qualquer chamada de rede (criação do projeto, documento mestre, etc).
    const cinematic = false; // tela cheia removida: o progresso aparece no chat
    setInput("");
    setSending(true);
    startLiveTurn(t);
    if (cinematic) { setBuildError(null); setBuildStep(1); setBuildOpen(true); }

    let projectId = forceNewProject ? null : activeId;
    const savedProjectCategory = forceNewProject
      ? null
      : (detail.data?.project as { category?: string | null } | undefined)?.category ?? null;
    const inferredCategory = inferPipelineCategory(t);
    let projectCategory: string | null =
      overrideCategory ?? inferredCategory ?? savedProjectCategory;
    try {
      if (!projectId) {
        const row = await createOnce("Novo projeto", projectCategory ?? undefined);
        projectId = row.id;
        // Não perder a categoria inferida caso o refetch/insert ainda retorne nulo.
        projectCategory = overrideCategory ?? (row as { category?: string | null }).category ?? projectCategory ?? null;
        setActiveId(projectId);
        void qc.invalidateQueries({ queryKey: ["my-sites"] });
      } else if (projectCategory && projectCategory !== savedProjectCategory) {
        // Nunca derruba o envio: categoria é regravada pelo servidor se falhar.
        try { await setCategoryFn({ data: { id: projectId, category: projectCategory } }); } catch (err) { console.warn("[ai-builder] setCategory", err); }
      }
    } catch (e) {
      setSending(false);
      if (cinematic) setBuildOpen(false);
      toast.error((e as Error).message);
      return;
    }
    // CATEGORY GATE — bloqueia qualquer geração sem categoria.
    if (!projectCategory) {
      setSending(false);
      if (cinematic) setBuildOpen(false);
      setCategoryGate({ open: true, prompt: t, projectId });
      return;
    }

    // Documento Mestre e anexos começam em paralelo. A geração aguarda ambos
    // para não disputar com a persistência do documento que orienta o projeto.
    const masterSavePromise = autoMaster && projectId
      ? saveMasterFn({
          data: { projectId, answers: buildSiteMasterAnswers(t) as unknown as Record<string, unknown>, sourcePrompt: t },
        }).catch((error) => {
          console.error("[master-document] falha no preenchimento automático do site", error);
          return null;
        })
      : Promise.resolve(null);
    try {
      const finalProjectId = projectId!;
      // A gravação do Documento Mestre segue em background; chatBuilder não depende dela
      // para iniciar o Motor V2. Falhas continuam registradas pelo catch acima.
      void masterSavePromise;
      const uploadedAssets = await uploadImageAttachments(finalProjectId);
      const others = attachments.filter((f) => !f.type.startsWith("image/"));
      const attachmentContext =
        (others.length
          ? `\n\nReferências anexadas: ${others.map((file) => `${file.name} (${file.type || "arquivo"})`).join(", ")}. Considere esses materiais como contexto do projeto.`
          : "") + formatUserAssetsBlock(uploadedAssets);
      const message = `${t}${attachmentContext}`;
      console.log(`[niche-trace] ai-builder :: prompt="${message.slice(0, 120)}" category=${projectCategory ?? "-"} projectId=${finalProjectId}`);
      if (cinematic) setBuildStep(2);
      console.log("[ai-builder] Calling pipelineRouter...");
      let routedReply: { message: string; actions?: { label: string; to: string }[] } | null = null;
      let saasDeferred = false;
      await pipelineRouter({
        prompt: message,
        projectId: finalProjectId,
        category: projectCategory!,
        runSystem: ({ projectId: pid, prompt, category }) =>
          genSystemFn({ data: { projectId: pid, prompt, category: category as any } }),
        runWeb: async ({ projectId: pid, prompt }) => {
          const res = await chatFn({ data: { projectId: pid, message: prompt, uiLanguage: language } });
          if ((res as { ok?: boolean }).ok === false && (res as { code?: string }).code === "NO_CREDITS") {
            throw new Error("Seu limite de uso foi atingido. Tente novamente mais tarde.");
          }
          const jobId = (res as { saasJobId?: string | null }).saasJobId;
          if (jobId) { saasDeferred = true; setSaasJobId(jobId); } // SaaS: a IA continua em etapas; a tela de construção cobre a prévia até a entrega final
          if ((res as { code?: string }).code === "ROUTED") {
            routedReply = res as unknown as { message: string; actions?: { label: string; to: string }[] };
          } else if ((res as { ok?: boolean }).ok === false) {
            // Falhas controladas do servidor viram aviso amigável (nunca "Internal Server Error").
            throw new Error((res as { message?: string }).message || "Não foi possível concluir agora. Tente novamente.");
          }
          return res;
        },
      });
      const routed = routedReply as { message: string; actions?: { label: string; to: string }[] } | null;
      if (routed) {
        const act = routed.actions?.[0];
        toast.info(routed.message, {
          duration: 12000,
          ...(act ? { action: { label: act.label, onClick: () => window.location.assign(act.to) } } : {}),
        });
        if (cinematic) setBuildOpen(false);
        await qc.invalidateQueries({ queryKey: ["aib-project", projectId] });
        return;
      }
      if (cinematic) setBuildStep(6);
      if (!saasDeferred) toast.success(html ? "Alteração aplicada com sucesso" : "Seu projeto foi criado com sucesso ✨");
      clearAttachments();
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["aib-project", projectId] }),
        qc.invalidateQueries({ queryKey: ["my-sites"] }),
        qc.invalidateQueries({ queryKey: ["aib-publication", projectId] }),
      ]);
      // APPLICATION — o código já foi compilado e versionado pelo servidor
      // durante a geração (buildAndPersistProjectCode). Aqui apenas
      // sincronizamos o preview: nenhuma segunda build redundante.
      if (projectCategory === "application" || overrideCategory === "application") {
        await Promise.all([
          qc.invalidateQueries({ queryKey: ["project-files", projectId] }),
          qc.invalidateQueries({ queryKey: ["project-code-status", projectId] }),
          qc.invalidateQueries({ queryKey: ["project-code-builds", projectId] }),
          qc.invalidateQueries({ queryKey: ["aib-project", projectId] }),
        ]);
        bumpPreview();
      }

      if (cinematic) setBuildStep(BUILD_STEPS.length);



    } catch (e) {
      toast.error((e as Error).message);
      if (cinematic) { setBuildError((e as Error).message); setBuildOpen(false); }
    } finally {
      endLiveTurn();
      setSending(false);
    }
  };


  const send = async (text: string) => {
    const t = text.trim();
    if (!t || sending) return;
    console.log("[ai-builder] send called with:", t);
    // Primeira geração do projeto (sem versões ainda) → abre o briefing.
    const versionsCount = detail.data?.versions?.length ?? 0;
    const projectAlreadyHasSystem = !!(detail.data as { systemSpec?: unknown } | undefined)?.systemSpec;
    // Resposta a perguntas pendentes: o projeto já começou — sem cores/entrevista, segue direto.
    const answeringPending = !!activeId && (detail.data?.messages?.length ?? 0) > 0;
    const isFirstGeneration = !answeringPending && (!activeId || (!projectAlreadyHasSystem && versionsCount === 0));
    
    console.log("[ai-builder] isFirstGeneration:", isFirstGeneration, "activeId:", activeId, "versionsCount:", versionsCount);

    if (isFirstGeneration) {
      // APPLICATION KEYWORD GATE — decisão oficial ANTES de qualquer fluxo SaaS.
      const isExplicitApp = detectExplicitApplicationIntent(t);
      console.log("[ai-builder] detectExplicitApplicationIntent:", isExplicitApp);
      if (isExplicitApp) {
        setWizardOpen(false);
        setWizardPrompt("");
        await runSend(t, "application", true);
        return;
      }

      const intent = classifyProjectIntent(t, detail.data?.systemSpec);
      const isSaas = intent === "application" ? false : requiresDiscoveryInterview(t, detail.data?.systemSpec);

      if (!isSaas) {
        // PERGUNTA DE CORES AO VIVO: sem cor no pedido, o chat pergunta antes de
        // gerar. Com cor já informada, nada é perguntado (o pedido manda).
        if (!hasColorHint(t)) {
          setColorAsk({ prompt: t, category: intent || "website" });
          setColorFree("");
          setInput("");
          return;
        }
        await runSend(t, intent || "website", true);
        return;
      }

      // PROMPT AUTOSSUFICIENTE — se o prompt já responde tudo o que a
      // entrevista perguntaria, o projeto começa a ser feito na hora: o
      // Documento Mestre é derivado do próprio prompt.
      const completeness = analyzeSaasPromptCompleteness(t);
      if (completeness.complete && activeId) {
        try {
          const res = await saveMasterFn({
            data: { projectId: activeId, answers: completeness.answers, sourcePrompt: t },
          });
          if (res.valid) {
            const briefing = buildDiscoveryBriefing(completeness.answers as never);
            setWizardOpen(false);
            setWizardPrompt("");
            await runSend(`${t}${briefing}`, "saas", true);
            return;
          }
        } catch (e) {
          console.warn("[ai-builder] prompt completo mas MD falhou; abrindo entrevista", e);
        }
      }

      setWizardPrompt(t);
      setWizardOpen(true);
      return;
    }

    // APPLICATION — aplicativos trabalham SÓ com o código gerado: toda edição
    // pelo chat altera os arquivos da build e gera uma nova versão de código.
    const specIntent = String(
      ((detail.data?.systemSpec as { projectIntent?: string; intent?: string } | undefined)?.projectIntent ??
        (detail.data?.systemSpec as { intent?: string } | undefined)?.intent ??
        ""),
    ).toLowerCase();
    const savedCategory = String(
      (detail.data?.project as { category?: string | null } | undefined)?.category ?? "",
    ).toLowerCase();
    const isApplicationProject = specIntent === "application" || savedCategory === "application";

    // INTENT RE-EVALUATION — a intenção é reavaliada em TODA mensagem. Se o
    // usuário pede um aplicativo dentro de um projeto de site, o pedido cria um
    // NOVO projeto de aplicativo em vez de editar o site existente.
    if (!isApplicationProject && detectExplicitApplicationIntent(t)) {
      setWizardOpen(false);
      setWizardPrompt("");
      toast.info("Detectei um pedido de aplicativo — criando um novo projeto.");
      await runSend(t, "application", true, true);
      return;
    }

    // Roteador universal: sem build de código, o pedido segue para o editor
    // de app/site pelo HTML — nunca trava em "gere o código antes".
    let codeFallthrough = false;
    const editDoc = { html, versions: versionsCount, application: isApplicationProject, active: !!activeId, prompt: t };
    if (activeId && editLane(editDoc) === "code") {
      setSending(true);
      setInput("");
      startLiveTurn(t);
      try {
        const res = await editCodeChatFn({ data: { projectId: activeId, prompt: t } });
        bumpPreview();
        await Promise.all([
          qc.invalidateQueries({ queryKey: ["aib-project", activeId] }),
          qc.invalidateQueries({ queryKey: ["my-sites"] }),
          qc.invalidateQueries({ queryKey: ["ai-builder-project", activeId] }),
          qc.invalidateQueries({ queryKey: ["project-files", activeId] }),
          qc.invalidateQueries({ queryKey: ["project-code-status", activeId] }),
          qc.invalidateQueries({ queryKey: ["project-code-builds", activeId] }),
        ]);
        toast.success((res as { summary?: string })?.summary || "Código atualizado.");
      } catch (e) {
        if (/Gere o código/.test((e as Error).message)) codeFallthrough = true;
        else { setInput(t); toast.error((e as Error).message); }
      } finally {
        endLiveTurn();
        setSending(false);
      }
      if (!codeFallthrough) return;
    }


    // SITE CHAT EDIT ENGINE — sites em HTML são editados CIRURGICAMENTE pelo
    // chat (substitui o antigo "Editor do Site"): muda só o que foi pedido,
    // grava nova versão e pede republicação para o link público atualizar.
    // MOTOR DE EDIÇÃO V2 — apps/lojas do Motor V2 (#nx-data) editados pelo estado.
    if (activeId && editLane(editDoc) === "state") {
      setSending(true);
      setInput("");
      startLiveTurn(t);
      try {
        const uploadedAssets = await uploadImageAttachments(activeId);
        const res = await editAppV2Fn({ data: { projectId: activeId, prompt: t, ...(uploadedAssets.length ? { assetUrls: uploadedAssets } : {}) } });
        if (res.card) { setPayCard(res.card); setPayCardSecret(""); }
        if (res.status === "applied") {
          applyLiveHtml(res);
          bumpPreview();
          if (uploadedAssets.length) clearAttachments();
          toast.success(res.summary || "Alteração aplicada.");
          if (res.publishRequired && res.publishedSlug) setPendingPublish({ summary: res.summary, slug: res.publishedSlug });
        } else if (res.status === "card" || res.status === "answered") toast.message(res.summary);
        else { setInput(t); toast.error(res.summary); }
        await Promise.all([
          qc.invalidateQueries({ queryKey: ["aib-project", activeId] }),
          qc.invalidateQueries({ queryKey: ["my-sites"] }),
          qc.invalidateQueries({ queryKey: ["ai-builder-project", activeId] }),
        ]);
      } catch (e) {
        setInput(t);
        toast.error((e as Error).message);
      } finally {
        endLiveTurn();
        setSending(false);
      }
      return;
    }

    // Roteador único: qualquer projeto com HTML já gerado (com ou sem spec)
    // é editado cirurgicamente pelo HTML; o orquestrador de componentes fica
    // só para projetos sem HTML — evita "sem alterações executáveis".
    if (activeId && editLane({ ...editDoc, skipCode: codeFallthrough }) === "html") {
      setSending(true);
      setInput("");
      startLiveTurn(t);
      try {
        const uploadedAssets = await uploadImageAttachments(activeId);
        const res = await editSiteChatFn({
          data: {
            projectId: activeId,
            prompt: t,
            sessionContext: editSessionRef.current,
            ...(uploadedAssets.length ? { assetUrls: uploadedAssets } : {}),
          },
        });
        if (res.session) editSessionRef.current = res.session;
        const pending = (res as { questions?: any[] }).questions ?? [];
        if (pending.length) {
          setEditAsk({ prompt: t, question: pending[0], picked: [], specify: "", specifying: false });
        }
        if (res.status === "needs_clarification") {
          endLiveTurn();
          setSending(false);
          return;
        }
        applyLiveHtml(res);
        bumpPreview();
        if (uploadedAssets.length) clearAttachments();
        await Promise.all([
          qc.invalidateQueries({ queryKey: ["aib-project", activeId] }),
          qc.invalidateQueries({ queryKey: ["my-sites"] }),
          qc.invalidateQueries({ queryKey: ["ai-builder-project", activeId] }),
        ]);

        toast.success(res.summary || "Alteração aplicada.");
        if (res.publishRequired && res.publishedSlug) {
          setPendingPublish({ summary: res.summary || "Alteração aplicada.", slug: res.publishedSlug });
        }

      } catch (e) {
        setInput(t);
        toast.error((e as Error).message);
      } finally {
        endLiveTurn();
        setSending(false);
      }
      return;
    }

    // Projeto já existe com spec → Edit Orchestrator Brain (muta page_components/builder_pages).
    if (activeId) {
      setSending(true);
      setInput("");
      startLiveTurn(t);

      try {
        const uploadedAssets = await uploadImageAttachments(activeId);
        const orch = await orchestrateEditFn({ data: { projectId: activeId, prompt: t, ...(uploadedAssets.length ? { assetUrls: uploadedAssets } : {}) } }).catch((e) => {
          console.warn("[ai-builder] orchestrateEdit falhou:", (e as Error).message);
          return null as any;
        });
        
        const data = orch as any;
        if (data?.status === "clarification_needed" && data.clarification) {
          console.log("[ai-builder] Clarification needed:", data.clarification);
          setClarification(data.clarification);
          endLiveTurn();
          setSending(false);
          return;
        }

        setClarification(null);


        const orchApplied = data && (data.status === "applied" || data.status === "partial") && data.applied > 0;
        if (orchApplied) {
          toast.success(data.summary || "Alteração aplicada.");
          applyLiveHtml({ renamedTo: typeof data.renamedTo === "string" ? data.renamedTo : null });
          if (uploadedAssets.length) clearAttachments();
          await Promise.all([
            qc.invalidateQueries({ queryKey: ["aib-project", activeId] }),
            qc.invalidateQueries({ queryKey: ["my-sites"] }),
            qc.invalidateQueries({ queryKey: ["ai-builder-project", activeId] }),
            qc.invalidateQueries({ queryKey: ["builder-pages", activeId] }),
            qc.invalidateQueries({ queryKey: ["page-components", activeId] }),
          ]);
          bumpPreview();
          setInput("");
        } else {
          const detailMsg = (data?.results ?? []).find((r: any) => !r.ok)?.errorDetail;
          const reason = detailMsg || data?.summary || data?.status || "sem alterações executáveis";

          toast.error(`Não consegui aplicar: ${reason}.`);
        }
      } catch (e) {
        toast.error((e as Error).message);
      } finally {
        endLiveTurn();
        setSending(false);
      }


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
  const hasSystemSpec = !!(detail.data as { systemSpec?: unknown } | undefined)?.systemSpec;
  const hasContent = !!html || hasSystemSpec;
  hasContentRef.current = hasContent;
  const [swipeHint, setSwipeHint] = useState(false);
  useEffect(() => {
    if (!activeId || !hasContent) { setSwipeHint(false); return; }
    if (hintSeen(window.localStorage, activeId)) return;
    markHintSeen(window.localStorage, activeId);
    setSwipeHint(true);
    const t = window.setTimeout(() => setSwipeHint(false), 7000);
    return () => window.clearTimeout(t);
  }, [activeId, hasContent]);
  const _sreCategory = (detail.data?.project as { category?: string | null } | undefined)?.category ?? null;
  useEffect(() => {
    if (typeof window !== "undefined") (window as unknown as { __nx_activeId?: string | null }).__nx_activeId = activeId;
  }, [activeId]);
  useEffect(() => {
    if (hasSystemSpec && activeId) {
      tracePreview("SystemRenderEngine:mount", { projectId: activeId, category: _sreCategory, previewKey, mobilePane });
    }
  }, [hasSystemSpec, activeId, previewKey, _sreCategory, mobilePane]);
  const rawMessages = detail.data?.messages ?? [];
  // Mensagem de conclusão é transitória: aparece ~5s e some.
  const DONE_RE = /criado com carinho/i;
  const [doneTick, setDoneTick] = useState(0);
  const messages = useMemo(() => {
    const list = [...rawMessages];
    // Cartões "Já estou criando…" gravados antes do prompt vão para baixo dele.
    for (let i = 0; i < list.length - 1; i++) {
      if (list[i].role !== "user" && /^Já estou criando seu projeto/.test(String(list[i].content ?? "")) && list[i + 1].role === "user") {
        const j = i + 1; [list[i], list[j]] = [list[j], list[i]]; i++;
      }
    }
    return list.filter((m) => {
      if (m.role === "user" || !DONE_RE.test(String(m.content ?? ""))) return true;
      const at = Date.parse(String((m as { created_at?: string }).created_at ?? ""));
      return Number.isFinite(at) && Date.now() - at < 5000;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawMessages, doneTick]);
  useEffect(() => {
    if (!rawMessages.some((m) => m.role !== "user" && DONE_RE.test(String(m.content ?? "")))) return;
    const t = window.setTimeout(() => setDoneTick((n) => n + 1), 5200);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawMessages]);
  const rawProjectName = detail.data?.project?.name?.trim();
  const projectLabel = !activeId
    ? "Criar Novo Projeto"
    : rawProjectName && !["novo projeto", "projeto", "novo site", "untitled", "new project", "default project", "website"].includes(rawProjectName.toLowerCase())
      ? rawProjectName
      : "Projeto Nexora";
  const progressPct = Math.min(100, Math.round((messages.length / 12) * 100));
  const vps = VIEWPORTS[device];

  // ===== Visual editor script (injected into iframe when editMode on) =====
  const EDITOR_SCRIPT = `<style>[data-nx-edit]:hover{outline:2px dashed #8b5cf6!important;outline-offset:2px;cursor:text}[data-nx-edit][contenteditable=true]:focus{outline:2px solid #8b5cf6!important}</style><script>(function(){var sel='h1,h2,h3,h4,h5,h6,p,span,a,li,button,strong,em,blockquote,td,th,label';document.querySelectorAll(sel).forEach(function(el){if(el.children.length===0||[].every.call(el.children,function(c){return['BR','STRONG','EM','SPAN','A','B','I','U'].indexOf(c.tagName)>=0})){el.setAttribute('data-nx-edit','1');el.setAttribute('contenteditable','true');el.addEventListener('click',function(e){e.preventDefault()});}});window.addEventListener('message',function(e){if(e.source!==parent||!e.data||e.data.type!=='nx-get-html')return;document.querySelectorAll('[data-nx-edit]').forEach(function(el){el.removeAttribute('data-nx-edit');el.removeAttribute('contenteditable')});parent.postMessage({type:'nx-html',html:'<!DOCTYPE html>'+document.documentElement.outerHTML},e.origin);});})();</script>`;
  const canonicalHtml = html ? renderCanonicalSiteHtml(html, rawProjectName ?? "") : html;
  const normalizedHtml = activeId && typeof window !== "undefined" ? injectAppAuthMeta(canonicalHtml, activeId, window.location.origin) : canonicalHtml;
  const previewHtml =
    editMode && normalizedHtml && !/data-app="/.test(normalizedHtml) ? normalizedHtml.replace(/<\/body>/i, EDITOR_SCRIPT + "</body>") : normalizedHtml;

  const thumbnailFn = useServerFn(getProjectThumbnail);
  const thumbnailVersion = detail.data?.current?.id ?? null;
  const storedThumbnail = useQuery({
    queryKey: ["project-thumbnail", activeId, thumbnailVersion],
    queryFn: () => {
      if (!activeId || !thumbnailVersion) return null;
      return thumbnailFn({ data: { projectId: activeId, versionId: thumbnailVersion } });
    },
    enabled: !!activeId && !!thumbnailVersion && !!html && !sending && !saasJobId,
    staleTime: 30 * 60 * 1000,
  });

  const previewToken = (detail.data?.project as { preview_token?: string } | undefined)?.preview_token ?? "";
  const externalPreviewUrl =
    activeId && previewToken ? `${typeof window !== "undefined" ? window.location.origin : "https://mynexora.org"}/api/public/preview/${activeId}?t=${previewToken}&v=${detail.data?.current?.id ?? ""}` : "";
  // Apps da V2: o visualizador abre o endereço real do projeto (mesmo do publicado).
  const isV2Html = !!html && /data-app="/.test(html);
  const v2FrameSrc = isV2Html && externalPreviewUrl ? externalPreviewUrl : "";
  // SaaS compilado: o criador entra como dono na prévia (mesma origem); sessão de cliente aberta para teste nunca é trocada.
  const ownerSessionFn = useServerFn(ownerAppSession);
  const isCompiledSaas = !!v2FrameSrc && !!html && html.includes('data-compiler="nexora.visual.v1"');
  useEffect(() => {
    if (!activeId || !isCompiledSaas) return;
    const key = `nx-sess:${activeId}`;
    let off = false;
    const claim = () => {
      let cur: string | null = null;
      try { cur = (JSON.parse(localStorage.getItem(key) ?? "null") as { s?: string } | null)?.s ?? null; } catch { cur = null; }
      const hint = sessionHint(cur);
      if (hint?.r === "owner") return;
      ownerSessionFn({ data: { projectId: activeId, s: hint ? cur : null } })
        .then((r) => {
          if (off || !r.session || (hint && !r.same)) return;
          localStorage.setItem(key, JSON.stringify(r.session)); // a prévia reage sozinha a esta chave
        })
        .catch(() => undefined);
    };
    claim();
    const onStorage = (e: StorageEvent) => { if (e.key === key && e.newValue) claim(); };
    window.addEventListener("storage", onStorage);
    return () => { off = true; window.removeEventListener("storage", onStorage); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, isCompiledSaas]);
  const openInlinePreview = () => {
    const isMobileViewport = typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches;
    setPreviewDevice(isMobileViewport ? "mobile" : "desktop");
    setPreviewOpen(true);
  };
  const openExternalPreview = () => {
    const category = (detail.data?.project as { category?: string | null } | undefined)?.category ?? null;
    tracePreview("openExternalPreview", { projectId: activeId, category, mobilePane, hasUrl: !!externalPreviewUrl });
    const isMobileViewport = window.matchMedia("(max-width: 1023px)").matches;
    if (isMobileViewport) {
      // Navegadores móveis e Custom Tabs podem aceitar window.open() e só depois
      // bloquear a resposta externa. O preview interno evita essa falsa abertura.
      tracePreview("window.open:mobile_inline", { projectId: activeId, category });
      openInlinePreview();
      return;
    }
    if (!externalPreviewUrl) { openInlinePreview(); return; }
    tracePreview("window.open:preview", { url: externalPreviewUrl, projectId: activeId, category });
    let opened: Window | null = null;
    try {
      opened = window.open(externalPreviewUrl, "_blank", "noopener,noreferrer");
    } catch {
      opened = null;
    }
    if (!opened || opened.closed) {
      // Popup bloqueado (iframe de preview / mobile): abre a visualização interna.
      tracePreview("window.open:blocked_fallback_inline", { projectId: activeId, category });
      openInlinePreview();
    }
  };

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

  // ===== Health audit (client-side, sem créditos, categorizado) =====
  const audit = html ? auditSite(html) : null;

  // ===== Corrigir com IA — autofix determinístico (SEO/Perf/Compart./A11y) =====
  const handleAutoFix = async () => {
    if (!activeId || !html || fixRunning) return;
    setFixRunning(true);
    setFixProgress(0);
    setFixReport(null);
    try {
      const before = auditSite(html).score;
      // Progresso visual em etapas (sem chamadas externas)
      const steps = ["Analisando estrutura", "Corrigindo SEO", "Gerando Open Graph", "Otimizando imagens", "Validando acessibilidade", "Salvando versão"];
      for (let i = 0; i < steps.length - 1; i++) {
        setFixProgress(Math.round(((i + 1) / steps.length) * 100));
        await new Promise((r) => setTimeout(r, 180));
      }
      const canonical = publicUrl || null;
      const { html: fixed0, applied } = autoFixSite(html, {
        coverImageUrl: coverUrl,
        canonicalUrl: canonical,
      });
      const wa = normalizeWhatsAppLinks(fixed0);
      const fixed = wa.html;
      if (wa.changed > 0) applied.push(`WhatsApp: ${wa.changed} link(s) padronizado(s) para wa.me`);
      if (fixed !== html) {
        await saveEditFn({ data: { projectId: activeId, html: fixed } });
        await qc.invalidateQueries({ queryKey: ["aib-project", activeId] });
      }
      const after = auditSite(fixed).score;
      setFixProgress(100);
      setFixReport({ before, after, applied });
      if (applied.length === 0) toast.success("Tudo certo — site já está otimizado.");
      else toast.success(`${applied.length} melhoria(s) aplicada(s) · ${before}→${after}/100`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setFixRunning(false);
    }
  };


  const exportZip = async () => {
    if (!html) return;
    const { splitProject, zipFiles } = await import("@/lib/nexora-engine-v2/saas/exporter");
    const name = detail.data?.project?.name ?? "projeto";
    const blob = new Blob([zipFiles(splitProject(html, name)) as BlobPart], { type: "application/zip" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `${name}.zip`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };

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
    <div className="nx-studio h-dvh w-full overflow-hidden bg-background text-foreground">
      {activeId && thumbnailVersion && html && !sending && !saasJobId && storedThumbnail.isSuccess && (
        <div className="project-thumbnail-background" aria-hidden="true">
          <ProjectThumbnail key={`${activeId}:${thumbnailVersion}`} projectId={activeId} versionId={thumbnailVersion}
            url={storedThumbnail.data?.url ?? null} sourceHtml={normalizedHtml}
            onSaved={(url) => {
              qc.setQueryData(["project-thumbnail", activeId, thumbnailVersion], { url });
              void qc.invalidateQueries({ queryKey: ["my-sites"] });
            }} />
        </div>
      )}
      <>

      {/* ===== Panels ===== */}
      {(() => {
        const BuilderSidebar = (
          <aside className="nx-studio-sidebar flex h-full min-h-0 flex-col overflow-y-auto overscroll-contain border-r border-border px-4 py-5">
            <div className="mb-5 flex items-center gap-3 px-2"><span className="nx-studio-mark grid h-9 w-9 shrink-0 place-items-center rounded-lg font-display text-lg font-bold">N</span><div><div className="font-display text-sm font-semibold">Nexora Studio</div><div className="text-[11px] text-muted-foreground">Criador de Projetos</div></div></div>
            <SidebarCredits />

            <div className="mt-6 px-3 text-[10px] font-semibold uppercase text-muted-foreground/80">Principal</div>
            <nav className="mt-2 space-y-1">
              <Link
                to="/dashboard"
                className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                <LayoutDashboard className="h-4 w-4 shrink-0" />
                <span className="truncate">Área de trabalho</span>
              </Link>
              <Link
                to="/assistente"
                className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                <Bot className="h-4 w-4 shrink-0" />
                <span className="truncate">Assistente IA</span>
              </Link>
              <Button variant="premium" onClick={resetToNewSite} className="h-10 w-full justify-start gap-3 px-3 text-sm">
                <Plus className="h-4 w-4 shrink-0" />
                <span className="truncate">Criar Novo Projeto</span>
              </Button>
              <Button
                variant="ghost"
                onClick={() => { setInternalView("projetos"); setMenuOpen(false); }}
                className="h-10 w-full justify-start gap-3 rounded-lg px-3 text-left text-sm text-muted-foreground hover:text-foreground"
              >
                <Files className="h-4 w-4 shrink-0" />
                <span className="truncate">Ver meus projetos</span>
              </Button>
              <button
                type="button"
                onClick={() => setInternalView("workspace")}
                className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                <Library className="h-4 w-4 shrink-0" />
                <span className="truncate">Workspace</span>
              </button>
              <Link
                to="/dominios"
                className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                <Globe className="h-4 w-4 shrink-0" />
                <span className="truncate">Domínios</span>
              </Link>
            </nav>

            <div className="mt-auto pt-6">
              <Link to="/perfil" className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-3 hover:bg-accent">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground text-sm font-bold text-white">{(greeting.data?.name || "?").slice(0, 1).toUpperCase()}</div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-foreground">{greeting.data?.name || "Minha conta"}</div>
                  <div className="truncate text-xs text-muted-foreground">conta Nexora</div>
                </div>
              </Link>
            </div>
          </aside>
        );

        const ChatPanel = (
          <div className="nx-studio-chat relative flex h-full min-h-0 flex-col overflow-hidden">
            <div ref={scrollRef} className="relative flex-1 space-y-5 overflow-y-auto px-5 py-6 min-h-0">
              {messages.length > 0 && (
                <div className="mx-auto w-fit rounded-full border border-border bg-muted/40 px-4 py-1 text-xs text-muted-foreground">Hoje</div>
              )}
              {messages.map((m) => {
                const isUser = m.role === "user";
                const markerAt = isUser ? m.content.indexOf(USER_ASSETS_MARKER) : -1;
                const shownText = markerAt >= 0 ? m.content.slice(0, markerAt).trim() : m.content;
                const inlineUrls =
                  markerAt >= 0 ? extractUserAssetUrls(m.content) : [];
                const thumbs = inlineUrls.length ? inlineUrls : (sentThumbs[m.content.trim()] ?? []);
                const qSteps = !isUser && html && !sending && /\?|Opções:|Cole a chave|chave de API|token de acesso|Envie: /i.test(shownText) ? parseQuestions(shownText) : [];
                const longUser = isUser && shownText.length > 260;
                return (
                  <div
                    key={m.id}
                    className={`flex gap-3 animate-fade-in ${isUser ? "justify-end" : "justify-start"}`}
                  >
                    {!isUser && (
                      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                        <Bot className="h-4 w-4 text-foreground" />
                      </div>
                    )}
                    <div
                      className={`max-w-[80%] rounded-lg px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                        isUser
                          ? "nx-studio-message-user text-foreground"
                          : qSteps.length ? "w-full !p-0 text-muted-foreground" : "nx-studio-message-assistant text-foreground"
                      }`}
                    >
                      {qSteps.length ? null : longUser ? (
                        <details className="group">
                          <summary className="cursor-pointer list-none">
                            <span className="group-open:hidden">{shownText.slice(0, 220).trim()}… <span className="font-semibold underline">ver tudo</span></span>
                            <span className="hidden group-open:inline font-semibold underline">recolher</span>
                          </summary>
                          <div className="mt-2">{shownText}</div>
                        </details>
                      ) : shownText}
                      {qSteps.length ? <QuestionsCard steps={qSteps} onSubmit={(v: string) => void send(v)} /> : null}
                      {thumbs.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {thumbs.map((src) => (
                            <img
                              key={src}
                              src={src}
                              alt="Foto anexada"
                              className="aspect-square h-16 w-16 rounded-md object-cover ring-1 ring-white/30"
                            />
                          ))}
                        </div>
                      )}
                    </div>
                    {isUser && (
                      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-muted/40">
                        <User className="h-4 w-4 text-muted-foreground" />
                      </div>
                    )}
                  </div>
                );
              })}
              {liveTurn && (
                <div className="flex justify-end gap-3 animate-fade-in">
                  <div className="nx-studio-message-user max-w-[85%] rounded-lg px-4 py-3 text-sm leading-relaxed text-foreground whitespace-pre-wrap">
                    {liveTurn.prompt}
                    {liveTurn.images.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {liveTurn.images.map((src) => (
                          <img
                            key={src}
                            src={src}
                            alt="Foto anexada"
                            className="aspect-square h-16 w-16 rounded-md object-cover ring-1 ring-white/30"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-muted/40">
                    <User className="h-4 w-4 text-muted-foreground" />
                  </div>
                </div>

              )}
              {sending && !html && liveTurn ? (
                <div className="flex gap-3 animate-fade-in">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                    <Bot className="h-4 w-4 text-foreground" />
                  </div>
                  <div className="w-full max-w-[80%]">
                    <CreationChecklist prompt={liveTurn.prompt} status={liveTurn.status} />
                  </div>
                </div>
              ) : sending && (
                <div className="flex gap-3 animate-fade-in">
                  <div className="grid h-9 w-9 place-items-center rounded-full bg-primary text-primary-foreground">
                    <Bot className="h-4 w-4 text-foreground" />
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    {liveTurn?.status ?? "Planejando e construindo…"}
                  </div>
                </div>
              )}

              {!sending && !liveTurn && messages.length === 0 && !activeId && (
                <div className="nx-studio-welcome flex min-h-full flex-col items-center justify-center px-4 py-12 text-center">
                  <div className="nx-studio-mark relative grid h-14 w-14 place-items-center rounded-lg font-display text-2xl font-bold">N</div>
                  <div className="relative mt-4 text-xs font-medium text-muted-foreground">Nexora Studio</div>
                  <h2 className="relative mt-6 font-display text-3xl font-semibold leading-tight text-foreground">O que vamos<br />construir <span className="text-primary">hoje?</span></h2>
                  <p className="relative mt-4 max-w-xs text-sm text-muted-foreground">Transforme suas ideias em projetos reais com a Nexora.</p>
                </div>
              )}
              {!sending && messages.length === 0 && hasSystemSpec && (() => {
                const spec = (detail.data?.project as { systemSpec?: Record<string, unknown> } | undefined)?.systemSpec ?? {};
                const bp = (spec as { blueprint?: Record<string, unknown> }).blueprint ?? {};
                const wiz = (spec as { wizard?: Record<string, unknown> }).wizard ?? {};
                const asArr = (v: unknown) => (Array.isArray(v) ? (v as unknown[]).map(String) : []);
                const modules = asArr((bp as { modules?: unknown }).modules);
                const pages = Array.isArray((bp as { pages?: unknown }).pages) ? ((bp as { pages: unknown[] }).pages) : [];
                const dashboards = pages.filter((p) => {
                  const s = (p as { slug?: string; name?: string })?.slug ?? (p as { name?: string })?.name ?? "";
                  return /dashboard|painel/i.test(String(s));
                }).length || 1;
                const profiles = asArr((wiz as { profiles?: unknown }).profiles).length
                  ? asArr((wiz as { profiles?: unknown }).profiles)
                  : asArr((bp as { profiles?: unknown }).profiles);
                const integrations = asArr((wiz as { integrations?: unknown }).integrations);
                const entities = asArr((bp as { entities?: unknown }).entities);
                const cat = String(_sreCategory ?? "").toLowerCase();
                const typeMap: Record<string, string> = {
                  saas: "SaaS", ecommerce: "E-commerce", dashboard: "Dashboard",
                  marketplace: "Marketplace", internal: "Sistema Interno",
                  landing: "Landing Page", website: "Site Institucional",
                };
                const typeLabel = typeMap[cat] || (cat ? cat.charAt(0).toUpperCase() + cat.slice(1) : "Projeto");
                const isSaaS = cat === "saas";
                const isEcom = cat === "ecommerce" || cat === "marketplace";
                const heading = isSaaS
                  ? "Seu SaaS foi criado com sucesso!"
                  : isEcom
                    ? "Sua loja foi criada com sucesso!"
                    : cat === "landing" || cat === "website"
                      ? "Seu site foi criado com sucesso!"
                      : "Seu projeto foi criado com sucesso!";
                const subtitle = isSaaS
                  ? "Seu SaaS foi desenvolvido com êxito e está totalmente estruturado de acordo com as especificações definidas durante a entrevista. Arquitetura, dashboards, módulos, permissões, banco de dados e identidade visual foram preparados e integrados ao projeto."
                  : isEcom
                    ? "Sua loja foi estruturada com catálogo, checkout, integrações de pagamento e painel de gestão prontos para operar."
                    : "Seu projeto foi estruturado com todas as seções, conteúdos e integrações solicitadas — pronto para publicar."
                ;
                const now = new Date();
                const when = now.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" }) +
                  " · " + now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
                const stats: Array<{ label: string; value: string | number; Icon: typeof LayoutDashboard }> = [
                  { label: "Tipo", value: typeLabel, Icon: Sparkles },
                  { label: "Dashboards", value: dashboards, Icon: LayoutDashboard },
                  { label: "Módulos", value: modules.length || pages.length || 1, Icon: Blocks },
                  { label: "Entidades", value: entities.length || Math.max(3, modules.length), Icon: Database },
                  { label: "Perfis", value: profiles.length || 1, Icon: Users },
                  { label: "Integrações", value: integrations.length, Icon: Plug },
                ];
                const focusInput = () => { try { inputRef.current?.focus(); } catch { void 0; } };
                return (
                  <div className="flex gap-3 animate-fade-in">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-muted/40 shadow-[0_0_24px_rgba(16,185,129,0.45)]">
                      <CheckCircle2 className="h-4 w-4 text-foreground" />
                    </div>
                    <div className="w-full max-w-[92%] overflow-hidden rounded-2xl border border-emerald-400/20 bg-muted/40">
                      <div className="relative border-b border-border bg-muted/40 px-5 py-4">
                        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-200/90">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Concluído com sucesso
                        </div>
                        <div className="mt-1.5 text-lg font-semibold leading-tight text-foreground">
                          🎉 {heading}
                        </div>
                        <div className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                          {subtitle}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 px-5 py-4 sm:grid-cols-3">
                        <div className="col-span-2 sm:col-span-3">
                          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Projeto</div>
                          <div className="mt-0.5 truncate text-sm font-semibold text-foreground">{projectLabel}</div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <Clock className="h-3 w-3" /> {when}
                          </div>
                        </div>
                        {stats.map(({ label, value, Icon }) => (
                          <div key={label} className="rounded-lg border border-border bg-muted/40 px-3 py-2">
                            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                              <Icon className="h-3 w-3" /> {label}
                            </div>
                            <div className="mt-0.5 text-sm font-semibold text-foreground">{value}</div>
                          </div>
                        ))}
                      </div>
                      {(modules.length > 0 || integrations.length > 0) && (
                        <div className="border-t border-border px-5 py-3">
                          {modules.length > 0 && (
                            <div className="mb-2">
                              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Funcionalidades implementadas</div>
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {modules.slice(0, 10).map((m) => (
                                  <span key={m} className="rounded-md border border-emerald-400/20 bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-medium text-emerald-100">{m}</span>
                                ))}
                                {modules.length > 10 && (
                                  <span className="rounded-md border border-border bg-muted/40 px-2 py-0.5 text-[10.5px] text-muted-foreground">+{modules.length - 10}</span>
                                )}
                              </div>
                            </div>
                          )}
                          {integrations.length > 0 && (
                            <div>
                              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Integrações preparadas</div>
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {integrations.slice(0, 8).map((i) => (
                                  <span key={i} className="rounded-md border border-border bg-muted px-2 py-0.5 text-[10.5px] font-medium text-foreground">{i}</span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-2 border-t border-border bg-muted/40 p-4 sm:grid-cols-3">
                        <button
                          type="button"
                          onClick={() => { openPreview("user_click_visualize"); openExternalPreview(); }}
                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-muted/40 px-3 text-[12px] font-semibold text-white shadow-[0_0_24px_rgba(16,185,129,0.45)] transition hover:brightness-110"
                        >
                          <Eye className="h-3.5 w-3.5" /> Visualizar Projeto
                        </button>
                        {isSaaS && (
                          <button
                            type="button"
                            onClick={() => { openPreview("user_click_visualize"); openExternalPreview(); }}
                            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-sky-400/30 bg-sky-500/15 px-3 text-[12px] font-semibold text-sky-100 transition hover:bg-sky-500/25"
                          >
                            <LayoutDashboard className="h-3.5 w-3.5" /> Entrar no Dashboard
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={focusInput}
                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border bg-muted/40 px-3 text-[12px] font-semibold text-muted-foreground transition hover:bg-accent"
                        >
                          <PencilLine className="h-3.5 w-3.5" /> Continuar Editando
                        </button>
                        <button
                          type="button"
                          onClick={() => setPublishOpen(true)}
                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border bg-muted px-3 text-[12px] font-semibold text-foreground transition hover:bg-accent"
                        >
                          <Rocket className="h-3.5 w-3.5" /> Publicar Projeto
                        </button>
                        <Link
                          to="/api-keys"
                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border bg-muted/40 px-3 text-[12px] font-semibold text-muted-foreground transition hover:bg-accent"
                        >
                          <Plug className="h-3.5 w-3.5" /> Configurar Integrações
                        </Link>
                        <Link
                          to="/dominios"
                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border bg-muted/40 px-3 text-[12px] font-semibold text-muted-foreground transition hover:bg-accent"
                        >
                          <Globe className="h-3.5 w-3.5" /> Conectar Domínio
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
            {attachments.length > 0 && (
              <div className="relative border-t border-border px-4 pt-2 flex flex-wrap gap-2">
                {attachments.map((file) => (
                  <div
                    key={file.id}
                    className="group relative h-14 w-14 overflow-hidden rounded-lg border border-border bg-muted/40"
                    title={file.name}
                  >
                    {file.url ? (
                      <img src={file.url} alt={file.name} className="h-full w-full object-cover" />
                    ) : (
                      <div className="grid h-full w-full place-items-center px-1 text-center">
                        <Paperclip className="h-4 w-4 text-muted-foreground" />
                        <span className="w-full truncate text-[8px] text-muted-foreground">{file.name}</span>
                      </div>
                    )}
                    <button
                      type="button"
                      aria-label={`Remover ${file.name}`}
                      onClick={() => {
                        if (file.url?.startsWith("blob:")) URL.revokeObjectURL(file.url);
                        setAttachments((current) => current.filter((item) => item.id !== file.id));
                      }}
                      className="absolute right-0.5 top-0.5 grid h-4 w-4 place-items-center rounded-full bg-background/80 text-foreground ring-1 ring-border"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {pendingPublish && (
              <div className="mx-auto mb-2 w-[calc(100%-2rem)] max-w-2xl rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-left">
                <div className="text-[11px] font-semibold text-amber-200">Nova versão pronta</div>
                <p className="mt-0.5 text-[11px] leading-snug text-amber-100/80">
                  {pendingPublish.summary} — publique para quem acessa o link ver a atualização.
                </p>
                <div className="mt-2 flex gap-2">
                  <Button
                    size="sm"
                    className="h-7 rounded-lg px-3 text-[11px]"
                    disabled={publishing}
                    onClick={async () => {
                      if (!activeId) return;
                      setPublishing(true);
                      try {
                        await publishFn({ data: { projectId: activeId, slug: pendingPublish.slug } });
                        await qc.invalidateQueries({ queryKey: ["aib-publication", activeId] });
                        toast.success("Link público atualizado.");
                        setPendingPublish(null);
                      } catch (e) {
                        toast.error((e as Error).message);
                      } finally {
                        setPublishing(false);
                      }
                    }}
                  >
                    {publishing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Publicar atualização"}
                  </Button>
                  <button
                    type="button"
                    onClick={() => setPendingPublish(null)}
                    className="rounded-lg border border-border px-3 text-[11px] text-muted-foreground hover:bg-accent"
                  >
                    Depois
                  </button>
                </div>
              </div>
            )}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const t = input.trim();
                if (!t || sending) return;
                console.log("[ai-builder] Form submitted:", t);
                // Estimativa e confirmação antes de consumir créditos (custo vem do servidor).
                try {
                  const est = await estimateFn({ data: { message: t, hasVersion: !!detail.data?.current?.html, composedApp: html.includes('id="nx-app-composition"') } });
                  if (est && !est.unlimited) {
                    setPendingCredit({ estimate: est as CreditEstimate, text: t });
                    return;
                  }
                } catch { /* estimativa indisponível: o servidor ainda valida a reserva */ }
                await send(t);
              }}
              className="nx-studio-composer relative mx-auto mb-5 mt-2 w-[calc(100%-2rem)] max-w-2xl rounded-lg border p-4 z-10"
            >
              {payCard ? (
                <div className="mb-3 space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-3">
                  <div className="text-sm font-semibold text-foreground">{payCard.title}</div>
                  <p className="text-xs text-muted-foreground">{payCard.help.replace(/\*\*/g, "")}</p>
                  <input
                    type="password"
                    autoComplete="off"
                    value={payCardSecret}
                    onChange={(e) => setPayCardSecret(e.target.value)}
                    placeholder={payCard.fields[0]?.placeholder}
                    aria-label={payCard.fields[0]?.label}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={payCardBusy || payCardSecret.trim().length < 10}
                      onClick={async () => {
                        if (!activeId) return;
                        setPayCardBusy(true);
                        try {
                          const r = await submitCardFn({ data: { projectId: activeId, secret: payCardSecret.trim() } });
                          if (r.ok) {
                            toast.success(r.message);
                            setPayCard(null);
                            setPayCardSecret("");
                            bumpPreview();
                            await qc.invalidateQueries({ queryKey: ["aib-project", activeId] });
                            if (r.publishedSlug) setPendingPublish({ summary: r.message, slug: r.publishedSlug });
                          } else toast.error(r.error);
                        } catch (e) {
                          toast.error((e as Error).message);
                        } finally {
                          setPayCardBusy(false);
                        }
                      }}
                      className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                    >
                      {payCardBusy ? "Validando…" : "Salvar e ativar"}
                    </button>
                    <button type="button" onClick={() => { setPayCard(null); setPayCardSecret(""); }} className="rounded-md border border-border px-3 py-1.5 text-xs text-muted-foreground">
                      Agora não
                    </button>
                  </div>
                </div>
              ) : null}
              {editAsk ? (
                <div className="mb-3 space-y-3 rounded-lg border border-amber-500/25 bg-amber-500/5 p-3">
                  <div className="text-xs font-semibold text-amber-200">{editAsk.question.question}</div>
                  <div className="space-y-1.5">
                    {editAsk.question.options.map((opt) => {
                      const multi = editAsk.question.selection === "multi" && opt.id !== "__other__";
                      const checked = editAsk.picked.includes(opt.id);
                      return (
                        <label
                          key={opt.id}
                          className="flex cursor-pointer items-center gap-2 rounded-md border border-border/60 bg-muted/30 px-2.5 py-1.5 text-[11px] text-foreground hover:bg-accent/40"
                        >
                          <input
                            type={multi ? "checkbox" : "radio"}
                            name="nx-edit-ask"
                            checked={checked}
                            onChange={() => {
                              setEditAsk((s) =>
                                s
                                  ? {
                                      ...s,
                                      specifying: opt.id === "__other__",
                                      picked: multi
                                        ? checked
                                          ? s.picked.filter((p) => p !== opt.id)
                                          : [...s.picked.filter((p) => p !== "__other__"), opt.id]
                                        : [opt.id],
                                    }
                                  : s,
                              );
                            }}
                            className="h-3.5 w-3.5 accent-amber-400"
                          />
                          {opt.label}
                        </label>
                      );
                    })}
                  </div>
                  {editAsk.specifying ? (
                    <input
                      value={editAsk.specify}
                      onChange={(e) => setEditAsk((s) => (s ? { ...s, specify: e.target.value } : s))}
                      placeholder="Descreva exatamente onde ou como você quer fazer a alteração."
                      className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-[11px] outline-none"
                    />
                  ) : null}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={sending || (!editAsk.picked.length && !editAsk.specify.trim())}
                      onClick={async () => {
                        const ask = editAsk;
                        if (!ask || !activeId) return;
                        const realIds = ask.question.options
                          .filter((o) => !o.id.startsWith("__"))
                          .map((o) => o.id);
                        const useAll = ask.picked.includes("__all__");
                        const ids = useAll ? realIds : ask.picked.filter((p) => !p.startsWith("__"));
                        const specify = ask.specify.trim();
                        setEditAsk(null);
                        setSending(true);
                        try {
                          const res = await editSiteChatFn({
                            data: {
                              projectId: activeId,
                              prompt: specify && !ids.length ? `${ask.prompt}\nEspecificação: ${specify}` : ask.prompt,
                              sessionContext: editSessionRef.current,
                              ...(ids.length ? { resolutions: { [ask.question.clause]: ids } } : {}),
                            },
                          });
                          if (res.session) editSessionRef.current = res.session;
                          const again = (res as { questions?: any[] }).questions ?? [];
                          if (again.length) {
                            setEditAsk({
                              prompt: specify && !ids.length ? `${ask.prompt}\nEspecificação: ${specify}` : ask.prompt,
                              question: again[0],
                              picked: [],
                              specify: "",
                              specifying: false,
                            });
                          }
                          if (res.status === "needs_clarification") return;
                          bumpPreview();
                          applyLiveHtml(res);
                          await Promise.all([
                            qc.invalidateQueries({ queryKey: ["aib-project", activeId] }),
                            qc.invalidateQueries({ queryKey: ["ai-builder-project", activeId] }),
                          ]);

                          toast.success(res.summary || "Alteração aplicada.");
                          if (res.publishRequired && res.publishedSlug) {
                            setPendingPublish({
                              summary: res.summary || "Alteração aplicada.",
                              slug: res.publishedSlug,
                            });
                          }
                        } catch (e) {
                          toast.error((e as Error).message);
                        } finally {
                          setSending(false);
                        }
                      }}
                      className="rounded-full border border-amber-400/30 bg-amber-500/20 px-3 py-1 text-[11px] font-medium text-foreground transition hover:bg-amber-500/40 disabled:opacity-40"
                    >
                      Aplicar
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditAsk(null)}
                      className="rounded-full border border-border bg-muted/40 px-3 py-1 text-[11px] text-muted-foreground hover:bg-accent"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : null}
              {colorAsk ? (
                <ColorPalettePanel
                  disabled={sending}
                  onCombo={async (c) => { if (colorLock.current) return; colorLock.current = true; const ask = colorAsk; setColorAsk(null); try { await runSend(appendPaletteCombo(ask.prompt, c), ask.category, true); } finally { colorLock.current = false; } }}
                  onCustom={async (c, on) => { if (colorLock.current) return; colorLock.current = true; const ask = colorAsk; setColorAsk(null); try { await runSend(appendCustomColors(ask.prompt, c, on), ask.category, true); } finally { colorLock.current = false; } }}
                  onSkip={async () => { if (colorLock.current) return; colorLock.current = true; const ask = colorAsk; setColorAsk(null); try { await runSend(ask.prompt, ask.category, true); } finally { colorLock.current = false; } }}
                />
              ) : null}
              {clarification ? (

                <div className="mb-3 space-y-3 rounded-lg border border-border bg-muted p-3">
                  <div className="text-xs font-semibold text-primary">{clarification.question}</div>
                  <div className="flex flex-wrap gap-2">
                    {clarification.options.map((opt: any) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={async () => {
                          const originalPrompt = clarification.prompt || input;
                          const isUuid = typeof opt.value === "string" && /^[0-9a-f-]{36}$/i.test(opt.value);
                          const context = {
                            missingParameters: clarification.missingParameters ?? [],
                            choice: { id: opt.id, label: opt.label, value: opt.value ?? opt.id },
                          };
                          setClarification(null);
                          setSending(true);
                          try {
                            const orch = await orchestrateEditFn({ data: { projectId: activeId!, prompt: originalPrompt, context, selectedComponentId: isUuid ? opt.value : null } });
                          if (orch.status === "applied" || orch.status === "partial") {
                              toast.success(orch.summary);
                              applyLiveHtml({ renamedTo: typeof (orch as any).renamedTo === "string" ? (orch as any).renamedTo : null });
                              await Promise.all([
                                qc.invalidateQueries({ queryKey: ["aib-project", activeId] }),
                                qc.invalidateQueries({ queryKey: ["my-sites"] }),
                                qc.invalidateQueries({ queryKey: ["ai-builder-project", activeId] }),
                                qc.invalidateQueries({ queryKey: ["builder-pages", activeId] }),
                                qc.invalidateQueries({ queryKey: ["page-components", activeId] }),
                              ]);
                              bumpPreview();
                              setInput("");
                            } else {
                              toast.error(`Não consegui aplicar: ${orch.summary}`);
                            }
                          } catch (e) {
                            toast.error((e as Error).message);
                          } finally {
                            setSending(false);
                          }
                        }}
                        className="rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-medium text-foreground transition hover:bg-accent"
                      >
                        {opt.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setClarification(null)}
                      className="rounded-full border border-border bg-muted/40 px-3 py-1 text-[11px] text-muted-foreground hover:bg-accent"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      const t = input.trim();
                      if (t && !sending) {
                        console.log("[ai-builder] Enter pressed:", t);
                        void send(t);
                      }
                    }
                  }}
                  rows={1}
                  placeholder={html ? "Descreva o que deseja alterar..." : "Descreva o projeto que deseja criar..."}
                  aria-label={html ? "Alterações no projeto" : "Descrição do novo projeto"}
                  className="min-h-14 w-full resize-none bg-transparent text-sm leading-relaxed text-foreground outline-none placeholder:text-muted-foreground"
                />
              )}


              <div className="flex items-center justify-between">
                <div className="relative flex items-center gap-3 text-muted-foreground">
                  <label
                    className="grid h-7 w-7 cursor-pointer place-items-center rounded-md border border-border bg-muted/40 text-muted-foreground transition hover:bg-accent hover:text-foreground"
                    title="Anexar imagens, logos, PDFs, vídeos ou referências"
                  >
                    <Plus className="h-4 w-4" />
                    <input
                      type="file"
                      multiple
                      accept="image/*,application/pdf,video/*"
                      className="hidden"
                      onChange={async (event) => {
                        const files = Array.from(event.target.files ?? []);
                        event.target.value = "";
                        const accepted: Array<{ id: string; name: string; type: string; file: File; url?: string }> = [];
                        for (const file of files) {
                          const isImage = file.type.startsWith("image/");
                          const maxBytes = (isImage ? 15 : 10) * 1024 * 1024;
                          if (file.size > maxBytes) {
                            toast.error(`"${file.name}" excede o limite de ${isImage ? "15 MB para imagens" : "10 MB para arquivos"}.`);
                            continue;
                          }
                          try {
                            const prepared = isImage ? await compressImageFile(file) : file;
                            accepted.push({
                              id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
                              name: prepared.name,
                              type: prepared.type || file.type,
                              file: prepared,
                              url: (prepared.type || file.type).startsWith("image/") ? URL.createObjectURL(prepared) : undefined,
                            });
                          } catch (error) {
                            toast.error((error as Error).message || `Não foi possível anexar "${file.name}".`);
                          }
                        }
                        if (accepted.length) setAttachments((current) => [...current, ...accepted]);
                      }}
                    />
                  </label>
                </div>

                <div className="relative flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMoreOpen((v) => !v)}
                    title="Mais ações do projeto"
                    aria-label="Mais ações do projeto"
                    aria-expanded={moreOpen}
                    className="grid h-7 w-7 place-items-center rounded-md border border-border bg-muted/40 text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>

                  {moreOpen && (
                    <>
                      <div className="fixed inset-0 z-[40]" onClick={() => setMoreOpen(false)} />
                      <div className="glass-panel absolute bottom-11 right-0 z-[50] max-h-[70vh] w-[min(288px,calc(100vw-3rem))] overflow-y-auto rounded-lg p-2">
                        {BUILDER_MENU.map((entry) =>
                          entry.kind === "group" ? (
                            <div
                              key={entry.label}
                              className="mt-1 border-t border-border px-2.5 pb-1 pt-2.5 text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground first:mt-0 first:border-t-0"
                            >
                              {entry.label}
                            </div>
                          ) : (
                            <button
                              key={entry.label}
                              type="button"
                              onClick={() => { setMoreOpen(false); runMenuAction(entry.action); }}
                              className="group flex w-full items-center gap-3 rounded-md px-2.5 py-1.5 text-left transition hover:bg-accent"
                            >
                              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-border bg-background"><entry.Icon className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground" /></span>
                              <span className="min-w-0"><span className="block text-[13px] font-medium text-foreground">{entry.label}</span>{entry.hint && <span className="block truncate text-[11px] text-muted-foreground">{entry.hint}</span>}</span>
                            </button>
                          ),
                        )}
                      </div>
                    </>
                  )}
                <Button 
                  type="submit" 
                  size="icon"
                  variant="premium"
                  aria-label="Enviar mensagem"
                  disabled={sending || !input.trim()}
                  className="h-9 w-9 rounded-lg relative z-[30]"
                >
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4 pointer-events-none" />}
                </Button>
                </div>
              </div>
            </form>
          </div>
        );

        const PreviewPanel = (
          <aside className="nx-studio-preview flex h-full min-h-0 flex-col overflow-hidden text-foreground p-2 sm:p-3">
            <section className="flex min-h-0 flex-1 flex-col">

              <div className="mb-3 hidden min-h-9 items-center gap-2 lg:flex">
                <Eye className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs font-medium">Prévia</span>
                <div className="ml-auto flex items-center gap-1 rounded-lg border border-border bg-background/60 p-1">
                  {(Object.keys(VIEWPORTS) as DeviceKey[]).map((key) => {
                    const Icon = VIEWPORTS[key].icon;
                    return <Button key={key} variant={device === key ? "secondary" : "ghost"} size="icon-sm" className="h-7 w-7" onClick={() => setDevice(key)} aria-label={`Prévia ${VIEWPORTS[key].label}`} aria-pressed={device === key} title={VIEWPORTS[key].label}><Icon className="h-3.5 w-3.5" /></Button>;
                  })}
                </div>
                <Button size="icon-sm" variant="ghost" onClick={bumpPreview} aria-label="Atualizar prévia" title="Atualizar prévia"><RefreshCw className="h-4 w-4" /></Button>
              </div>
              {isCompiledSaas && <PreviewAddressBar html={previewHtml} baseUrl={v2FrameSrc} frameRef={iframeRef} />}
              <div className={`nx-studio-canvas min-h-0 flex-1 overflow-auto bg-background text-center rounded-lg border border-border ${hasSystemSpec || html ? "" : "grid place-items-center"}`}>
                {hasSystemSpec && activeId && !isV2Html ? (
                  <div className="h-full w-full text-left">
                    <PreviewErrorBoundary key={previewKey}><SystemRenderEngine projectId={activeId} refreshKey={previewKey} /></PreviewErrorBoundary>
                  </div>
                ) : html ? (
                  <iframe
                    key={previewKey}
                    ref={iframeRef}
                    title="site"
                    {...(v2FrameSrc ? { src: v2FrameSrc } : { srcDoc: previewHtml })}
                    style={{ width: vps.w, maxWidth: "100%", height: "100%" }}
                    className={`mx-auto block w-full bg-background transition ${editMode ? "ring-2 ring-primary/60" : ""}`}
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                  />
                ) : (
                  <div className="px-6 text-center">
                    <LayoutTemplate className="mx-auto mb-4 h-7 w-7 text-muted-foreground/60" />
                    <div className="font-display text-lg font-medium text-foreground">Seu próximo projeto</div>
                    <div className="mt-2 text-xs text-muted-foreground">Aguardando sua ideia</div>
                  </div>
                )}
              </div>
              {hasSystemSpec && (
                <button
                  type="button"
                  onClick={() => setInternalView("editor")}
                  className="mt-3 w-full shrink-0 rounded-lg bg-primary text-primary-foreground px-3 py-2 text-xs font-semibold text-white hover:opacity-90"
                >
                  Abrir projeto completo
                </button>
              )}
            </section>
          </aside>
        );


        return (
          <>
            <div className="flex h-full min-h-0 bg-background">
              <div className="hidden w-[248px] shrink-0 lg:block">{BuilderSidebar}</div>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className={`nx-studio-topbar relative h-14 shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 lg:grid lg:h-16 lg:border-b lg:border-border lg:bg-background/95 lg:backdrop-blur-xl sm:gap-3 sm:px-4 lg:px-5 ${mobilePane === 2 && !internalView ? "hidden" : "grid"}`}>
                  <div className="pointer-events-none absolute inset-y-0 left-14 right-14 flex items-center justify-center sm:hidden">
                    <span className="truncate text-sm font-semibold text-foreground">{projectLabel}</span>
                  </div>
                  <div className="flex min-w-0 items-center gap-2 sm:gap-4">

                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-9 w-9 shrink-0 text-muted-foreground hover:bg-accent hover:text-foreground lg:hidden"
                      onClick={() => setMenuOpen(true)}
                      aria-label="Abrir menu do criador"
                    >
                      <Menu className="h-4 w-4" />
                    </Button>
                    <button
                      type="button"
                      onClick={() => setInternalView("projetos")}
                      className="hidden items-center gap-2 text-xs font-medium text-muted-foreground transition hover:text-foreground sm:inline-flex"
                    >
                      <span className="text-lg leading-none">‹</span> Voltar ao painel
                    </button>
                    <div className="hidden min-w-0 sm:block sm:border-l sm:border-border sm:pl-4">
                      <div className="text-[10px] font-medium text-muted-foreground">Projeto atual</div>
                      <div className="truncate text-sm font-semibold text-foreground">{projectLabel}</div>
                    </div>
                    {activeId && <Badge variant="outline" className="hidden gap-1.5 border-border bg-secondary/50 text-[10px] text-muted-foreground sm:inline-flex"><span className="h-1.5 w-1.5 rounded-full bg-primary" />{publishedSlug ? "Publicado" : "Rascunho"}</Badge>}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 text-muted-foreground sm:gap-3">
                    <Button
                      variant="premium"
                      size="sm"
                      onClick={() => {
                        setSlugInput((detail.data?.project?.name || "meu-site").toString().toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/^-+|-+$/g, "").slice(0, 40));
                        setPublishOpen(true);
                      }}
                      className="h-9 shrink-0 gap-1.5 px-2.5 sm:px-3"
                      aria-label="Publicar site"
                    >
                      <Globe className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Publicar</span>
                    </Button>
                    <Button variant="outline" size="icon-sm"
                      onClick={resetToNewSite}
                      title="Criar Novo Projeto"
                      className="hidden h-9 w-9 shrink-0 sm:inline-flex"
                      aria-label="Criar Novo Projeto"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                    <button type="button" onClick={() => setInternalView("conectores")} className="hidden h-9 w-9 shrink-0 place-items-center rounded-full border border-border bg-muted/40 hover:bg-accent sm:grid" aria-label="Extensões do projeto">
                      <Blocks className="h-4 w-4" />
                    </button>
                  </div>

                </div>
                <nav aria-label="Ferramentas do projeto" className={`nx-studio-tools shrink-0 items-center gap-1 overflow-x-auto border-b border-border px-3 py-2 ${activeId || internalView ? "flex" : "hidden"} ${mobilePane === 2 && !internalView ? "max-lg:hidden" : ""}`}>
                  <Button size="sm" variant={!internalView ? "secondary" : "ghost"} onClick={() => setInternalView(null)} aria-pressed={!internalView} className="shrink-0 gap-2"><MessageSquare className="h-3.5 w-3.5" /><span>Chat</span></Button>
                  <span className="mx-1 h-5 w-px shrink-0 bg-border" />
                  {BUILDER_MENU.flatMap((entry) => {
                    if (entry.kind !== "item" || (entry.action.type !== "view" && entry.action.type !== "console")) return [];
                    const active = entry.action.type === "view" ? internalView === entry.action.view : internalView === "console";
                    return [<Button key={entry.label} variant={active ? "secondary" : "ghost"} size="icon-sm" className="shrink-0" onClick={() => runMenuAction(entry.action)} title={entry.label} aria-label={entry.label} aria-pressed={active}><entry.Icon className="h-4 w-4" /></Button>];
                  })}
                </nav>
                <div className={`min-h-0 flex-1 ${internalView && activeId && hasContent && internalView !== "projetos" && internalView !== "workspace" ? "lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : ""}`}>
              {internalView ? (
                <div className="nx-studio-panel h-full min-w-0 overflow-y-auto bg-background text-foreground">
                  <div className="nx-studio-panel-header sticky top-0 z-30 flex min-h-12 items-center gap-3 border-b border-border px-4 py-2 text-xs text-muted-foreground">
                    <button type="button" onClick={() => setInternalView(null)} className="flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1.5 font-medium text-foreground shadow-sm hover:bg-accent">
                      <ArrowLeft className="h-3.5 w-3.5" /> Voltar ao chat
                    </button>

                    <span className="min-w-0 truncate font-semibold text-muted-foreground">
                      <span className="text-muted-foreground">{projectLabel}</span><span className="mx-1.5 text-border">/</span><span className="text-foreground">{({ console: "Configurações", codigo: "Código", workspace: "Workspace", projetos: "Projetos", conectores: "Conectores", dominios: "Domínios", analytics: "Análises", editor: "Editor do site", paginas: "Páginas", estilos: "Estilos", midia: "Mídia", seo: "SEO" } as Record<string, string>)[internalView] ?? internalView}</span>
                    </span>
                  </div>
                  {internalView === "console" && activeId && (
                    <ProjectConsoleView key={consoleTab} projectId={activeId} initialTab={consoleTab} className="pb-6 px-4 pt-4" />
                  )}
                  {internalView === "codigo" && <><div className="px-4 pt-4"><AreaBanner area="codigo" /></div>{html && <div className="mb-3 flex flex-wrap justify-end gap-2"><SoftwarePreview html={html} brand={detail.data?.project?.name ?? "Projeto"} projectId={activeId} /><button type="button" onClick={exportZip} className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted">Baixar código (.zip)</button></div>}<ProjectCodeView projectId={activeId} /></>}
                  {internalView === "workspace" && <WorkspaceScreen className="px-4 pb-6 pt-4" />}
                  {internalView === "projetos" && (
                    <ProjetosModule
                      onNewProject={resetToNewSite}
                      onOpenProject={(id) => {
                        setActiveId(id);
                        setInternalView(null);
                        setMenuOpen(false);
                        setMobilePane(1);
                      }}
                    />
                  )}


                  {internalView === "conectores" && <div className="px-4 pt-4"><AreaBanner area="conectores" /></div>}
                  {internalView === "conectores" && <ConfiguracoesModule projectId={activeId} />}
                  {internalView === "dominios" && <div className="space-y-4 px-4 pt-4"><AreaBanner area="dominios" /><DominiosModule /></div>}
                  {internalView === "analytics" && <div className="space-y-4 px-4 pt-4"><AreaBanner area="analises" /><RelatoriosModule /></div>}
                  {(internalView === "editor" || internalView === "paginas" || internalView === "estilos" || internalView === "midia" || internalView === "seo") && (
                    <SiteWorkspace
                      projectId={activeId}
                      initialTab={internalView}
                      initialSystemTab={internalView === "editor" ? "codigo" : "preview"}
                      onMissingProject={() => setInternalView("projetos")}
                    />
                  )}
                </div>
              ) : (
                <>
              {/* Desktop: chat à esquerda + preview à direita, com divisor arrastável (estilo Lovable) */}
              {isDesktop ? (
                <div className="h-full">
                  <div ref={workspaceRef} className="h-full w-full min-w-0 overflow-hidden">
                    <ResizablePanelGroup orientation="horizontal" className="h-full w-full">
                      <ResizablePanel defaultSize="38%" minSize="25%" maxSize="65%" className="min-w-0">
                        {ChatPanel}
                      </ResizablePanel>
                      <ResizableHandle withHandle className="w-1.5 bg-border/40 hover:bg-primary/40 transition-colors" />
                      <ResizablePanel minSize="30%" className="min-w-0">
                        {PreviewPanel}
                      </ResizablePanel>
                    </ResizablePanelGroup>
                  </div>
                </div>
              ) : (
                <div className="relative h-full min-h-0">
                  <MobileSwipePanes
                    pane={mobilePane}
                    canOpenPreview={hasContent}
                    onChange={(p) => { if (p === 2) { markHintSeen(window.localStorage, activeId); setSwipeHint(false); openPreview("user_click_visualize"); } else setMobilePane(1); }}
                    chat={ChatPanel}
                    preview={PreviewPanel}
                  />
                  {swipeHint && mobilePane === 1 && (
                    <div className="pointer-events-none absolute inset-x-0 top-2 z-30 flex justify-center px-4 motion-safe:animate-in motion-safe:fade-in">
                      <div className="flex items-center gap-2 rounded-full border border-border bg-card/90 px-3 py-1.5 text-[11px] font-medium text-foreground shadow-lg backdrop-blur">
                        <span>Arraste para a direita para ver como seu projeto ficou.</span>
                        <span className="flex text-primary motion-safe:animate-pulse" aria-hidden>
                          <SwipeChevron className="h-3.5 w-3.5" /><SwipeChevron className="-ml-2 h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}
              </>
              )}
              {isDesktop && internalView && activeId && hasContent && internalView !== "projetos" && internalView !== "workspace" && <div className="hidden min-h-0 min-w-0 overflow-hidden border-l border-border lg:block">{PreviewPanel}</div>}
                </div>
              </div>
            </div>
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetContent
                side="left"
                className="nx-studio flex w-[min(92vw,380px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[380px]"
              >
                <div className="relative overflow-hidden border-b border-border/40 p-4 pr-12">
                  <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full opacity-40" preserveAspectRatio="none">
                    <defs><pattern id="nxgrid" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0V18" fill="none" stroke="currentColor" strokeOpacity=".12" /></pattern></defs>
                    <rect width="100%" height="100%" fill="url(#nxgrid)" className="text-foreground" />
                  </svg>
                  <SheetTitle className="relative flex items-center gap-2 text-base">
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-linear-to-br from-primary to-primary/60 text-lg font-black text-primary-foreground">N</span> Nexora Studio
                  </SheetTitle>
                  <SheetDescription className="relative mt-1 pl-11 text-xs">
                    Seus projetos, créditos e workspace.
                  </SheetDescription>
                </div>
                <div
                  className="min-h-0 flex-1"
                  onClickCapture={(e) => {
                    const el = (e.target as HTMLElement).closest("a,button");
                    if (el) setMenuOpen(false);
                  }}
                >
                  {BuilderSidebar}
                </div>
              </SheetContent>
            </Sheet>
          </>
        );
      })()}

      {publishOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto overflow-x-hidden"
          onClick={() => setPublishOpen(false)}
        >
          <Card className="glass-panel w-full max-w-md max-w-[calc(100vw-2rem)] rounded-lg p-5 space-y-4 overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <AreaBanner area="publicar" compact />
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 rounded-lg bg-muted/40 grid place-items-center">
                <Globe className="h-4 w-4 text-foreground" />
              </div>
              <div>
                <div className="font-semibold text-sm">Publicar site</div>
                <div className="text-xs text-muted-foreground">
                  Disponibilize seu site em uma URL Nexora
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-muted-foreground">Imagem de capa</label>
                <span className="text-[10px] text-muted-foreground">1920×1080 · JPG/PNG/WebP</span>
              </div>
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) void handleCoverFile(f);
                }}
                className="block aspect-video w-full overflow-hidden rounded-lg border border-dashed border-border/60 bg-muted/30 cursor-pointer hover:border-emerald-500/60 transition relative"
              >
                {coverUrl ? (
                  <img src={coverUrl} alt="Capa" className="h-full w-full object-cover" />
                ) : (
                  <div className="grid h-full w-full place-items-center text-[11px] text-muted-foreground p-2 text-center">
                    Arraste uma imagem ou clique para enviar.<br />Se vazio, geramos uma capa automática ao publicar.
                  </div>
                )}
                {coverBusy && (
                  <div className="absolute inset-0 grid place-items-center bg-black/50">
                    <Loader2 className="h-4 w-4 animate-spin text-foreground" />
                  </div>
                )}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleCoverFile(f);
                    e.target.value = "";
                  }}
                />
              </label>
              <div className="flex gap-1.5 flex-wrap">
                <Button type="button" size="sm" variant="outline" className="h-7 text-[11px]" onClick={handleCoverAuto} disabled={coverBusy}>
                  Usar automática
                </Button>
                {coverUrl && (
                  <Button type="button" size="sm" variant="ghost" className="h-7 text-[11px] text-rose-400" onClick={handleCoverRemove} disabled={coverBusy}>
                    Remover
                  </Button>
                )}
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
                <p className="text-[10px] text-muted-foreground break-all">
                  Endereço público do site: {publicUrl.replace(/^https?:\/\//, "")}. O link acima é o endereço real publicado na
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
                <Link to="/dominios" className="text-primary underline">
                  Meus Domínios
                </Link>
                .
              </p>
            </div>

            <div className="flex gap-2 pt-1 flex-wrap">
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
                variant="outline"
                size="sm"
                onClick={() => { setPublishOpen(false); openPreview("user_click_publish_preview"); openExternalPreview(); }}
                className="gap-1 border-sky-400/40 text-sky-300 hover:bg-sky-500/10"
              >
                <Eye className="h-3.5 w-3.5" /> Visualizar
              </Button>
              <Button
                size="sm"
                onClick={handlePublish}
                disabled={publishing || !slugInput.trim()}
                className="bg-muted/40"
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
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 backdrop-blur-md p-4"
          onClick={() => setHealthOpen(false)}
        >
          <Card
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-5 border-border bg-card text-foreground"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-4">
              <div
                className={`relative h-20 w-20 shrink-0 rounded-2xl grid place-items-center transition-all ${audit.score === 100 ? "bg-emerald-500/20 ring-2 ring-emerald-400/60 animate-pulse" : audit.score >= 80 ? "bg-emerald-500/15" : audit.score >= 50 ? "bg-amber-500/15" : "bg-rose-500/15"}`}
                style={{ background: `conic-gradient(${audit.score >= 80 ? "#10b981" : audit.score >= 50 ? "#f59e0b" : "#f43f5e"} ${audit.score * 3.6}deg, rgba(255,255,255,0.08) 0)` }}
              >
                <div className="grid h-[68px] w-[68px] place-items-center rounded-2xl bg-card">
                  <div className="text-center">
                    <div className="text-2xl font-extrabold leading-none">{audit.score}</div>
                    <div className="text-[9px] uppercase tracking-wider text-muted-foreground">/100</div>
                  </div>
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs uppercase tracking-wider text-primary font-semibold">Saúde do Site</div>
                <div className="text-lg font-bold mt-0.5">
                  {audit.score === 100 ? "🎉 Perfeito!" : audit.score >= 80 ? "Muito bom" : audit.score >= 50 ? "Precisa de ajustes" : "Atenção necessária"}
                </div>
                <div className="text-xs text-muted-foreground">{audit.passed} de {audit.total} verificações OK</div>
              </div>
              <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-muted-foreground" onClick={() => setHealthOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            {fixRunning && (
              <div className="rounded-xl border border-border bg-muted/40 p-3 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Corrigindo automaticamente... {fixProgress}%
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/40">
                  <div className="h-full rounded-full bg-primary text-primary-foreground transition-all duration-300" style={{ width: `${fixProgress}%` }} />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              {audit.categories.map((cat) => {
                const labels: Record<string, { name: string; icon: string }> = {
                  seo: { name: "SEO", icon: "🔍" },
                  performance: { name: "Performance", icon: "⚡" },
                  sharing: { name: "Compartilhamento", icon: "📤" },
                  accessibility: { name: "Acessibilidade", icon: "♿" },
                };
                const meta = labels[cat.category];
                const tone = cat.score === 100 ? "from-emerald-500 to-teal-400" : cat.score >= 70 ? "from-amber-500 to-orange-400" : "from-rose-500 to-pink-400";
                return (
                  <div key={cat.category} className="rounded-xl border border-border bg-muted/40 p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-muted-foreground">{meta.icon} {meta.name}</span>
                      <span className="font-bold text-foreground">{cat.score}</span>
                    </div>
                    <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted/40">
                      <div className={`h-full rounded-full bg-gradient-to-r ${tone} transition-all duration-500`} style={{ width: `${cat.score}%` }} />
                    </div>
                    <div className="mt-1 text-[10px] text-muted-foreground">{cat.passed}/{cat.total} OK</div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
              {audit.checks.map((c) => (
                <div key={c.id} className="flex items-center gap-2 text-xs">
                  <div className={`h-4 w-4 rounded-full grid place-items-center shrink-0 ${c.ok ? "bg-emerald-500/25 text-emerald-300" : "bg-rose-500/25 text-rose-300"}`}>
                    {c.ok ? <Check className="h-2.5 w-2.5" /> : <X className="h-2.5 w-2.5" />}
                  </div>
                  <span className={c.ok ? "text-muted-foreground" : "text-muted-foreground"}>{c.label}</span>
                </div>
              ))}
            </div>

            {fixReport && (
              <div className="rounded-xl border border-transparent bg-emerald-500/10 p-3 space-y-2 text-xs">
                <div className="font-semibold text-emerald-200">Relatório de melhorias</div>
                <div className="text-muted-foreground">Pontuação: <b className="text-foreground">{fixReport.before}</b> → <b className="text-emerald-300">{fixReport.after}</b>/100</div>
                {fixReport.applied.length > 0 ? (
                  <ul className="space-y-0.5 text-muted-foreground list-disc list-inside max-h-32 overflow-y-auto">
                    {fixReport.applied.map((a, i) => <li key={i}>{a}</li>)}
                  </ul>
                ) : (
                  <div className="text-muted-foreground">Nenhuma alteração necessária — site já está otimizado.</div>
                )}
              </div>
            )}

            {audit.score < 100 && (
              <Button
                size="sm"
                onClick={handleAutoFix}
                disabled={fixRunning}
                className="w-full gap-2 bg-primary text-primary-foreground hover:opacity-90"
              >
                {fixRunning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                {fixRunning ? "Corrigindo..." : "Corrigir com IA"}
              </Button>
            )}
          </Card>
        </div>
      )}

      {previewOpen && (html || (hasSystemSpec && activeId)) && (
        <div className="fixed inset-0 z-[60] bg-background backdrop-blur-md flex flex-col">
          <div className="flex flex-wrap items-center gap-2 border-b border-border bg-card px-3 py-2 pr-14 sm:px-4 sm:py-2.5">
            <Eye className="h-4 w-4 shrink-0 text-sky-300" />
            <div className="text-sm font-semibold text-foreground">Pré-visualização</div>
            <Badge variant="outline" className="hidden border-emerald-400/40 text-emerald-300 text-[10px] sm:inline-flex">Sem publicar</Badge>
            <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-0.5">
              {([
                { k: "mobile" as DeviceKey, Icon: Smartphone, label: "Celular" },
                { k: "desktop" as DeviceKey, Icon: Monitor, label: "Computador" },
              ]).map(({ k, Icon, label }) => (
                <button
                  key={k}
                  onClick={() => setPreviewDevice(k)}
                  className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs transition ${previewDevice === k ? "bg-primary/20 text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  <Icon className="h-3.5 w-3.5" /> {label}
                </button>
              ))}
            </div>
            <div className="ml-auto flex items-center gap-1.5">
              <Button size="sm" variant="ghost" className="text-muted-foreground hover:text-foreground" onClick={() => bumpPreview()}>
                <RefreshCw className="h-3.5 w-3.5 sm:mr-1" /> <span className="hidden sm:inline">Atualizar</span>
              </Button>
              {publishedSlug && (
                <Button size="sm" variant="outline" asChild className="hidden border-emerald-400/40 text-emerald-300 sm:inline-flex">
                  <a href={publicUrl} target="_blank" rel="noopener">
                    <ExternalLink className="h-3.5 w-3.5 mr-1" /> Versão publicada
                  </a>
                </Button>
              )}
            </div>
          </div>
          {isCompiledSaas && <div className="px-3 pt-2 sm:px-4"><PreviewAddressBar html={previewHtml} baseUrl={v2FrameSrc} frameRef={fullPreviewFrameRef} /></div>}
          <div ref={previewStageRef} className="relative min-h-0 flex-1 overflow-hidden bg-card">
            {(() => {
              const targetWidth = previewDevice === "desktop" ? 1280 : Number(String(VIEWPORTS[previewDevice].w).replace(/\D/g, "")) || 390;
              const stageW = previewStage.w || targetWidth;
              const stageH = previewStage.h || 720;
              const scale = stageW < targetWidth ? stageW / targetWidth : 1;
              const offsetX = scale === 1 ? Math.max(0, (stageW - targetWidth) / 2) : 0;
              return (
                <div
                  className="absolute top-0 left-0 origin-top-left transition-all"
                  style={{
                    width: targetWidth,
                    height: stageH / scale,
                    transform: `translateX(${offsetX}px) scale(${scale})`,
                  }}
                >
                  {hasSystemSpec && activeId && !isV2Html ? (
                    <div className="h-full w-full overflow-auto bg-background text-left">
                      <PreviewErrorBoundary key={previewKey}>
                        <SystemRenderEngine projectId={activeId} refreshKey={previewKey} />
                      </PreviewErrorBoundary>
                    </div>
                  ) : html ? (
                    <iframe
                      key={previewKey}
                      ref={fullPreviewFrameRef}
                      title="Pré-visualização completa"
                      {...(v2FrameSrc ? { src: v2FrameSrc } : { srcDoc: previewHtml })}
                      className="block h-full w-full border-0 bg-white"
                      sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                    />
                  ) : (
                    null
                  )}
                </div>
              );
            })()}
          </div>
          <button
            type="button"
            onClick={() => setPreviewOpen(false)}
            aria-label="Fechar pré-visualização"
            className="fixed top-4 right-4 z-[70] inline-flex items-center gap-2 rounded-full bg-muted/40 px-4 py-2 text-sm font-semibold text-foreground backdrop-blur-md ring-1 ring-white/20 shadow-lg hover:bg-accent transition"
          >
            <X className="h-4 w-4" /> Fechar
          </button>
        </div>
      )}
      {saasJobId && (
        <SaasJobProgress
          id={saasJobId}
          onDismiss={() => setSaasJobId(null)}
          onDone={async () => {
            await Promise.all([
              qc.invalidateQueries({ queryKey: ["aib-project", activeId] }),
              qc.invalidateQueries({ queryKey: ["my-sites"] }),
            ]);
            bumpPreview();
            setSaasJobId(null);
            toast.success("Seu SaaS está pronto ✨");
          }}
        />
      )}
      {!detectExplicitApplicationIntent(wizardPrompt) && classifyProjectIntent(wizardPrompt) === "saas" ? (
        <SaasDiscoveryWizard
          open={wizardOpen}
          prompt={wizardPrompt}
          loading={sending}
          onClose={() => { tracePreview("SaasDiscoveryWizard:close", { projectId: activeId, mobilePane }); setWizardOpen(false); }}
          onFinish={async (briefing, answers) => {
            tracePreview("SaasDiscoveryWizard:finish", { projectId: activeId, mobilePane });
            setWizardOpen(false);
            // Persiste Documento Mestre ANTES da geração. Fonte oficial da verdade.
            if (activeId) {
              try {
                const res = await saveMasterFn({ data: { projectId: activeId, answers: answers as unknown as Record<string, unknown>, sourcePrompt: wizardPrompt } });
                if (!res.valid) {
                  const msgs = (res.issues ?? []).filter((i) => i.severity === "error").map((i) => `• ${i.message}`).join("\n");
                  alert(`Documento Mestre inválido. Corrija antes de gerar:\n\n${msgs || "Preencha todos os campos obrigatórios."}`);
                  return;
                }
              } catch (e) {
                console.error("[master-document] falha ao salvar", e);
                alert("Não foi possível registrar o Documento Mestre. Tente novamente.");
                return;
              }
            }
            await runSend(`${wizardPrompt}${briefing}`, "saas");
            setWizardPrompt("");
          }}
        />
      ) : (
        <BriefingWizard
          open={wizardOpen}
          prompt={wizardPrompt}
          loading={sending}
          onClose={() => { tracePreview("BriefingWizard:close", { projectId: activeId, mobilePane }); setWizardOpen(false); }}
          onFinish={async (briefing) => {
            tracePreview("BriefingWizard:finish", { projectId: activeId, mobilePane });
            setWizardOpen(false);
            await runSend(`${wizardPrompt}${briefing}`, inferPipelineCategory(wizardPrompt), true);
            setWizardPrompt("");
          }}
        />
      )}
      {categoryGate.open && (
        <div className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm grid place-items-center p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-border bg-card p-6 space-y-4">
            <div>
              <div className="text-lg font-semibold text-foreground">Qual tipo de projeto você quer criar?</div>
              <div className="text-xs text-muted-foreground mt-1">Categoria é obrigatória. A Nexora roteia para o motor correto (Sistema ou Web).</div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {([
                { id: "web", label: "Web / Landing", desc: "Site institucional, landing" },
                { id: "ecommerce", label: "E-commerce", desc: "Loja, carrinho, pedidos" },
                { id: "saas", label: "SaaS", desc: "Auth, planos, dashboards" },
                { id: "dashboard", label: "Dashboard", desc: "Métricas, painéis" },
                { id: "marketplace", label: "Marketplace", desc: "Múltiplos vendedores" },
                { id: "internal", label: "Sistema Interno", desc: "CRM, ERP, gestão" },
              ] as const).map((c) => (
                <button
                  key={c.id}
                  onClick={async () => {
                    const pid = categoryGate.projectId;
                    const prm = categoryGate.prompt;
                    if (!pid) return;
                    try {
                      await setCategoryFn({ data: { id: pid, category: c.id } });
                      await qc.invalidateQueries({ queryKey: ["aib-project", pid] });
                      tracePreview("CategoryGate:close", { reason: "selected", category: c.id, projectId: pid, mobilePane });
                      setCategoryGate({ open: false, prompt: "", projectId: null });
                      // re-disparar geração agora que categoria está salva
                      setTimeout(() => runSend(prm, c.id), 50);
                    } catch (e) {
                      toast.error((e as Error).message);
                    }
                  }}
                  className="text-left rounded-xl border border-border bg-muted/40 p-3 hover:border-foreground/20 hover:bg-accent transition"
                >
                  <div className="text-sm font-semibold text-foreground">{c.label}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">{c.desc}</div>
                  {isSystemCategory(c.id) && (
                    <div className="mt-2 inline-flex items-center rounded-full bg-muted text-foreground px-2 py-0.5 text-[10px] font-medium">SYSTEM-FIRST</div>
                  )}
                </button>
              ))}
            </div>
            <div className="flex justify-end">
              <Button variant="ghost" size="sm" onClick={() => { tracePreview("CategoryGate:close", { reason: "cancel", projectId: categoryGate.projectId, mobilePane }); setCategoryGate({ open: false, prompt: "", projectId: null }); }}>
                Cancelar
              </Button>
            </div>
          </div>
        </div>
      )}
      {pendingEdit && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-amber-400">Confirmar alteração de dados</div>
            <div className="text-sm text-muted-foreground">{pendingEdit.plan.summary}</div>
            <div className="mt-2 text-xs text-muted-foreground">Escopo: {pendingEdit.plan.scope} · {pendingEdit.plan.ops.length} operação(ões)</div>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={async () => {
                  await discardEditFn({ data: { pendingId: pendingEdit.id } });
                  setPendingEdit(null);
                  toast.info("Alteração descartada.");
                }}
              >
                Descartar
              </Button>
              <Button
                size="sm"
                onClick={async () => {
                  try {
                    const r = await confirmEditFn({ data: { pendingId: pendingEdit.id } });
                    toast.success(r.plan.summary);
                    setPendingEdit(null);
                    await qc.invalidateQueries({ queryKey: ["aib-project", activeId] });
                  } catch (e) {
                    toast.error((e as Error).message);
                  }
                }}
              >
                Aplicar
              </Button>
            </div>
          </div>
        </div>
      )}
        </>
      <CreditConfirmDialog
        estimate={pendingCredit?.estimate ?? null}
        onCancel={() => setPendingCredit(null)}
        onConfirm={() => {
          const text = pendingCredit?.text ?? "";
          setPendingCredit(null);
          if (text) void send(text);
        }}
      />
    </div>
  );
}

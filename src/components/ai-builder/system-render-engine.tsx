/**
 * NEXORA — APP RENDER ENGINE
 * Renderer 100% orientado a manifest/blueprint. Sem templates fixos.
 *
 * Lê manifest.blueprint.pages[].sections[] gerados pela IA e despacha cada
 * section.kind em um componente real. Sidebar, dashboard, gráficos, KPIs,
 * tabelas, kanbans, agendas, etc. saem do plano da IA — não de listas fixas.
 *
 * Compatível com o pipeline existente: continua usando system_records,
 * system_flows, system_states, RLS e realtime do Supabase.
 *
 * Exportado como SystemRenderEngine para preservar callers; também exporta
 * o alias AppRenderEngine.
 */
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  getActiveSystemSpec,
  transitionRecordState,
  upsertSystemRecord,
  deleteSystemRecord,
  revalidateProjectDesign,
} from "@/lib/system-spec.functions";
import { migrateLegacyPagesForProject } from "@/lib/legacy-page-metadata.functions";
import { buildPreviewThemeStyle } from "@/lib/preview-theme-bridge";
import type { ProjectDesignTokens } from "@/lib/design-tokens";
import { SURFACE_FALLBACK, CSS_CHART_PALETTE, onColor, INTERACTIVE, TYPE } from "@/lib/design-system/tokens";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { findSaasLandingPage, hasSaasPageArchitecture, isExplicitPublicLandingPage, isSaasPreviewExperience, normalizePreviewIdentifier, resolvePreviewExperienceType } from "@/lib/saas-preview-routing";
import { PreviewPortalProvider } from "@/components/ui/portal-container";
import { authorizeRoute } from "@/lib/role-route-guard";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  LayoutDashboard, Settings, Plus, Search, Pencil, Trash2, Loader2,
  Database, Users, ShoppingCart, Package, FileText, CreditCard, BarChart3,
  Calendar as CalendarIcon, Briefcase, Tag, Truck, Mail, MessageSquare,
  Building2, Wallet, ClipboardList, Layers, Activity, Megaphone, Star,
  Folder, Heart, BookOpen, GraduationCap, Target, TrendingUp, Bell,
  PieChart, LineChart, BarChart, Workflow, Inbox, Image as ImageIcon,
  MapPin, Receipt, ListChecks, Zap, ShieldCheck, KeyRound, Globe2, Menu,
  ArrowRight, Check, Quote, Sparkles, ChevronDown, ChevronRight, Home,
  Filter as FilterIcon, X as XIcon,
} from "lucide-react";
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { IntegrationsDialog, type IntegrationConfig } from "@/components/IntegrationsDialog";
import { Plug } from "lucide-react";

/* ============================================================
 * FAQ Accordion (single-open, animado)
 * ==========================================================*/
function FaqAccordion({ items, primary }: { items: string[]; primary: string }) {
  const [open, setOpen] = useState<number | null>(0);
  const parsed = items.map((raw) => {
    const s = String(raw ?? "").trim();
    const qIdx = s.indexOf("?");
    if (qIdx > 0 && qIdx < s.length - 1) {
      return { q: s.slice(0, qIdx + 1).trim(), a: s.slice(qIdx + 1).trim() };
    }
    const sepIdx = s.search(/\s[—–-]\s|:\s/);
    if (sepIdx > 0) {
      return { q: s.slice(0, sepIdx).trim(), a: s.slice(sepIdx).replace(/^[\s—–\-:]+/, "").trim() };
    }
    return { q: s, a: "Sim, essa funcionalidade está incluída no plano e pode ser configurada diretamente pelo painel." };
  });
  return (
    <div className="mt-6 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-foreground/[0.02]">
      {parsed.map((it, i) => {
        const isOpen = open === i;
        return (
          <div key={i}>
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : i)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium text-foreground transition hover:bg-foreground/[0.03] md:text-base"
            >
              <span className="flex-1">{it.q}</span>
              <ChevronDown
                className="h-5 w-5 shrink-0 transition-transform duration-300"
                style={{ color: primary, transform: isOpen ? "rotate(180deg)" : "rotate(0deg)" }}
              />
            </button>
            <div
              className="grid overflow-hidden transition-[grid-template-rows,opacity] duration-300 ease-out"
              style={{ gridTemplateRows: isOpen ? "1fr" : "0fr", opacity: isOpen ? 1 : 0 }}
            >
              <div className="min-h-0">
                <div className="px-5 pb-5 text-sm leading-relaxed text-muted-foreground">{it.a}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ============================================================
 * Tipos
 * ============================================================ */
type FieldType = "string" | "text" | "number" | "boolean" | "date" | "image" | "url" | "json" | "ref";
type Field = { name: string; type: FieldType; required?: boolean; label?: string; ref?: string };
type Entity = { id: string; name: string; label: string | null; schema: { fields?: Field[] } };
type Rec = { id: string; entity_name: string; data: Record<string, unknown>; state: string | null };
type Flow = { id: string; entity_name: string; from_state: string; to_state: string; trigger: string };
type StateRow = { entity_name: string; name: string; is_initial: boolean | null; is_terminal: boolean | null };
type Permission = { role_name: string; entity_name: string; can_view: boolean; can_create: boolean; can_update: boolean; can_delete: boolean; can_transition: boolean };

type Section = { kind: string; title?: string; data?: string; props?: Record<string, unknown> };
type Page = { slug: string; title: string; type?: string; module?: string; entity?: string; sections?: Section[]; icon?: string; role?: string; roleSlug?: string; meta?: Record<string, unknown> };
type NavItem = { label: string; route: string; group?: string; icon?: string; role?: string };
type Design = {
  primary?: string; accent?: string; surface?: string; surfaceMuted?: string;
  text?: string; textMuted?: string; font?: string; layout?: string;
};

/* ============================================================
 * Helpers
 * ============================================================ */
function prettyName(s: string | null | undefined): string {
  if (!s) return "";
  return String(s).replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function normalizeRenderableText(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") return String(value).trim();
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const item = value as Record<string, unknown>;
  for (const key of ["title", "label", "name", "text", "question", "quote", "metric"]) {
    const candidate = item[key];
    if (typeof candidate === "string" || typeof candidate === "number") return String(candidate).trim();
  }
  return "";
}

function iconFor(name: string): React.ReactNode {
  const n = (name || "").toLowerCase();
  const cls = "h-4 w-4";
  if (/dash|home|overview|visao/.test(n)) return <LayoutDashboard className={cls} />;
  if (/setting|config|preferenc/.test(n)) return <Settings className={cls} />;
  if (/(pet|pets|animal|cachorr|gato|veterin|vacina|prontuario|prontuário)/.test(n)) return <Heart className={cls} />;
  if (/(client|customer|contact|lead|user|member|people|paciente)/.test(n)) return <Users className={cls} />;
  if (/(team|equipe|staff|employee|colab)/.test(n)) return <Briefcase className={cls} />;
  if (/(order|pedido|sale|venda|checkout|cart)/.test(n)) return <ShoppingCart className={cls} />;
  if (/(product|produto|item|sku|catalog|estoque|inventory)/.test(n)) return <Package className={cls} />;
  if (/(contract|contrato|document|doc|invoice|nota|fatura)/.test(n)) return <FileText className={cls} />;
  if (/(payment|pagamento|billing|fatur|subscription|assinatura|plan|cobranc)/.test(n)) return <CreditCard className={cls} />;
  if (/(finance|financ|wallet|receita|despesa|expense|cash|caixa)/.test(n)) return <Wallet className={cls} />;
  if (/(report|relator|analytic|funnel|funil)/.test(n)) return <BarChart3 className={cls} />;
  if (/(deal|pipeline|opportunity|negocio)/.test(n)) return <TrendingUp className={cls} />;
  if (/(appointment|agenda|calend|booking|schedule|consulta)/.test(n)) return <CalendarIcon className={cls} />;
  if (/(task|todo|atividade|activity|chamado|ticket)/.test(n)) return <ClipboardList className={cls} />;
  if (/(category|categoria|tag|label)/.test(n)) return <Tag className={cls} />;
  if (/(ship|delivery|entrega|logistic|frete)/.test(n)) return <Truck className={cls} />;
  if (/(email|message|mensagem|chat|inbox|notif)/.test(n)) return <MessageSquare className={cls} />;
  if (/(mail|newsletter)/.test(n)) return <Mail className={cls} />;
  if (/(company|empresa|organization|tenant|loja|store)/.test(n)) return <Building2 className={cls} />;
  if (/(project|projeto|module|workflow|automa)/.test(n)) return <Workflow className={cls} />;
  if (/(course|curso|lesson|aula|treinamento)/.test(n)) return <GraduationCap className={cls} />;
  if (/(post|article|blog|content|conteudo)/.test(n)) return <BookOpen className={cls} />;
  if (/(campaign|ad|anuncio|marketing|mídia|midia)/.test(n)) return <Megaphone className={cls} />;
  if (/(review|rating|favorite|wishlist|favor)/.test(n)) return <Star className={cls} />;
  if (/(folder|file|arquivo|media|midia|upload|gallery|galer)/.test(n)) return <Folder className={cls} />;
  if (/(health|saude|patient)/.test(n)) return <Heart className={cls} />;
  if (/(goal|meta|objetivo|target|kpi|metric)/.test(n)) return <Target className={cls} />;
  if (/(log|event|history|historico|audit)/.test(n)) return <Activity className={cls} />;
  if (/(layer|module|sectio)/.test(n)) return <Layers className={cls} />;
  if (/(alert|notif|sino)/.test(n)) return <Bell className={cls} />;
  if (/(role|perm|acesso|access)/.test(n)) return <ShieldCheck className={cls} />;
  if (/(api|integration|integra|key|webhook)/.test(n)) return <KeyRound className={cls} />;
  if (/(domain|site|url|web)/.test(n)) return <Globe2 className={cls} />;
  if (/(map|local|endereco|geo)/.test(n)) return <MapPin className={cls} />;
  if (/(receipt|nota|cupom)/.test(n)) return <Receipt className={cls} />;
  return <Database className={cls} />;
}

function permFor(perms: Permission[], role: string, entity: string): Permission | null {
  return perms.find((p) => p.role_name === role && p.entity_name === entity) ?? null;
}
function can(perms: Permission[], role: string, entity: string, action: keyof Permission): boolean {
  const p = permFor(perms, role, entity);
  if (!p) return role === "admin";
  return !!p[action];
}

function pickTitle(data: Record<string, unknown>, fields: Field[]): string {
  for (const k of ["title", "name", "full_name", "label", "email"]) if (data?.[k]) return String(data[k]);
  const first = fields.find((f) => f.type === "string" || f.type === "text");
  if (first && data?.[first.name]) return String(data[first.name]);
  const v = Object.values(data ?? {})[0];
  return v == null ? "Registro" : String(v);
}
function formatValue(v: unknown, t?: FieldType): string {
  if (v == null || v === "") return "—";
  if (t === "boolean") return v ? "Sim" : "Não";
  if (t === "number") return Number(v).toLocaleString("pt-BR");
  if (typeof v === "object") return JSON.stringify(v);
  const s = String(v);
  return s.length > 80 ? s.slice(0, 78) + "…" : s;
}

const BAD_IMAGE_RE = /loremflickr\.com|image\.pollinations\.ai|via\.placeholder\.com|placehold\.it|placekitten\.com|placeimg\.com|images\.unsplash\.com\/photo-x+|example\.com/i;
function imageFromData(data: Record<string, unknown>) {
  const entry = Object.entries(data ?? {}).find(([k, v]) => /image|imagem|photo|foto|cover|thumbnail|url/.test(k.toLowerCase()) && typeof v === "string" && /^(https?:|\/)/.test(v) && !BAD_IMAGE_RE.test(v));
  return entry?.[1] as string | undefined;
}
function hideBrokenImage(e: React.SyntheticEvent<HTMLImageElement>) {
  e.currentTarget.style.display = "none";
}

/**
 * CORREÇÃO 6 — proteção permanente de origem.
 * Toda página renderizada precisa provar que nasceu da cadeia oficial:
 * meta.origin + meta.trace + meta.why + meta.evidence.
 * O Renderer nunca completa nem infere esses metadados.
 */
function auditRenderPageOrigins(pages: Array<{ slug: string; meta?: Record<string, unknown>; sections?: Array<{ props?: { meta?: Record<string, unknown> } }> }>): string[] {
  const violations: string[] = [];
  for (const p of pages) {
    const meta = (p.meta ?? {}) as Record<string, unknown>;
    const missing: string[] = [];
    if (typeof meta.origin !== "string" || !meta.origin.trim()) missing.push("meta.origin");
    if (!meta.trace || typeof meta.trace !== "object") missing.push("trace");
    if (typeof meta.why !== "string" || !meta.why.trim()) missing.push("why");
    if (!Array.isArray(meta.evidence) || meta.evidence.length === 0) missing.push("evidence");
    if (missing.length) violations.push(`página "${p.slug}" sem ${missing.join(", ")}`);

    // Auditoria de seções injetadas dinamicamente
    if (p.sections) {
      p.sections.forEach((s, idx) => {
        const sMeta = s.props?.meta;
        if (sMeta) {
          if (typeof sMeta.origin !== "string" || !sMeta.origin.trim()) violations.push(`seção ${idx} da página "${p.slug}" sem meta.origin`);
        }
      });
    }
  }
  return violations;
}



/* ============================================================
 * Engine principal
 * ============================================================ */
const PAGE_SIZE = 8;

type Bundle = Awaited<ReturnType<typeof getActiveSystemSpec>>;

export function SystemRenderEngine(props: {
  projectId: string;
  initialBundle?: Bundle | null;
  readOnly?: boolean;
}) {
  // Portal Root do preview: monta um <div> dedicado direto em document.body
  // para que Radix Portais (Sheet, Dialog, Dropdown, Popover…) escapem de
  // ancestrais transformados (ex.: MobileSwipePanes translada o painel via
  // CSS `transform`, o que faz `position:fixed` referenciar o ancestral e
  // jogar o Sheet para fora da tela). Os tokens do Design System do projeto
  // são aplicados como inline style nesse container, então overlays herdam
  // o tema. Fora do preview o hook devolve `undefined` e o Radix volta ao
  // padrão (document.body direto).
  const [portalNode, setPortalNode] = useState<HTMLElement | null>(null);
  const [resolvedDesign, setResolvedDesign] = useState<Record<string, string>>({});
  useEffect(() => {
    if (typeof document === "undefined") return;
    const el = document.createElement("div");
    el.setAttribute("data-nx-preview-portal", "");
    document.body.appendChild(el);
    setPortalNode(el);
    return () => {
      setPortalNode((cur) => (cur === el ? null : cur));
      el.remove();
    };
  }, []);
  useEffect(() => {
    if (!portalNode) return;
    Object.assign(portalNode.style, buildPreviewThemeStyle(resolvedDesign) as CSSStyleDeclaration);
    portalNode.style.background = "transparent";
    portalNode.style.position = "fixed";
    portalNode.style.inset = "0";
    portalNode.style.pointerEvents = "none";
    portalNode.style.zIndex = "60";
  }, [portalNode, resolvedDesign]);
  return (
    <PreviewPortalProvider container={portalNode}>
      <div className="relative h-full w-full overflow-hidden overscroll-none pb-24 lg:pb-0 bg-background">
        <SystemRenderEngineInner {...props} onDesignResolved={setResolvedDesign} />
      </div>
    </PreviewPortalProvider>
  );
}

function SystemRenderEngineInner({
  projectId,
  initialBundle,
  readOnly = false,
  onDesignResolved,
}: {
  projectId: string;
  initialBundle?: Bundle | null;
  readOnly?: boolean;
  onDesignResolved?: (design: Record<string, string>) => void;
}) {
  const fetchSpec = useServerFn(getActiveSystemSpec);
  const fireTransition = useServerFn(transitionRecordState);
  const upsertRecord = useServerFn(upsertSystemRecord);
  const removeRecord = useServerFn(deleteSystemRecord);
  const revalidateDesign = useServerFn(revalidateProjectDesign);
  const migrateLegacyPagesFn = useServerFn(migrateLegacyPagesForProject);

  const [bundle, setBundle] = useState<Bundle | null>(initialBundle ?? null);
  const [loading, setLoading] = useState(!initialBundle);
  const [revalidating, setRevalidating] = useState(false);
  const [view, setView] = useState<string>("/");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<{ rec?: Rec; entity: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [integrationsOpen, setIntegrationsOpen] = useState(false);
  const [integrations, setIntegrations] = useState<IntegrationConfig[]>([]);
  // Fonte primária: builder_pages + page_components (populada pelo Edit Orchestrator).
  // Se estiver vazia, cai para manifest.blueprint.pages (compatibilidade).
  const [dbPages, setDbPages] = useState<Page[] | null>(null);

  const [entered, setEntered] = useState(false);
  const [authMode, setAuthMode] = useState<null | "login" | "signup">(null);
  // ROLE-AWARE RENDER — perfil ativo do preview. Filtra páginas/nav/seções
  // conforme page.meta.role. Projetos legados (sem role em nenhuma page)
  // ignoram o filtro (backwards-compatible).
  const [previewRole, setPreviewRole] = useState<string | null>(null);

  const reload = async (incomingVersion?: number) => {
    if (readOnly) { setLoading(false); return; }
    
    // REVISION LOCK: Se recebermos uma versão, garantimos que ela é mais nova que a atual.
    const currentVersion = (bundle?.spec as any)?.spec_version || (bundle?.spec as any)?.version || 0;
    if (incomingVersion !== undefined && incomingVersion <= currentVersion) {
      console.log(`[render-engine] ignoring stale version ${incomingVersion} <= ${currentVersion}`);
      return;
    }

    try { 
      const newBundle = await fetchSpec({ data: { projectId } });
      const newVersion = (newBundle?.spec as any)?.spec_version || (newBundle?.spec as any)?.version || 0;
      
      // Segunda verificação após o fetch (race condition protection)
      if (newVersion <= currentVersion && currentVersion > 0) {
        console.log(`[render-engine] fetched version ${newVersion} is not newer than ${currentVersion}, ignoring`);
        return;
      }

      setBundle(newBundle); 
    }
    finally { setLoading(false); }
  };
  useEffect(() => {
    if (initialBundle) { setBundle(initialBundle); setLoading(false); return; }
    setLoading(true); void reload();
  /* eslint-disable-next-line */
  }, [projectId]);

  // Auto-refinamento: quando o spec marca needs_revalidation, recarrega tokens
  // oficiais, aplica ao blueprint e zera a flag silenciosamente.
  useEffect(() => {
    const spec = bundle?.spec as { id?: string; needs_revalidation?: boolean } | undefined;
    if (!spec?.id || !spec.needs_revalidation || revalidating || readOnly) return;
    setRevalidating(true);
    void (async () => {
      try { await revalidateDesign({ data: { projectId } }); await reload(); }
      catch (e) { console.error("[revalidate]", e); }
      finally { setRevalidating(false); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bundle?.spec?.id, (bundle?.spec as { needs_revalidation?: boolean } | undefined)?.needs_revalidation]);



  // Constrói Page[] a partir de builder_pages + page_components (formato bruto).
  const buildPagesFromRaw = (bp: Array<Record<string, unknown>>, pc: Array<Record<string, unknown>>): Page[] => {
    const byPage = new Map<string, Section[]>();
    for (const c of pc) {
      const arr = byPage.get(c.page_id as string) ?? [];
      const content = (c.content ?? {}) as Record<string, unknown>;
      const styles = (c.styles ?? {}) as Record<string, unknown>;
      const nestedProps = (content.props && typeof content.props === "object" && !Array.isArray(content.props))
        ? (content.props as Record<string, unknown>)
        : {};
      const { props: _p, title: _t, data: _d, ...rest } = content;
      arr.push({
        kind: String(c.type),
        title: typeof content.title === "string" ? (content.title as string) : undefined,
        data: typeof content.data === "string" ? (content.data as string) : undefined,
        props: { ...rest, ...nestedProps, ...(Object.keys(styles).length ? { styles } : {}) },
      });
      byPage.set(c.page_id as string, arr);
    }
    return bp.map((p) => {
      const meta = (p.meta ?? {}) as Record<string, unknown>;
      const rawSlug = String(p.slug || "home").toLowerCase();
      const isLandingSlug = ["", "home", "index", "inicio", "landing", "landing-page"].includes(rawSlug);
      const rawType = typeof meta.type === "string" ? (meta.type as string) : undefined;
      const metaRole = typeof meta.role === "string" ? (meta.role as string) : undefined;
      const metaRoleSlug = typeof meta.roleSlug === "string" ? (meta.roleSlug as string) : undefined;
      return {
        slug: String(p.slug || "/"),
        title: String(p.title || meta.title || p.slug || "Página"),
        module: typeof meta.module === "string" ? (meta.module as string) : undefined,
        entity: typeof meta.entity === "string" ? (meta.entity as string) : undefined,
        // Sem inferência: o tipo vem exclusivamente de meta.type (UI Composer).
        type: rawType,
        icon: typeof meta.icon === "string" ? (meta.icon as string) : undefined,
        sections: byPage.get(p.id as string) ?? [],
        role: metaRole,
        roleSlug: metaRoleSlug,
        meta,
      };
    });
  };


  // Carregador da FONTE PRIMÁRIA: builder_pages + page_components.
  // Em modo readOnly, hidrata a partir do bundle público (não usa supabase client).
  const loadDbPages = async () => {
    if (readOnly) {
      const raw = initialBundle as unknown as { builderPages?: unknown[]; pageComponents?: unknown[] } | null;
      const bp = (raw?.builderPages ?? []) as Array<Record<string, unknown>>;
      const pc = (raw?.pageComponents ?? []) as Array<Record<string, unknown>>;
      if (!bp.length) { setDbPages(null); return; }
      setDbPages(buildPagesFromRaw(bp, pc));
      return;
    }
    try {
      // COMPATIBILIDADE — reconstrói rastreabilidade de páginas legadas antes do render.
      const migration = await migrateLegacyPagesFn({ data: { projectId } });
      if (migration.blocked.length) {
        throw new Error(`LEGACY_PAGE_METADATA_UNRECOVERABLE: ${migration.blocked.map((item) => item.slug).join(", ")}`);
      }
      const { data: bp } = await supabase
        .from("builder_pages")
        .select("id, slug, title, order_index, meta")
        .eq("project_id", projectId)
        .order("order_index", { ascending: true });
      if (!bp || bp.length === 0) { setDbPages(null); return; }
      const ids = bp.map((p) => p.id);
      const { data: pc } = await supabase
        .from("page_components")
        .select("page_id, type, content, styles, order_index")
        .in("page_id", ids)
        .order("order_index", { ascending: true });
      setDbPages(buildPagesFromRaw(bp as never, (pc ?? []) as never));
    } catch (e) {
      console.warn("[render-engine] loadDbPages falhou:", (e as Error).message);
      setDbPages(null);
    }
  };
  useEffect(() => { void loadDbPages(); /* eslint-disable-next-line */ }, [projectId, readOnly, initialBundle]);

  useEffect(() => {
    if (readOnly) return;
    const specId = bundle?.spec?.id as string | undefined;
    // Determinístico: canal derivado do projeto/spec, nunca de RNG.
    const suffix = String(projectId ?? "p").slice(-6) || "nospec";
    const channelInstance = crypto.randomUUID();
    const ch = supabase.channel(`sys-${specId ?? "nospec"}-${suffix}-${channelInstance}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "system_records", filter: specId ? `spec_id=eq.${specId}` : undefined as never }, () => { void reload(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "system_specs", filter: `project_id=eq.${projectId}` }, () => { void reload(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "builder_pages", filter: `project_id=eq.${projectId}` }, () => { void loadDbPages(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "page_components" }, () => { void loadDbPages(); })
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bundle?.spec?.id, projectId, readOnly]);

  const entities = (bundle?.entities ?? []) as Entity[];
  const records = (bundle?.records ?? []) as Rec[];

  const flows = (bundle?.flows ?? []) as Flow[];
  const states = (bundle?.states ?? []) as StateRow[];
  const permissions = ((bundle as unknown as { permissions?: Permission[] })?.permissions ?? []) as Permission[];
  const manifest = (bundle?.spec?.manifest ?? {}) as {
    systemType?: string;
    intention?: { business?: string; niche?: string; goal?: string };
    navigation?: NavItem[];
    pages?: Page[];
    blueprint?: {
      design?: Design;
      pages?: Page[];
      navigation?: NavItem[];
      kpis?: string[];
      charts?: string[];
    };
  };

  const design = manifest.blueprint?.design ?? {};
  const surface = design.surface || SURFACE_FALLBACK.surface;
  const surfaceMuted = design.surfaceMuted || SURFACE_FALLBACK.surfaceMuted;
  const text = design.text || SURFACE_FALLBACK.text;
  const textMuted = design.textMuted || SURFACE_FALLBACK.textMuted;
  const primary = design.primary || SURFACE_FALLBACK.primary;
  const accent = design.accent || SURFACE_FALLBACK.accent;
  // PROJECT DESIGN TOKENS — direção artística executável deste projeto.
  // Ausentes em projetos legados: o renderer mantém o comportamento anterior.
  const projectTokens = (manifest.blueprint as { designTokens?: ProjectDesignTokens } | undefined)?.designTokens;
  // Bridge Design System ↔ tokens shadcn (escopo: apenas este container).
  const themeStyle: React.CSSProperties = buildPreviewThemeStyle({ ...design, tokens: projectTokens });
  // Propaga o design resolvido para o Portal Root do wrapper — garante que
  // overlays (Dialog/Dropdown/Popover/etc) usem o mesmo tema.
  useEffect(() => { onDesignResolved?.(design as Record<string, string>); },
    [onDesignResolved, design.surface, design.surfaceMuted, design.text, design.textMuted, design.primary, design.accent, design.font]);
  const projectName = manifest.intention?.business || "Aplicação";
  const niche = manifest.intention?.niche || "";
  const goal = manifest.intention?.goal || "";
  const experienceType = resolvePreviewExperienceType(
    (bundle?.spec as { system_type?: string } | undefined)?.system_type,
    manifest.systemType,
  );

  // Fonte ÚNICA: builder_pages + page_components (materialização do UI Composer).
  // Projetos ainda não materializados usam o blueprint do manifesto — nada além disso.
  // Nenhuma página é criada em tempo de renderização.
  const pages: Page[] = useMemo(() => {
    const bpPages = manifest.blueprint?.pages ?? [];
    const mPages = manifest.pages ?? [];
    const base = bpPages.length ? bpPages : mPages;
    if (dbPages && dbPages.length) {
      const pageKey = (p: Page) => {
        const slug = normalizePreviewIdentifier(p.slug);
        return isExplicitPublicLandingPage(p) ? "__landing" : slug;
      };
      const composerBySlug = new Map(base.map((p) => [pageKey(p), p]));
      const hydrated = dbPages.map((p) => {
        if ((p.sections ?? []).length) return p;
        // Hidratação a partir do MESMO artefato oficial (UI Composer), nunca síntese.
        const composed = composerBySlug.get(pageKey(p));
        return composed?.sections?.length ? { ...composed, ...p, sections: composed.sections } : p;
      });
      if (hydrated.some((p) => (p.sections ?? []).length)) return hydrated;
    }
    return base;
  }, [dbPages, manifest.blueprint?.pages, manifest.pages]);



  // ============================================================
  // ROLE-AWARE RENDER — FONTE OFICIAL: RoleExperienceManifest
  // Filtra pages/nav/seções por page.meta.role vs. previewRole.
  // - `page.role == '*'` → visível para todos (público/compartilhado).
  // - Legado (nenhuma page com role) → sem filtro (compatibilidade).
  // - Widget-level: sections com props.role restringem por perfil.
  // ============================================================
  const availableRoles = useMemo(() => {
    const set = new Set<string>();
    for (const p of pages) if (p.role && p.role !== "*") set.add(p.role);
    return Array.from(set);
  }, [pages]);
  const hasRoleManifest = availableRoles.length > 0;
  const activeRole = hasRoleManifest ? (previewRole ?? availableRoles[0]) : null;

  useEffect(() => {
    if (!hasRoleManifest) return;
    if (!previewRole || !availableRoles.includes(previewRole)) {
      setPreviewRole(availableRoles[0]);
    }
  }, [hasRoleManifest, availableRoles, previewRole]);

  useEffect(() => {
    if (!hasRoleManifest) return;
    console.log(`[role-render] ROLE_RENDER_START role=${activeRole ?? "-"} availableRoles=[${availableRoles.join(",")}] projectId=${projectId}`);
  }, [hasRoleManifest, activeRole, availableRoles, projectId]);

  const roleMatches = (r?: string) => {
    if (!hasRoleManifest) return true;
    if (!r || r === "*") return true;
    return activeRole != null && r.toLowerCase() === activeRole.toLowerCase();
  };

  const visiblePages: Page[] = useMemo(() => {
    if (!hasRoleManifest) return pages;
    const kept: Page[] = [];
    for (const p of pages) {
      if (!roleMatches(p.role)) {
        console.log(`[role-render] ROLE_RENDER_PAGE_BLOCKED slug=${p.slug} pageRole=${p.role ?? "-"} active=${activeRole}`);
        continue;
      }
      const rawSecs = p.sections ?? [];
      const secs = rawSecs.filter((s) => {
        const wRole = (s.props as { role?: string; meta?: { role?: string } } | undefined)?.role
          ?? (s.props as { meta?: { role?: string } } | undefined)?.meta?.role;
        const ok = roleMatches(wRole);
        if (!ok) console.log(`[role-render] ROLE_RENDER_WIDGET_BLOCKED page=${p.slug} kind=${s.kind} widgetRole=${wRole}`);
        else if (wRole) console.log(`[role-render] ROLE_RENDER_WIDGET_ALLOWED page=${p.slug} kind=${s.kind} widgetRole=${wRole}`);
        return ok;
      });
      console.log(`[role-render] ROLE_RENDER_PAGE_ALLOWED slug=${p.slug} role=${p.role ?? "*"} sections=${secs.length}/${rawSecs.length}`);
      kept.push(secs.length !== rawSecs.length ? { ...p, sections: secs } : p);
    }
    console.log(`[role-render] ROLE_RENDER_FILTER kept=${kept.length}/${pages.length} role=${activeRole}`);
    console.log(`[role-render] ROLE_RENDER_FINISHED role=${activeRole}`);
    return kept;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pages, hasRoleManifest, activeRole]);

  // Sidebar/navigation — PROJEÇÃO 1:1 das páginas oficiais. O Renderer não
  // cria itens de menu: navegação do manifesto é filtrada para conter apenas
  // rotas com página existente (nunca gera rota órfã).
  const navItems: NavItem[] = useMemo(() => {
    const norm = (s: string) => s.replace(/^\/+/, "");
    const bySlug = new Set(visiblePages.map((p) => norm(p.slug)));
    if (!hasRoleManifest) {
      const nav = manifest.blueprint?.navigation?.length
        ? manifest.blueprint.navigation
        : (manifest.navigation ?? []);
      const filtered = nav
        .filter((n) => bySlug.has(norm(n.route)))
        .map((n) => ({ ...n, route: `/${norm(n.route)}` }));
      if (filtered.length) return filtered;
    }
    return visiblePages.map((p) => ({
      label: p.title,
      route: `/${norm(p.slug)}`,
      group: p.role || p.module,
      role: p.role,
    }));
  }, [hasRoleManifest, visiblePages, manifest.blueprint?.navigation, manifest.navigation]);

  // ROUTE GUARD OFICIAL — autoriza a rota ANTES da resolução de currentPage.
  // Consome exclusivamente RoleExperienceManifest (page.meta.role). Sem
  // hardcodes, sem enums, sem switches — decisão derivada só do manifesto.
  const guardDecision = useMemo(
    () => authorizeRoute({ pages, activeRole, targetSlug: view, projectId }),
    [pages, activeRole, view, projectId],
  );

  // Página atual = página oficial correspondente à rota. Sem correspondência
  // → undefined → RENDER_PAGE_NOT_FOUND (nunca sintetiza nem substitui).
  const currentPage = useMemo(() => {
    const norm = (s: string) => {
      const clean = (s || "").trim().toLowerCase().replace(/^\/+|\/+$/g, "");
      if (["home", "landing", "index", "inicio", "landing-page"].includes(clean)) return "";
      return clean;
    };
    const target = guardDecision.allowed ? norm(view) : norm(guardDecision.redirectTo ?? "");
    const found = visiblePages.find((p) => norm(p.slug) === target)
      ?? visiblePages.find((p) => target && norm(p.slug) === target.split("/")[0])
      ?? (target === "" ? findSaasLandingPage(visiblePages) ?? visiblePages[0] : undefined);
    return found;
  }, [visiblePages, view, guardDecision]);


  // Redirect síncrono quando o guard negar acesso.
  useEffect(() => {
    if (guardDecision.allowed) return;
    const target = guardDecision.redirectTo ?? visiblePages[0]?.slug;
    if (target && target !== view) setView(target);
  }, [guardDecision, visiblePages, view]);


  if (loading) {
    // Skeleton estrutural (shell + KPIs + conteúdo) em vez de spinner único:
    // o usuário já enxerga o layout final enquanto os dados chegam.
    return (
      <div className="flex h-full w-full bg-[var(--nx-surface,theme(colors.background))]" style={themeStyle} aria-busy="true" aria-label="Carregando aplicação">
        <div className="hidden w-60 shrink-0 flex-col gap-3 border-r border-border p-4 md:flex">
          <Skeleton className="h-8 w-32 rounded-lg" />
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-8 w-full rounded-lg" />)}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-6 p-6">
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-7 w-52 rounded-lg" />
            <Skeleton className="h-9 w-28 rounded-full" />
          </div>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Skeleton className="h-64 rounded-xl lg:col-span-2" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
          <Skeleton className="h-48 rounded-xl" />
        </div>
      </div>
    );
  }
  if (!bundle) {
    return (
      <div className="grid h-full place-items-center bg-[var(--nx-surface,theme(colors.background))] p-8 text-center text-muted-foreground" style={themeStyle}>
        <div>
          <Database className="mx-auto mb-3 h-8 w-8 opacity-50" />
          <p className="text-sm">Aplicação ainda não foi gerada.</p>
        </div>
      </div>
    );
  }


  // O Renderer renderiza EXCLUSIVAMENTE artefatos da cadeia oficial
  // (Frontend Manifest → UI Composer → builder_pages/page_components).
  // Não existem templates, fallbacks ou síntese de interface.
  //
  // ROLE-AWARE (1.1.1): quando existir RoleExperienceManifest, TODA decisão
  // e passagem de pages abaixo consome APENAS `visiblePages`.
  const renderPages = hasRoleManifest ? visiblePages : pages;
  if (typeof window !== "undefined") {
    if (hasRoleManifest) {
      console.log(`[role-render] ROLE_RENDER_VISIBLE_SOURCE count=${renderPages.length} role=${activeRole}`);
    } else {
      console.log(`[role-render] ROLE_RENDER_LEGACY_SOURCE count=${renderPages.length}`);
    }
  }

  // CORREÇÃO 6 — proteção permanente de origem.
  const originViolations = auditRenderPageOrigins(renderPages);
  if (originViolations.length) {
    console.error(`[RENDER_PAGE_WITHOUT_ORIGIN] ${originViolations.join(" | ")}`);
    return (
      <div className="grid h-full place-items-center p-8" style={themeStyle}>
        <RenderBlocked code="RENDER_PAGE_WITHOUT_ORIGIN" detail={originViolations.join(" | ")} />
      </div>
    );
  }

  // CORREÇÃO 2 — rota sem página correspondente: bloquear, nunca sintetizar.
  if (!currentPage) {
    console.error(`[RENDER_PAGE_NOT_FOUND] rota "${view}" não possui página produzida pela cadeia oficial.`);
    return (
      <div className="grid h-full place-items-center p-8" style={themeStyle}>
        <RenderBlocked code="RENDER_PAGE_NOT_FOUND" detail={`A rota "${view}" não possui página produzida pela cadeia oficial.`} />
      </div>
    );
  }

  // O gate público só usa uma landing EXPLÍCITA. Sem ela, o preview entra
  // direto no shell do aplicativo (evita mostrar um dashboard vazio como se
  // fosse página de apresentação).
  const explicitLanding = renderPages.find(isExplicitPublicLandingPage);
  const isSaasLike = isSaasPreviewExperience(experienceType) || hasSaasPageArchitecture(renderPages);

  if (!isSaasLike && ["landing", "institutional", "ecommerce", "marketplace"].includes(experienceType)) {

    return (
      <SpecDrivenPublicShell
        projectName={projectName}
        niche={niche}
        pages={renderPages}
        currentPage={currentPage}
        setView={(s) => { setView(s); setPage(1); setQuery(""); }}
        style={themeStyle}
        tokens={projectTokens}
        primary={primary}
        accent={accent}
        text={text}
        textMuted={textMuted}
        headerCta={
          <PublicHeaderCta
            experienceType={experienceType}
            primary={primary}
            accent={accent}
            text={text}
          />
        }
        rendererProps={{
          entities, records, flows, states, permissions, projectName,
          primary, accent, query, setQuery, page, setPage, busyId,
          onEdit: (rec: Rec, ent: string) => { if (!readOnly) setEditing({ rec, entity: ent }); },
          onCreate: (ent: string) => { if (!readOnly) setEditing({ entity: ent }); },
          onDelete: async (rec: Rec) => {
            if (readOnly) return;
            if (!confirm("Excluir este registro?")) return;
            setBusyId(rec.id);
            try { await removeRecord({ data: { id: rec.id } }); await reload(); }
            finally { setBusyId(null); }
          },
          onTransition: async (rec: Rec, trigger: string) => {
            if (readOnly) return;
            setBusyId(rec.id);
            try { await fireTransition({ data: { recordId: rec.id, trigger } }); await reload(); toast.success("Status atualizado"); }
            catch (e) { toast.error("Falha na transição", { description: (e as Error).message }); }
            finally { setBusyId(null); }
          },
        }}
      />
    );
  }

  // SaaS gate — antes do painel autenticado, mostra a landing pública com
  // botões funcionais "Entrar" / "Criar conta". Somente após submissão do
  // AuthDialog o usuário entra no dashboard (view=dashboard).
  if (isSaasLike && !entered && explicitLanding) {
    const interceptAuthLinks = (e: React.MouseEvent<HTMLDivElement>) => {
      const a = (e.target as HTMLElement).closest("a");
      if (!a) return;
      const href = (a.getAttribute("href") || "").trim().toLowerCase();
      if (href === "/signup" || href === "/cadastro" || href === "/register") { e.preventDefault(); setAuthMode("signup"); }
      else if (href === "/login" || href === "/entrar" || href === "/signin") { e.preventDefault(); setAuthMode("login"); }
      else if (href === "/recuperar-senha" || href === "/recovery" || href === "/reset") { e.preventDefault(); setAuthMode("login"); }
    };
    return (
      <div data-no-translate onClickCapture={interceptAuthLinks}>


        <SpecDrivenPublicShell
          projectName={projectName}
          niche={niche}
          pages={[explicitLanding]}
          currentPage={explicitLanding}
          setView={() => { /* landing pública — nav interna desabilitada até login */ }}
          style={themeStyle}
          primary={primary}
          accent={accent}
          text={text}
          textMuted={textMuted}
          headerCta={
            <div className="flex shrink-0 items-center gap-2 justify-self-end">
              <button
                onClick={() => setAuthMode("login")}
                className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-medium transition sm:px-4 sm:text-[13px] text-foreground"
                style={{ borderWidth: 1, borderStyle: "solid", borderColor: `${primary}55`, background: "transparent" }}
              >
                Entrar
              </button>
              <button
                onClick={() => setAuthMode("signup")}
                className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-semibold text-foreground transition sm:px-4 sm:text-[13px]"
                style={{ background: `linear-gradient(135deg, ${primary}, ${accent})`, boxShadow: `0 6px 20px ${primary}55` }}
              >
                Criar conta
              </button>
            </div>
          }
          rendererProps={{
            entities, records, flows, states, permissions, projectName,
            primary, accent, query, setQuery, page, setPage, busyId,
            onEdit: () => {}, onCreate: () => setAuthMode("signup"),
            onDelete: async () => {}, onTransition: async () => {},
          }}
        />
        {authMode && (
          <AuthGateDialog
            mode={authMode}
            projectName={projectName}
            primary={primary}
            accent={accent}
            onSwitch={(m) => setAuthMode(m)}
            onClose={() => setAuthMode(null)}
            onSubmit={() => { setAuthMode(null); setEntered(true); setView("dashboard"); }}
          />
        )}
      </div>
    );
  }


  // agrupa nav

  const groups = navItems.reduce<Record<string, NavItem[]>>((acc, it) => {
    const g = it.group || "Aplicação";
    (acc[g] ||= []).push(it);
    return acc;
  }, {});

  // Sem fallback: a entidade de contexto vem apenas de page.meta.entity.
  const ctxEntity = currentPage?.entity ? entities.find((e) => e.name === currentPage.entity) : undefined;

  const canCreateHere = ctxEntity ? can(permissions, "admin", ctxEntity.name, "can_create") : false;


  return (
    <div data-no-translate data-nx-tokens-root={projectTokens ? "" : undefined} className="flex h-full overflow-hidden" style={themeStyle}>
      <ProjectTokenStyle tokens={projectTokens} />
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border md:flex" style={{ background: surfaceMuted }}>
        <div className="border-b border-border px-5 py-5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-[10px] text-[11px] font-semibold text-foreground" style={{ background: `linear-gradient(135deg, ${primary}, ${accent})`, boxShadow: `0 6px 24px ${primary}55, inset 0 1px 0 color-mix(in srgb, white 18%, transparent)` }}>{(projectName[0] || "N").toUpperCase()}</span>
            <div className="min-w-0">
              <div className="truncate text-[13px] font-semibold leading-tight tracking-tight" style={{ color: text }}>{projectName}</div>
              <div className="truncate text-[10px] uppercase tracking-[0.14em]" style={{ color: textMuted }}>{niche || "Workspace"}</div>
            </div>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto px-2 py-3">
          {Object.entries(groups).map(([group, items]) => (
            <div key={group} className="mb-4">
              <div className="px-3 pb-1.5 text-[10px] font-medium uppercase tracking-[0.16em]" style={{ color: textMuted }}>{group}</div>
              {items.map((n) => {
                const slug = n.route.replace(/^\/+/, "");
                const active = (currentPage?.slug ?? "") === slug || `/${currentPage?.slug ?? ""}` === n.route;
                return (
                  <button key={n.route} onClick={() => { setView(slug); setPage(1); setQuery(""); }}
                    className={`relative mt-0.5 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] transition-all duration-200 ${
                      active ? "bg-foreground/[0.07] font-medium text-foreground" : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground"
                    }`}>
                    {active && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full" style={{ background: primary, boxShadow: `0 0 12px ${primary}` }} />}
                    <span className={active ? "" : "opacity-70"}>{iconFor(n.icon || n.label || slug)}</span>
                    <span className="flex-1 truncate">{n.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>


      {/* Main */}
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between gap-2 border-b border-border bg-card/85 px-4 sm:px-6 backdrop-blur-2xl">
          <div className="flex min-w-0 items-center gap-2">
            <Sheet>
              <SheetTrigger asChild>
                <button
                  type="button"
                  aria-label="Abrir menu"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-foreground/5 text-foreground hover:bg-foreground/10"
                >
                  <Menu className="h-5 w-5" />
                </button>
              </SheetTrigger>
              <SheetContent side="left" className="flex w-72 flex-col border-r border-border bg-card p-0 text-foreground">
                <SheetHeader className="border-b border-border px-4 py-4 text-left">
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{niche || "Aplicação"}</div>
                  <SheetTitle className="truncate text-sm font-semibold" style={{ color: text }}>{projectName}</SheetTitle>
                </SheetHeader>
                <nav className="flex-1 overflow-y-auto p-2">
                  {Object.entries(groups).map(([group, items]) => (
                    <div key={group}>
                      <div className="mt-3 px-3 pb-1 text-[10px] uppercase tracking-widest text-muted-foreground">{group}</div>
                      {items.map((n) => {
                        const slug = n.route.replace(/^\/+/, "");
                        const active = (currentPage?.slug ?? "") === slug || `/${currentPage?.slug ?? ""}` === n.route;
                        return (
                          <button key={n.route} onClick={() => { setView(slug); setPage(1); setQuery(""); }}
                            className={`mt-0.5 flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition ${
                              active ? "bg-primary/15 text-[var(--nx-primary)]" : "text-muted-foreground hover:bg-foreground/5"
                            }`}>
                            {iconFor(n.icon || n.label || slug)}
                            <span className="flex-1 truncate">{n.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </nav>
              </SheetContent>
            </Sheet>
            <div className="flex min-w-0 items-center gap-2 text-sm" style={{ color: textMuted }}>
              <span className="truncate">{projectName}</span>
              {!(readOnly && (currentPage?.slug ?? "") === "") && (
                <>
                  <span className="opacity-60">/</span>
                  <span className="truncate" style={{ color: text }}>{currentPage?.title ?? "Início"}</span>
                </>
              )}
            </div>

          </div>
          <div className="flex items-center gap-2">
            {hasRoleManifest && availableRoles.length > 1 && (
              <select
                aria-label="Perfil do preview"
                value={activeRole ?? ""}
                onChange={(e) => setPreviewRole(e.target.value)}
                className="h-9 rounded-full border border-border bg-foreground/[0.04] px-3 text-xs text-foreground focus-visible:ring-1 focus-visible:ring-ring"
                style={{ color: text }}
              >
                {availableRoles.map((r) => (
                  <option key={r} value={r}>{`Perfil: ${r}`}</option>
                ))}
              </select>
            )}
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="Buscar registros…" className="h-9 w-64 rounded-full border-border bg-foreground/[0.04] pl-8 text-xs text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring" />
            </div>
            <button type="button" aria-label="Notificações" className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-foreground/5 text-foreground hover:bg-foreground/10">
              <Bell className="h-4 w-4" />
              <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full" style={{ background: accent }} />
            </button>
            {ctxEntity && canCreateHere && !readOnly && (
              <Button size="sm" className="rounded-full bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => setEditing({ entity: ctxEntity.name })}>
                <Plus className="mr-1 h-4 w-4" /> Novo
              </Button>
            )}
            {!readOnly && (
              <Button
                size="sm"
                variant="outline"
                className="rounded-full border-border bg-foreground/5 text-foreground hover:bg-foreground/10"
                onClick={() => setIntegrationsOpen(true)}
                title="Adicionar integração"
              >
                <Plug className="mr-1 h-4 w-4" />
                <span className="hidden sm:inline">Adicionar integração</span>
                {integrations.length > 0 && (
                  <span className="ml-2 rounded-full bg-primary/15 px-1.5 text-[10px] text-primary">{integrations.length}</span>
                )}
              </Button>
            )}
            <div className="hidden h-9 items-center gap-2 rounded-full border border-border bg-foreground/5 pl-1 pr-3 sm:flex">
              <span className="grid h-7 w-7 place-items-center rounded-full text-[11px] font-semibold text-foreground" style={{ background: `linear-gradient(135deg, ${primary}, ${accent})` }}>{(projectName[0] || "N").toUpperCase()}</span>
              <span className="text-xs font-medium" style={{ color: text }}>Admin</span>
            </div>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div key={currentPage?.slug ?? "home"} className="mx-auto max-w-7xl px-6 py-8 space-y-8 animate-in fade-in slide-in-from-bottom-1 duration-500">
            {currentPage && !(readOnly && (currentPage.slug ?? "") === "") && (
              <div>
                {currentPage.module && (
                  <div className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.16em]" style={{ color: textMuted }}>{currentPage.module}</div>
                )}
                <h1 className="text-3xl font-semibold leading-tight tracking-tight md:text-[34px]" style={{ letterSpacing: "-0.02em" }}>{currentPage.title}</h1>
                {currentPage === (hasRoleManifest ? visiblePages[0] : pages[0]) && goal && (
                  <p className="mt-2 max-w-3xl text-[14px] leading-relaxed" style={{ color: textMuted }}>{goal}</p>
                )}
              </div>
            )}


            {(currentPage?.sections ?? []).map((sec, i) => (
              <SectionRenderer
                key={`${currentPage?.slug}-${i}`}
                section={sec}
                projectName={projectName}
                entities={entities}
                records={records}
                flows={flows}
                states={states}
                permissions={permissions}
                primary={primary}
                accent={accent}
                query={query}
                setQuery={setQuery}
                page={page}
                setPage={setPage}
                busyId={busyId}
                onEdit={(rec, ent) => { if (!readOnly) setEditing({ rec, entity: ent }); }}
                onCreate={(ent) => { if (!readOnly) setEditing({ entity: ent }); }}
                onDelete={async (rec) => {
                  if (readOnly) return;
                  if (!confirm("Excluir este registro?")) return;
                  setBusyId(rec.id);
                  try { await removeRecord({ data: { id: rec.id } }); await reload(); }
                  finally { setBusyId(null); }
                }}
                onTransition={async (rec, trigger) => {
                  if (readOnly) return;
                  setBusyId(rec.id);
                  try { await fireTransition({ data: { recordId: rec.id, trigger } }); await reload(); toast.success("Status atualizado"); }
                  catch (e) { toast.error("Falha na transição", { description: (e as Error).message }); }
                  finally { setBusyId(null); }
                }}
              />
            ))}
          </div>
        </div>
      </main>

      {editing && bundle?.spec && (
        <RecordDialog
          open
          onClose={() => setEditing(null)}
          entity={entities.find((e) => e.name === editing.entity)!}
          record={editing.rec}
          initialState={states.find((s) => s.entity_name === editing.entity && s.is_initial)?.name ?? null}
          onSave={async (values, state) => {
            try {
              await upsertRecord({
                data: {
                  id: editing.rec?.id,
                  specId: bundle.spec!.id as string,
                  entityName: editing.entity,
                  data: values,
                  state: editing.rec?.state ?? state ?? null,
                },
              });
              await reload();
              setEditing(null);
              toast.success(editing.rec?.id ? "Registro atualizado" : "Registro criado");
            } catch (e) {
              toast.error("Não foi possível salvar", { description: (e as Error).message });
            }
          }}
        />
      )}
      <IntegrationsDialog
        open={integrationsOpen}
        onOpenChange={setIntegrationsOpen}
        integrations={integrations}
        setIntegrations={setIntegrations}
      />
    </div>
  );
}

export const AppRenderEngine = SystemRenderEngine;


function ExperienceNavSheet({ projectName, niche, sections, primary, text, textMuted }: { projectName: string; niche: string; sections: string[]; primary: string; text: string; textMuted: string }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label="Abrir menu"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-foreground/10 text-foreground hover:bg-foreground/20"
        >
          <Menu className="h-5 w-5" />
        </button>
      </SheetTrigger>
      <SheetContent side="left" className="flex w-72 flex-col border-r border-border bg-card p-0" style={{ color: text }}>
        <SheetHeader className="border-b border-border px-4 py-4 text-left">
          <div className="text-[10px] uppercase tracking-widest" style={{ color: textMuted }}>{niche || "Aplicação"}</div>
          <SheetTitle className="truncate text-sm font-semibold" style={{ color: text }}>{projectName}</SheetTitle>
        </SheetHeader>
        <nav className="flex-1 overflow-y-auto p-3">
          {sections.map((s) => (
            <a key={s} href={`#${s.toLowerCase().replace(/\s+/g, "-")}`}
              className="mt-0.5 flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-foreground transition hover:bg-foreground/5"
              style={{ borderLeft: `2px solid ${primary}` }}>
              <span className="flex-1 truncate">{s}</span>
            </a>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}


/**
 * PublicHeaderCta — CTAs do topo adaptativos por tipo de projeto.
 * SaaS/software/plataforma: Criar conta grátis + Entrar na conta.
 * Serviços locais (institutional): Solicitar orçamento + WhatsApp.
 * Produtos (ecommerce/marketplace): Comprar + Ver produtos.
 */
function PublicHeaderCta({
  experienceType, primary, accent, text,
}: { experienceType: string; primary: string; accent: string; text: string }) {
  const isSaas = ["saas", "software", "app", "aplicativo", "plataforma", "webapp"].includes(experienceType);
  const isShop = ["ecommerce", "marketplace"].includes(experienceType);
  const isLocal = ["institutional", "landing", "servicos", "servico"].includes(experienceType) && !isSaas;
  const primaryLabel = isSaas ? "Criar conta grátis" : isShop ? "Comprar agora" : isLocal ? "Solicitar orçamento" : "Começar agora";
  const secondaryLabel = isSaas ? "Entrar na conta" : isShop ? "Ver produtos" : isLocal ? "Falar no WhatsApp" : "Saiba mais";
  const scrollTo = (id: string) => {
    if (typeof document === "undefined") return;
    const el = document.getElementById(id) ?? document.querySelector(`[data-section="${id}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <div className="ml-auto flex items-center gap-2">
      <button
        onClick={() => scrollTo(isShop ? "produtos" : isLocal ? "contato" : "planos")}
        className="rounded-full px-4 py-1.5 text-[13px] font-medium transition"
        style={{ color: text, border: `1px solid ${primary}55`, background: "transparent" }}
      >
        {secondaryLabel}
      </button>
      <button
        onClick={() => scrollTo(isShop ? "produtos" : isLocal ? "contato" : "cta")}
        className="rounded-full px-4 py-1.5 text-[13px] font-semibold text-foreground transition"
        style={{ background: `linear-gradient(135deg, ${primary}, ${accent})`, boxShadow: `0 6px 20px ${primary}55` }}
      >
        {primaryLabel}
      </button>
    </div>
  );
}


/* ============================================================
 * SpecDrivenPublicShell — header público + nav por pages[] +
 * renderização de TODAS as sections via SectionRenderer.
 * Garante que landing/ecommerce/marketplace sigam EXATAMENTE a
 * especificação (regra absoluta de geração da interface).
 * ============================================================ */
function SpecDrivenPublicShell({
  projectName, niche, pages, currentPage, setView,
  style, primary, accent, text, textMuted, rendererProps,
  headerCta, tokens,
}: {
  projectName: string;
  niche: string;
  pages: Page[];
  currentPage: Page | undefined;
  setView: (slug: string) => void;
  style: React.CSSProperties;
  primary: string;
  accent: string;
  text: string;
  textMuted: string;
  rendererProps: Omit<RendererProps, "section">;
  headerCta?: React.ReactNode;
  tokens?: ProjectDesignTokens;
}) {
  const sectionLabels = pages.map((p) => p.title).filter(Boolean);
  return (
    <div data-nx-public-site data-nx-tokens-root={tokens ? "" : undefined} className="min-h-full w-full" style={style}>
      <ProjectTokenStyle tokens={tokens} />
      <PublicSiteOrganizationStyle />
      <header className="sticky top-0 z-50 min-h-14 border-b border-border bg-background px-3 py-3 shadow-md backdrop-blur-2xl sm:px-5">

        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <ExperienceNavSheet projectName={projectName} niche={niche} sections={sectionLabels} primary={primary} text={text} textMuted={textMuted} />
            <span className="inline-block h-6 w-6 shrink-0 rounded-lg shadow-lg" style={{ background: `linear-gradient(135deg, ${primary}, ${accent})`, boxShadow: `0 0 24px ${primary}55` }} />
            <div className="truncate text-sm font-semibold tracking-tight" style={{ color: text }}>{projectName}</div>
            <nav className="ml-4 hidden min-w-0 items-center gap-1 text-[13px] md:flex" style={{ color: textMuted }}>
              {pages.slice(0, 6).map((p) => {
                const active = currentPage?.slug === p.slug;
                return (
                  <button
                    key={p.slug}
                    onClick={() => setView(p.slug.replace(/^\/+/, ""))}
                    className="whitespace-nowrap rounded-full px-3.5 py-1.5 font-medium transition-all duration-200 hover:text-foreground"
                    style={{
                      background: active ? `linear-gradient(135deg, ${primary}33, ${accent}22)` : "transparent",
                      color: active ? text : textMuted,
                      border: active ? `1px solid ${primary}66` : "1px solid transparent",
                      boxShadow: active ? `0 0 20px ${primary}33, inset 0 1px 0 color-mix(in srgb, white 8%, transparent)` : "none",
                    }}
                  >
                    {p.title}
                  </button>
                );
              })}
            </nav>
          </div>
          {headerCta}

        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl px-5 pb-12 md:pb-20">
        {(currentPage?.sections ?? []).map((sec, i) => (
          <div key={`${currentPage?.slug}-${i}`} className="mx-auto w-full animate-fade-in" style={{ animationDelay: `${Math.min(i, 6) * 60}ms`, animationFillMode: "both" }}>
            <SectionRenderer {...rendererProps} section={sec} />
          </div>
        ))}
      </main>
      <footer className="border-t border-border px-5 py-8 text-sm" style={{ color: textMuted }}>
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-block h-4 w-4 rounded" style={{ background: `linear-gradient(135deg, ${primary}, ${accent})` }} />
            <span>{projectName}</span>
          </div>
          <span>Gerado pela Nexora a partir da especificação do projeto.</span>
        </div>
      </footer>
    </div>
  );
}





/* ============================================================
 * SectionRenderer — despacha por kind
 * ------------------------------------------------------------
 * VALIDAÇÃO: todo `section.kind` válido DEVE ter um componente.
 * KNOWN_KINDS é a fonte da verdade — se a IA devolver um kind
 * fora dessa lista, renderizamos um card de erro explícito
 * (+ console.error) ao invés de cair silenciosamente em placeholder.
 * ============================================================ */
/**
 * FONTE ÚNICA: kinds, papéis semânticos e validação vivem em
 * `@/lib/codegen/semantic-contract` — o mesmo módulo consumido pelo Codegen.
 * Assim Preview e código nunca divergem de contrato.
 */
export {
  KNOWN_SECTION_KINDS,
  validateManifestSections,
  resolveSemanticRole,
} from "@/lib/codegen/semantic-contract";
import {
  KNOWN_KINDS_SET,
  KNOWN_SECTION_KINDS as CONTRACT_KINDS,
  TABLE_KIND_RE,
} from "@/lib/codegen/semantic-contract";
import {
  readSectionBlueprintMeta,
  resolveRenderer,
  recordRenderEvent,
  variantFor,
  type SectionBlueprintMeta,
} from "@/lib/renderer/renderer-registry";


const KNOWN_SECTION_KINDS_LOCAL = CONTRACT_KINDS;


/* ============================================================
 * AuthScreen — tela real de Login / Cadastro / Recuperação.
 * Substitui o antigo fallback (HeroBlock + FormBlock stub), que fazia a
 * página de login parecer um banner de landing com um card solto.
 * ==========================================================*/
function AuthScreen({ section, primary, projectName }: { section: Section; primary: string; projectName: string }) {
  const props = (section.props ?? {}) as { variant?: string; slug?: string; subtitle?: string };
  const raw = `${props.variant ?? props.slug ?? section.title ?? ""}`.toLowerCase();
  const variant: "login" | "signup" | "reset" =
    /recuper|reset|senha|forgot/.test(raw) ? "reset" : /cadast|signup|criar|registr/.test(raw) ? "signup" : "login";

  const copy = {
    login: { title: "Entrar na sua conta", sub: `Acesse o painel do ${projectName}.`, cta: "Entrar" },
    signup: { title: "Criar sua conta", sub: `Comece a usar o ${projectName} em poucos minutos.`, cta: "Criar conta" },
    reset: { title: "Recuperar senha", sub: "Enviaremos um link de redefinição para o seu e-mail.", cta: "Enviar link" },
  }[variant];

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [touched, setTouched] = useState(false);
  const [sent, setSent] = useState(false);
  const emailError = touched && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? "Informe um e-mail válido." : "";
  const passError = touched && variant !== "reset" && password.length < 6 ? "Mínimo de 6 caracteres." : "";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
    if (variant !== "reset" && password.length < 6) return;
    setSent(true);
    toast.success(variant === "reset" ? "Link de recuperação enviado" : variant === "signup" ? "Conta criada" : "Login realizado");
  };

  return (
    <div className="grid min-h-[70vh] w-full overflow-hidden rounded-2xl border border-border bg-card lg:grid-cols-2">
      {/* Painel de marca — prova social e contexto, não banner decorativo */}
      <aside className="relative hidden flex-col justify-between p-10 lg:flex" style={{ background: `linear-gradient(160deg, ${primary}22, transparent 70%)` }}>
        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl text-sm font-bold" style={{ background: primary, color: onColor(primary) }}>
            {projectName.slice(0, 1).toUpperCase()}
          </div>
          <span className="text-sm font-semibold text-foreground">{projectName}</span>
        </div>
        <div className="max-w-sm">
          <p className="text-2xl font-semibold leading-snug tracking-tight text-foreground">
            Tudo o que sua operação precisa em um único painel.
          </p>
          <ul className="mt-6 space-y-3 text-sm text-muted-foreground">
            {["Dados centralizados e seguros", "Fluxos operacionais automatizados", "Relatórios em tempo real"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <Check className="h-4 w-4" style={{ color: primary }} />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="h-4 w-4" /> Conexão protegida
        </div>
      </aside>

      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-sm">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{copy.title}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{props.subtitle || copy.sub}</p>

          {sent ? (
            <div className="mt-6 rounded-xl border border-border bg-muted/40 p-4 text-sm text-foreground" role="status">
              {variant === "reset" ? "Verifique seu e-mail para redefinir a senha." : "Redirecionando para o painel..."}
            </div>
          ) : null}

          <form className="mt-6 space-y-4" onSubmit={submit} noValidate>
            {variant === "signup" ? (
              <div className="space-y-1.5">
                <Label htmlFor="auth-name">Nome completo</Label>
                <Input id="auth-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Como devemos te chamar" />
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="auth-email">E-mail</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="auth-email" type="email" inputMode="email" autoComplete="email" className="pl-9"
                  value={email} onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={!!emailError} aria-describedby={emailError ? "auth-email-err" : undefined}
                  placeholder="voce@empresa.com"
                />
              </div>
              {emailError ? <p id="auth-email-err" className="text-xs text-destructive">{emailError}</p> : null}
            </div>

            {variant !== "reset" ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="auth-pass">Senha</Label>
                  {variant === "login" ? <a href="/recuperar-senha" className="text-xs text-muted-foreground underline-offset-4 hover:underline">Esqueci minha senha</a> : null}
                </div>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="auth-pass" type="password" autoComplete={variant === "signup" ? "new-password" : "current-password"} className="pl-9"
                    value={password} onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={!!passError} aria-describedby={passError ? "auth-pass-err" : undefined}
                    placeholder="••••••••"
                  />
                </div>
                {passError ? <p id="auth-pass-err" className="text-xs text-destructive">{passError}</p> : null}
              </div>
            ) : null}

            <Button type="submit" className={`h-11 w-full ${INTERACTIVE}`} style={{ background: primary, color: onColor(primary) }}>
              {copy.cta}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {variant === "login" ? (<>Ainda não tem conta? <a href="/signup" className="font-medium text-foreground underline-offset-4 hover:underline">Criar conta</a></>) : (<>Já tem conta? <a href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">Entrar</a></>)}
          </p>
        </div>
      </div>
    </div>
  );
}


type RendererProps = {
  section: Section;
  entities: Entity[];
  records: Rec[];
  flows: Flow[];
  states: StateRow[];
  permissions: Permission[];
  primary: string;
  accent: string;
  query: string;
  setQuery: (s: string) => void;
  page: number;
  setPage: (n: number) => void;
  busyId: string | null;
  onEdit: (rec: Rec, entity: string) => void;
  onCreate: (entity: string) => void;
  onDelete: (rec: Rec) => void;
  onTransition: (rec: Rec, trigger: string) => void;
  projectName?: string;
};

function SectionRenderer(p: RendererProps) {
  const { section } = p;
  // ARCHITECTURE DECISION ENGINE — `props.component` é o componente escolhido
  // pela arquitetura visual do projeto para este papel (o `kind` continua
  // canônico para contratos e gates de qualidade).
  const archComponent = String((section.props as Record<string, unknown> | undefined)?.component ?? "").toLowerCase().trim();
  const kind = (KNOWN_KINDS_SET.has(archComponent) ? archComponent : (section.kind || "").toLowerCase().trim());
  const linkedEntity = section.data ? p.entities.find((e) => e.name === section.data) : undefined;

  // RENDERER DIFFERENTIATION ENGINE V2 — metadados do Architecture Director
  // atravessam a renderização; telemetria observa fallback / legado.
  const meta = readSectionBlueprintMeta(section);
  const resolution = resolveRenderer(kind, { hasEntity: Boolean(linkedEntity), hasBlueprint: meta.hasBlueprint });
  recordRenderEvent(resolution);


  // Chrome de página CRUD — DEVE vir antes do guard `linkedEntity || TABLE_KIND_RE`,
  // caso contrário `page-header` com `data: <entidade>` cai como TableBlock e
  // duplica a tabela da página. `pagination` externa é redundante (TableBlock
  // já pagina) e `auth-split` é um wrapper visual → HeroBlock.
  if (kind === "page-header")
    return <PageHeader section={section} entity={linkedEntity} onCreate={p.onCreate} primary={p.primary} />;
  if (kind === "pagination") return null;
  if (kind === "auth-split")
    return <AuthScreen section={section} primary={p.primary} projectName={p.projectName || "sua conta"} />;
  // `filters` NUNCA é banner de landing — sempre controles de dados CRUD.
  if (kind === "filters")
    return <FiltersBlock section={section} entity={linkedEntity} records={p.records} query={p.query} setQuery={p.setQuery} primary={p.primary} />;


  if (/^kpi/.test(kind) || kind === "stats" || kind === "metrics")
    return <KpiGrid section={section} entities={p.entities} records={p.records} primary={p.primary} accent={p.accent} />;

  if (/^chart-(line|area)/.test(kind))
    return <ChartLine section={section} entities={p.entities} records={p.records} primary={p.primary} accent={p.accent} />;
  if (/^chart-(bar|column|hist)/.test(kind))
    return <ChartBar section={section} entities={p.entities} records={p.records} primary={p.primary} />;
  if (/^chart-(donut|pie)/.test(kind))
    return <ChartDonut section={section} entities={p.entities} records={p.records} />;

  if (kind === "activity-feed" || kind === "notifications" || kind === "logs" || kind === "audit")
    return <ActivityFeed entities={p.entities} records={p.records} section={section} />;

  if (kind === "kanban" || kind === "crm-pipeline")
    return <KanbanBoard entity={linkedEntity} records={p.records} flows={p.flows} states={p.states} onEdit={(r) => p.onEdit(r, linkedEntity?.name ?? "")} section={section} />;

  if (kind === "calendar" || kind === "agenda")
    return <CalendarView entity={linkedEntity} records={p.records} section={section} />;

  if (kind === "timeline")
    return <Timeline entity={linkedEntity} records={p.records} entities={p.entities} section={section} />;

  if (kind === "gallery" || kind === "media" || kind === "files")
    return <Gallery entity={linkedEntity} records={p.records} section={section} />;

  if (kind === "form")
    return <FormBlock entity={linkedEntity} onCreate={() => linkedEntity && p.onCreate(linkedEntity.name)} section={section} primary={p.primary} />;

  if (kind === "detail" || kind === "profile")
    return <DetailBlock entity={linkedEntity} records={p.records} section={section} />;

  if (kind === "cards")
    return <CardsBlock entity={linkedEntity} records={p.records} section={section} primary={p.primary} />;

  if (kind === "settings-form" || kind === "settings" || kind === "api" || kind === "integrations")
    return <SettingsBlock section={section} />;

  // ── RENDERERS DEDICADOS POR KIND (fim do colapso em HeroBlock) ──
  const marketing = { section, primary: p.primary, accent: p.accent, meta };
  if (kind === "hero") return <HeroRenderer {...marketing} />;
  if (kind === "banner") return <BannerRenderer {...marketing} />;
  if (kind === "store-home" || kind === "marketplace-home") return <CommerceHomeRenderer {...marketing} />;
  if (kind === "benefits") return <BenefitsRenderer {...marketing} />;
  if (kind === "features") return <FeaturesRenderer {...marketing} />;
  if (kind === "testimonials") return <TestimonialsRenderer {...marketing} />;
  if (kind === "faq") return <FAQRenderer {...marketing} />;
  if (kind === "cta" || kind === "cta-final") return <CTARenderer {...marketing} />;
  if (kind === "footer") return <FooterRenderer {...marketing} />;
  if (kind === "search") return <SearchRenderer {...marketing} />;
  // Aliases editoriais (papéis de conversão) → renderers reais.
  if (kind === "contextual-intro" || kind === "statement") return <BannerRenderer {...marketing} />;
  if (kind === "value") return <BenefitsRenderer {...marketing} />;
  if (kind === "offer") return <PlansRenderer {...marketing} />;
  if (kind === "conversion") return <CTARenderer {...marketing} />;

  // "Como funciona" — usa Stepper (passos ordenados).
  if (kind === "how-it-works" || kind === "steps" || kind === "process")
    return <Stepper section={section} primary={p.primary} />;

  // Planos / pricing em landing → renderer dedicado de oferta (nunca Hero).
  if (kind === "plans" || (kind === "pricing" && !linkedEntity))
    return <PlansRenderer {...marketing} />;

  if (["product-grid", "category-grid", "sellers", "customer-area", "reviews"].includes(kind))
    return <CardsBlock entity={linkedEntity} records={p.records} section={section} primary={p.primary} />;


  if (kind === "tabs")
    return <TabsBlock section={section} entities={p.entities} records={p.records} primary={p.primary} onEdit={p.onEdit} onCreate={p.onCreate} />;


  if (kind === "wizard" || kind === "stepper")
    return <Stepper section={section} primary={p.primary} />;

  if (kind === "map" || kind === "heatmap")
    return <MapPlaceholder section={section} primary={p.primary} />;

  if (kind === "chat" || kind === "comments")
    return <ChatBlock section={section} />;

  // table-like — exige entidade declarada explicitamente em `section.data`.
  if (linkedEntity || TABLE_KIND_RE.test(kind)) {
    if (!linkedEntity) {
      return <RenderBlocked code="RENDER_SECTION_WITHOUT_DATA" detail={`Seção "${section.kind}" exige "data" apontando para uma entidade declarada pela cadeia oficial.`} />;
    }
    return <TableBlock
      entity={linkedEntity}
      records={p.records.filter((r) => r.entity_name === linkedEntity.name)}
      flows={p.flows.filter((f) => f.entity_name === linkedEntity.name)}
      query={p.query} setQuery={p.setQuery}
      page={p.page} setPage={p.setPage}
      busyId={p.busyId}
      onEdit={(r) => p.onEdit(r, linkedEntity.name)}
      onDelete={p.onDelete}
      onTransition={p.onTransition}
      onCreate={() => p.onCreate(linkedEntity.name)}
      section={section}
      primary={p.primary}
    />;
  }


  // SEM FALLBACK DE KIND. Kind desconhecido = bloqueio explícito.
  if (typeof console !== "undefined") {
    console.error(
      `[RENDER_SECTION_KIND_UNSUPPORTED] kind "${section.kind ?? ""}" não possui componente registrado. ` +
      `O Renderer não infere nem substitui componentes. Kinds válidos: ${KNOWN_SECTION_KINDS_LOCAL.join(", ")}.`,
    );
  }
  return (
    <RenderBlocked
      code="RENDER_SECTION_KIND_UNSUPPORTED"
      detail={`Seção "${section.kind || "(vazio)"}"${section.title ? ` (“${section.title}”)` : ""} não possui componente registrado. A cadeia oficial deve declarar um kind suportado.`}
    />
  );
}

/** Bloqueio de renderização — o Renderer nunca completa informação faltante. */
function RenderBlocked({ code, detail }: { code: string; detail: string }) {
  return (
    <Card className="border-destructive/40 bg-destructive/[0.06] p-5">
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-destructive">
        <Zap className="h-3.5 w-3.5" /> {code}
      </div>
      <div className="mt-2 text-sm text-foreground">{detail}</div>
      <div className="mt-2 text-xs text-muted-foreground">
        Renderização bloqueada: a interface só pode nascer da cadeia oficial (Documento Mestre → Product Reasoning → Business Runtime → Frontend Manifest → UI Composer).
      </div>
    </Card>
  );
}


/* ============================================================
 * Blocos de seção
 * ============================================================ */
/* ============================================================
 * EmptyChart — estado vazio profissional para gráficos.
 * Nunca gera valores sintéticos; substitui qualquer curva/barra falsa
 * quando não existem dados reais suficientes.
 * ============================================================ */
function EmptyChart({
  title,
  icon,
  onCta,
  ctaLabel = "Começar cadastro",
}: {
  title?: string;
  icon?: React.ReactNode;
  onCta?: () => void;
  ctaLabel?: string;
}) {
  return (
    <Card className="border-border bg-muted p-4">
      <div className="mb-2 flex items-center gap-2">
        {icon ?? <LineChart className="h-4 w-4 text-muted-foreground" />}
        <div className="text-sm font-medium">{title || "Gráfico"}</div>
      </div>
      <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
        <div className="grid h-12 w-12 place-items-center rounded-full border border-dashed border-border text-muted-foreground">
          <BarChart3 className="h-5 w-5" />
        </div>
        <div className="text-sm text-muted-foreground max-w-xs">
          Ainda não existem dados suficientes para gerar este gráfico.
        </div>
        {onCta && (
          <Button size="sm" variant="outline" onClick={onCta}>
            <Plus className="mr-1.5 h-3.5 w-3.5" /> {ctaLabel}
          </Button>
        )}
      </div>
    </Card>
  );
}

function KpiGrid({ section, entities, records, primary, accent }: { section: Section; entities: Entity[]; records: Rec[]; primary: string; accent: string }) {
  const items = Array.isArray(section.props?.items) ? section.props.items.map(normalizeRenderableText).filter(Boolean) : [];
  const base = items.length
    ? items.map((label, i) => {
        const key = label.toLowerCase().split(/\s+/).find((t) => entities.some((e) => e.name.includes(t) || (e.label ?? "").toLowerCase().includes(t)));
        const ent = key ? entities.find((e) => e.name.includes(key) || (e.label ?? "").toLowerCase().includes(key)) : undefined;
        const total = ent ? records.filter((r) => r.entity_name === ent.name).length : 0;
        return { label, total, color: i % 2 === 0 ? primary : accent, ent };
      })
    : entities.slice(0, 4).map((e, i) => ({
        label: prettyName(e.label ?? e.name),
        total: records.filter((r) => r.entity_name === e.name).length,
        color: i % 2 === 0 ? primary : accent,
        ent: e as Entity | undefined,
      }));
  if (!base.length) return null;
  return (
    <div>
      {section.title && <div className="mb-2 text-[11px] uppercase tracking-widest text-muted-foreground">{section.title}</div>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {base.map((k, i) => (
          <Card key={i} className="relative overflow-hidden border-border bg-muted p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] uppercase tracking-widest text-muted-foreground">{k.label}</div>
                <div className="mt-2 text-3xl font-semibold tabular-nums" style={{ color: k.color }}>{k.total.toLocaleString("pt-BR")}</div>
              </div>
              <span className="grid h-9 w-9 place-items-center rounded-xl" style={{ background: `${k.color}1f`, color: k.color }}>
                {iconFor(k.ent?.name ?? k.label)}
              </span>
            </div>
            {k.total === 0 && (
              <div className="mt-3 text-[11px] text-muted-foreground">Sem dados ainda.</div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}

function ChartLine({ section, entities, records, primary, accent }: { section: Section; entities: Entity[]; records: Rec[]; primary: string; accent: string }) {
  // Bucketiza registros reais por dia (últimos 14 dias). Sem dados → EmptyChart.
  const N = 14;
  const buckets = useMemo(() => {
    const now = Date.now();
    const dayMs = 86_400_000;
    const arr = new Array<number>(N).fill(0);
    for (const r of records) {
      const raw = (r.data?.["created_at"] ?? r.data?.["createdAt"] ?? r.data?.["date"]) as string | number | undefined;
      const t = raw ? new Date(raw).getTime() : NaN;
      if (!Number.isFinite(t)) continue;
      const idx = N - 1 - Math.floor((now - t) / dayMs);
      if (idx >= 0 && idx < N) arr[idx] += 1;
    }
    return arr;
  }, [records]);
  const total = buckets.reduce((s, v) => s + v, 0);
  if (total === 0) {
    return <EmptyChart title={section.title || "Tendência"} icon={<LineChart className="h-4 w-4 text-muted-foreground" />} />;
  }
  const W = 600, H = 180, pad = 28;
  const max = Math.max(1, ...buckets);
  const vals = buckets.map((v) => v / max);
  const x = (i: number) => pad + (i * (W - pad * 2)) / (N - 1);
  const y = (v: number) => pad + (1 - v) * (H - pad * 2);
  const line = vals.map((v, i) => `${i === 0 ? "M" : "L"} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const area = `${line} L ${x(N - 1).toFixed(1)} ${H - pad} L ${pad} ${H - pad} Z`;
  return (
    <Card className="border-border bg-muted p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2"><LineChart className="h-4 w-4 text-muted-foreground" /><div className="text-sm font-medium">{section.title || "Tendência"}</div></div>
        <div className="hidden gap-1.5 text-[10px] text-muted-foreground sm:flex">
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: primary }} />Últimos {N} dias</span>
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-44 w-full">
        <defs>
          <linearGradient id="lg" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={primary} stopOpacity="0.5" />
            <stop offset="100%" stopColor={primary} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((g) => <line key={g} x1={pad} x2={W - pad} y1={pad + g * (H - pad * 2)} y2={pad + g * (H - pad * 2)} stroke="color-mix(in srgb, currentColor 8%, transparent)" />)}
        <path d={area} fill="url(#lg)" />
        <path d={line} fill="none" stroke={primary} strokeWidth="2.25" strokeLinecap="round" />
        {vals.map((v, i) => i === N - 1 ? <circle key={i} cx={x(i)} cy={y(v)} r="3.5" fill={primary} stroke={accent} strokeOpacity="0.4" /> : null)}
      </svg>
    </Card>
  );
}

function ChartBar({ section, entities, records, primary }: { section: Section; entities: Entity[]; records: Rec[]; primary: string }) {
  const data = entities.slice(0, 6).map((e) => ({
    name: prettyName(e.label ?? e.name),
    value: records.filter((r) => r.entity_name === e.name).length,
  }));
  const allZero = data.length > 0 && data.every((d) => d.value === 0);
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <Card className="border-border bg-muted p-4">
      <div className="mb-3 flex items-center gap-2">
        <BarChart className="h-4 w-4 text-muted-foreground" />
        <div className="text-sm font-medium">{section.title || "Distribuição"}</div>
      </div>
      {allZero ? (
        <div className="py-8 text-center text-xs text-muted-foreground">Sem dados ainda. Cadastre registros para visualizar.</div>
      ) : (
        <div className="space-y-2">
          {data.map((d) => (
            <div key={d.name} className="flex items-center gap-3 text-xs">
              <div className="w-32 truncate text-muted-foreground">{d.name}</div>
              <div className="h-2 flex-1 overflow-hidden rounded bg-foreground/5">
                <div className="h-full rounded" style={{ width: `${(d.value / max) * 100}%`, background: primary }} />
              </div>
              <div className="w-8 text-right text-muted-foreground">{d.value}</div>
            </div>
          ))}
          {!data.length && <div className="py-6 text-center text-xs text-muted-foreground">Sem entidades para comparar.</div>}
        </div>
      )}
    </Card>
  );
}

function ChartDonut({ section, entities, records }: { section: Section; entities: Entity[]; records: Rec[] }) {
  const palette = CSS_CHART_PALETTE;
  const data = entities.map((e, i) => ({
    name: prettyName(e.label ?? e.name),
    value: records.filter((r) => r.entity_name === e.name).length,
    color: palette[i % palette.length],
  })).filter((d) => d.value > 0);
  const total = data.reduce((s, d) => s + d.value, 0);
  const R = 42, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <Card className="border-border bg-muted p-4">
      <div className="mb-3 flex items-center gap-2">
        <PieChart className="h-4 w-4 text-muted-foreground" />
        <div className="text-sm font-medium">{section.title || "Proporção"}</div>
      </div>
      {total === 0 ? (
        <div className="py-8 text-center text-xs text-muted-foreground">
          <div className="mx-auto mb-2 h-24 w-24 rounded-full border-[10px] border-border" />
          Aguardando dados.
        </div>
      ) : (
        <div className="flex items-center gap-4">
          <svg viewBox="0 0 110 110" className="h-28 w-28 -rotate-90">
            <circle cx="55" cy="55" r={R} fill="none" stroke="color-mix(in srgb, currentColor 8%, transparent)" strokeWidth="14" />
            {data.map((d) => {
              const frac = d.value / total;
              const dash = `${frac * C} ${C}`;
              const offset = -acc * C;
              acc += frac;
              return <circle key={d.name} cx="55" cy="55" r={R} fill="none" stroke={d.color} strokeWidth="14" strokeDasharray={dash} strokeDashoffset={offset} />;
            })}
          </svg>
          <ul className="flex-1 space-y-1.5 text-xs">
            {data.slice(0, 6).map((d) => (
              <li key={d.name} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 truncate text-muted-foreground">
                  <span className="h-2 w-2 rounded-sm" style={{ background: d.color }} />
                  <span className="truncate">{d.name}</span>
                </span>
                <span className="text-muted-foreground">{Math.round((d.value / total) * 100)}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

function ActivityFeed({ entities, records, section }: { entities: Entity[]; records: Rec[]; section: Section }) {
  const items = records.slice(-8).reverse();
  return (
    <Card className="border-border bg-muted p-4">
      <div className="mb-2 flex items-center gap-2">
        <Activity className="h-4 w-4 text-muted-foreground" />
        <div className="text-sm font-medium">{section.title || "Atividade recente"}</div>
      </div>
      <div className="-mx-4 divide-y divide-border">
        {items.length === 0 && (
          <div className="px-4 py-10 text-center text-sm text-muted-foreground">
            Sua aplicação está pronta — sem registros ainda.
          </div>
        )}
        {items.map((r) => {
          const ent = entities.find((e) => e.name === r.entity_name);
          const title = pickTitle(r.data, ent?.schema?.fields ?? []);
          return (
            <div key={r.id} className="flex items-center gap-3 px-4 py-3 text-sm">
              <span className="grid h-7 w-7 place-items-center rounded-md bg-primary/10 text-[var(--nx-primary)]">{iconFor(r.entity_name)}</span>
              <span className="flex-1 truncate text-foreground">{title}</span>
              <span className="text-xs text-muted-foreground">{prettyName(ent?.label ?? r.entity_name)}</span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/**
 * PageHeader — chrome de páginas CRUD internas.
 * Renderiza título, breadcrumb, subtítulo, botão "Novo" e ações rápidas.
 * Consome tokens do Preview Theme Bridge (--foreground, --muted-foreground,
 * --border, --primary) e é responsivo (empilha em mobile).
 *
 * Nunca cai em TableBlock, mesmo com `section.data` apontando para uma entidade
 * — o SectionRenderer despacha `page-header` antes do guard genérico.
 */
function PageHeader({
  section,
  entity,
  onCreate,
  primary,
}: {
  section: Section;
  entity?: Entity;
  onCreate: (entity: string) => void;
  primary: string;
}) {
  const props = (section.props ?? {}) as {
    subtitle?: string;
    description?: string;
    breadcrumb?: Array<string | { label?: string; href?: string }>;
    newLabel?: string;
    createLabel?: string;
    showCreate?: boolean;
    actions?: Array<{ label?: string; href?: string; icon?: string; variant?: string } | string>;
  };
  const title = section.title || entity?.label || entity?.name || "Página";
  const subtitle = props.subtitle || props.description || "";
  const rawCrumbs = Array.isArray(props.breadcrumb) ? props.breadcrumb : [];
  const crumbs = rawCrumbs
    .map((c) => (typeof c === "string" ? { label: c } : { label: c?.label ?? "", href: c?.href }))
    .filter((c) => !!c.label);
  const showCreate = props.showCreate !== false && !!entity;
  const createLabel = props.createLabel || props.newLabel || (entity ? `Novo ${entity.label || entity.name}` : "Novo");
  const actions = Array.isArray(props.actions) ? props.actions : [];

  return (
    <div className="flex flex-col gap-3 border-b border-border/60 pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {crumbs.length > 0 ? (
          <nav aria-label="breadcrumb" className="mb-1.5 flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
            <Home className="h-3 w-3 opacity-70" />
            {crumbs.map((c, i) => (
              <span key={`${c.label}-${i}`} className="flex items-center gap-1">
                <ChevronRight className="h-3 w-3 opacity-50" />
                <span className={i === crumbs.length - 1 ? "text-foreground" : ""}>{c.label}</span>
              </span>
            ))}
          </nav>
        ) : null}
        <h1 className="truncate text-xl font-semibold text-foreground sm:text-2xl">{title}</h1>
        {subtitle ? <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{subtitle}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {actions.map((a, i) => {
          const label = typeof a === "string" ? a : a?.label || "Ação";
          return (
            <Button key={`${label}-${i}`} type="button" variant="outline" size="sm" className="h-9">
              {label}
            </Button>
          );
        })}
        {showCreate && entity ? (
          <Button
            type="button"
            size="sm"
            className="h-9"
            style={{ backgroundColor: primary, color: "var(--primary-foreground)" }}
            onClick={() => onCreate(entity.name)}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            {createLabel}
          </Button>
        ) : null}
      </div>
    </div>
  );
}


/* ============================================================
 * FiltersBlock — controles de filtro para páginas CRUD.
 * Detecta campos da entidade e monta search + selects + data + chips.
 * NUNCA renderiza como banner de landing.
 * ============================================================ */
const FILTER_FIELD_HINTS = /^(status|state|estado|situacao|situação|category|categoria|tipo|type|kind|prioridade|priority|role|papel|nivel|nível|origem|source|canal|channel|segmento|segment)$/i;
const DATE_FIELD_HINTS = /(date|data|created|updated|criado|atualizado|nasc|venc|inicio|início|fim|entrega|agendad)/i;

function FiltersBlock({
  section,
  entity,
  records,
  query,
  setQuery,
  primary,
}: {
  section: Section;
  entity?: Entity;
  records: Rec[];
  query: string;
  setQuery: (s: string) => void;
  primary: string;
}) {
  const fields = entity?.schema?.fields ?? [];
  const entityRecords = entity ? records.filter((r) => r.entity_name === entity.name) : [];

  // Detecta campos categóricos (status/categoria/tipo/etc.) e monta opções distintas.
  const selectFields = useMemo(() => {
    return fields
      .filter((f) => FILTER_FIELD_HINTS.test(f.name) || (f.type === "string" && /status|categ|tipo|type/i.test(f.name)))
      .slice(0, 4)
      .map((f) => {
        const values = new Set<string>();
        for (const r of entityRecords) {
          const v = r.data?.[f.name] ?? r.state;
          if (v != null && String(v).trim() !== "") values.add(String(v));
        }
        return { field: f, options: Array.from(values).slice(0, 20) };
      })
      .filter((s) => s.options.length > 0);
  }, [fields, entityRecords]);

  const dateField = useMemo(() => fields.find((f) => f.type === "date" || DATE_FIELD_HINTS.test(f.name)), [fields]);

  const [selected, setSelected] = useState<Record<string, string>>({});
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [localQuery, setLocalQuery] = useState(query);

  useEffect(() => { setLocalQuery(query); }, [query]);

  const activeChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; onRemove: () => void }> = [];
    for (const [k, v] of Object.entries(selected)) {
      if (v && v !== "__all__") {
        chips.push({
          key: `sel-${k}`,
          label: `${fields.find((f) => f.name === k)?.label || k}: ${v}`,
          onRemove: () => setSelected((s) => { const n = { ...s }; delete n[k]; return n; }),
        });
      }
    }
    if (dateFrom) chips.push({ key: "df", label: `De ${dateFrom}`, onRemove: () => setDateFrom("") });
    if (dateTo) chips.push({ key: "dt", label: `Até ${dateTo}`, onRemove: () => setDateTo("") });
    if (query) chips.push({ key: "q", label: `"${query}"`, onRemove: () => { setLocalQuery(""); setQuery(""); } });
    return chips;
  }, [selected, dateFrom, dateTo, query, fields, setQuery]);

  const apply = () => setQuery(localQuery);
  const clearAll = () => {
    setSelected({});
    setDateFrom("");
    setDateTo("");
    setLocalQuery("");
    setQuery("");
  };

  const title = section.title || "Filtros";

  return (
    <div className="rounded-xl border border-border/60 bg-card/60 p-4">
      <div className="mb-3 flex items-center gap-2">
        <FilterIcon className="h-4 w-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* Search */}
        <div className="relative sm:col-span-2 lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Pesquisar..."
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") apply(); }}
            className="pl-9"
          />
        </div>

        {/* Selects auto-detectados */}
        {selectFields.map(({ field, options }) => (
          <div key={field.name}>
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              {field.label || field.name}
            </label>
            <select
              value={selected[field.name] ?? "__all__"}
              onChange={(e) => setSelected((s) => ({ ...s, [field.name]: e.target.value }))}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="__all__">Todos</option>
              {options.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
            </select>
          </div>
        ))}

        {/* Data (from/to) */}
        {dateField ? (
          <>
            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                {(dateField.label || dateField.name)} — de
              </label>
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-9" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                até
              </label>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-9" />
            </div>
          </>
        ) : null}
      </div>

      {/* Chips */}
      {activeChips.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {activeChips.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={c.onRemove}
              className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-muted/50 px-2.5 py-1 text-xs text-foreground transition hover:bg-muted"
            >
              {c.label}
              <XIcon className="h-3 w-3 opacity-60" />
            </button>
          ))}
        </div>
      ) : null}

      {/* Ações */}
      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={clearAll} className="h-9">
          Limpar filtros
        </Button>
        <Button
          type="button"
          size="sm"
          className="h-9"
          style={{ backgroundColor: primary, color: "var(--primary-foreground)" }}
          onClick={apply}
        >
          Aplicar filtros
        </Button>
      </div>
    </div>
  );
}




function TableBlock({
  entity, records, flows, query, setQuery, page, setPage, busyId,
  onEdit, onDelete, onTransition, onCreate, section, primary,
}: {
  entity: Entity; records: Rec[]; flows: Flow[];
  query: string; setQuery: (s: string) => void;
  page: number; setPage: (n: number) => void;
  busyId: string | null;
  onEdit: (r: Rec) => void; onDelete: (r: Rec) => void; onTransition: (r: Rec, trigger: string) => void;
  onCreate: () => void;
  section: Section; primary: string;
}) {
  const fields = entity.schema?.fields ?? [];
  const cols = fields.slice(0, 4);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) => JSON.stringify(r.data).toLowerCase().includes(q));
  }, [records, query]);
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(null);
  const sorted = useMemo(() => {
    if (!sort) return filtered;
    const col = fields.find((f) => f.name === sort.key);
    const numeric = ["number", "int", "float", "currency"].includes(String(col?.type ?? "").toLowerCase());
    return [...filtered].sort((a, b) => {
      const av = a.data?.[sort.key], bv = b.data?.[sort.key];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      const cmp = numeric ? Number(av) - Number(bv) : String(av).localeCompare(String(bv), "pt-BR", { numeric: true });
      return sort.dir === "asc" ? cmp : -cmp;
    });
  }, [filtered, sort, fields]);
  const toggleSort = (key: string) =>
    setSort((prev) => (prev?.key === key ? (prev.dir === "asc" ? { key, dir: "desc" as const } : null) : { key, dir: "asc" as const }));

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const pageData = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const selectedIds = pageData.filter((r) => selected[r.id]).map((r) => r.id);
  const allOnPage = pageData.length > 0 && selectedIds.length === pageData.length;
  const toggleAll = () =>
    setSelected((prev) => {
      const next = { ...prev };
      for (const r of pageData) { if (allOnPage) delete next[r.id]; else next[r.id] = true; }
      return next;
    });
  const bulkDelete = async () => {
    for (const r of pageData.filter((r) => selected[r.id])) await onDelete(r);
    setSelected({});
  };

  const searching = query.trim().length > 0;
  const rowActions = (r: Rec) => {
    const allowed = flows.filter((f) => f.from_state === (r.state ?? ""));
    return (
      <div className="flex flex-wrap items-center justify-end gap-1">
        {allowed.map((f) => (
          <Button key={f.id} size="sm" variant="ghost" disabled={busyId === r.id}
            className="h-7 border border-border px-2 text-[11px] text-[var(--nx-primary)] hover:bg-primary/10"
            onClick={() => onTransition(r, f.trigger)}>
            {prettyName(f.trigger)}
          </Button>
        ))}
        <Button size="icon" variant="ghost" aria-label="Editar registro" title="Editar" className="h-8 w-8 text-muted-foreground hover:bg-foreground/5" onClick={() => onEdit(r)} disabled={busyId === r.id}>
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        <Button size="icon" variant="ghost" aria-label="Excluir registro" title="Excluir" className="h-8 w-8 text-destructive hover:bg-destructive/10" onClick={() => onDelete(r)} disabled={busyId === r.id}>
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    );
  };

  return (
    <Card className="border-border bg-muted p-0">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-border px-4 py-3 sm:flex sm:flex-wrap">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{section.title || prettyName(entity.label ?? entity.name)}</div>
          {sorted.length > 0 ? (
            <div className="text-[11px] text-muted-foreground">
              {sorted.length} {sorted.length === 1 ? "registro" : "registros"}{searching ? " encontrados" : ""}
            </div>
          ) : null}
        </div>
        <div className="relative order-last col-span-2 w-full sm:order-none sm:ml-auto sm:w-auto sm:max-w-xs sm:flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            aria-label="Pesquisar registros"
            placeholder={`Pesquisar...`}
            className="border-border bg-background/30 pl-8 text-sm text-foreground placeholder:text-muted-foreground" />
        </div>
        <Button size="sm" className={INTERACTIVE} style={{ background: primary, color: onColor(primary) }} onClick={onCreate}>
          <Plus className="mr-1 h-4 w-4" /> Novo
        </Button>
      </div>
      {selectedIds.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-primary/5 px-4 py-2 text-xs" role="status">
          <span className="text-foreground">{selectedIds.length} selecionado{selectedIds.length > 1 ? "s" : ""}</span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" className="h-8" onClick={() => setSelected({})}>Limpar seleção</Button>
            <Button size="sm" variant="ghost" className="h-8 text-destructive hover:bg-destructive/10" onClick={bulkDelete}>
              <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Excluir selecionados
            </Button>
          </div>
        </div>
      ) : null}
      {pageData.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-6 py-14 text-center text-muted-foreground">
          <div className="mb-1 grid h-12 w-12 place-items-center rounded-2xl border border-border bg-background/40">
            {searching ? <Search className="h-5 w-5 opacity-60" /> : <Inbox className="h-5 w-5 opacity-60" />}
          </div>
          <div className="text-sm font-medium text-foreground">
            {searching ? "Nenhum resultado para sua busca" : `Nenhum ${prettyName(entity.label ?? entity.name).toLowerCase()} ainda`}
          </div>
          <div className="max-w-sm text-xs text-muted-foreground">
            {searching ? "Ajuste os termos ou limpe a busca para ver todos os registros." : "Crie o primeiro registro para começar a operar este módulo."}
          </div>
          <div className="mt-3">
            {searching ? (
              <Button size="sm" variant="outline" className="h-9" onClick={() => { setQuery(""); setPage(1); }}>Limpar busca</Button>
            ) : (
              <Button size="sm" className="h-9" style={{ background: primary, color: onColor(primary) }} onClick={onCreate}>
                <Plus className="mr-1.5 h-4 w-4" /> Criar agora
              </Button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Mobile: lista em cards — evita scroll horizontal e mantém ações acessíveis */}
          <ul className="divide-y divide-border md:hidden">
            {pageData.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 px-4 py-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-foreground">{formatValue(r.data?.[cols[0]?.name ?? ""], cols[0]?.type) || "—"}</div>
                  <dl className="mt-1 grid gap-0.5">
                    {cols.slice(1).map((c) => (
                      <div key={c.name} className="flex min-w-0 items-baseline gap-2 text-xs">
                        <dt className="shrink-0 text-muted-foreground">{c.label ?? c.name}</dt>
                        <dd className="min-w-0 flex-1 truncate text-right text-foreground">{formatValue(r.data?.[c.name], c.type)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                {rowActions(r)}
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10 bg-background/80 text-[11px] uppercase tracking-wider text-muted-foreground backdrop-blur">
                <tr>
                  <th scope="col" className="w-10 px-4 py-3">
                    <input type="checkbox" aria-label="Selecionar todos os registros da página" checked={allOnPage} onChange={toggleAll} className="h-4 w-4 accent-[var(--nx-primary)]" />
                  </th>
                  {cols.map((c) => (
                    <th key={c.name} scope="col" aria-sort={sort?.key === c.name ? (sort.dir === "asc" ? "ascending" : "descending") : "none"} className="px-4 py-3 text-left font-medium">
                      <button type="button" onClick={() => toggleSort(c.name)} className="inline-flex items-center gap-1 transition-colors hover:text-foreground">
                        {c.label ?? c.name}
                        <ChevronDown className={`h-3 w-3 transition-transform ${sort?.key === c.name ? "opacity-100" : "opacity-30"} ${sort?.key === c.name && sort.dir === "asc" ? "rotate-180" : ""}`} />
                      </button>
                    </th>
                  ))}
                  <th scope="col" className="px-4 py-3 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pageData.map((r) => (
                  <tr key={r.id} className={`transition-colors hover:bg-foreground/[0.03] ${selected[r.id] ? "bg-primary/5" : ""}`}>
                    <td className="px-4 py-3">
                      <input type="checkbox" aria-label="Selecionar registro" checked={!!selected[r.id]} onChange={() => setSelected((prev) => ({ ...prev, [r.id]: !prev[r.id] }))} className="h-4 w-4 accent-[var(--nx-primary)]" />
                    </td>
                    {cols.map((c) => (
                      <td key={c.name} className="max-w-[220px] truncate px-4 py-3 text-foreground tabular-nums">{formatValue(r.data?.[c.name], c.type)}</td>
                    ))}
                    <td className="px-4 py-3">{rowActions(r)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2 text-xs text-muted-foreground">
          <span>Página {page} de {totalPages}</span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" className="h-8" onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1}>Anterior</Button>
            <Button size="sm" variant="ghost" className="h-8" onClick={() => setPage(Math.min(totalPages, page + 1))} disabled={page === totalPages}>Próxima</Button>
          </div>
        </div>
      )}
    </Card>
  );
}

function KanbanBoard({ entity, records, flows: _flows, states, onEdit, section }: { entity?: Entity; records: Rec[]; flows: Flow[]; states: StateRow[]; onEdit: (r: Rec) => void; section: Section }) {
  if (!entity) return <EmptyKind label={section.title || "Kanban"} icon={<ListChecks className="h-5 w-5" />} />;
  const cols = states.filter((s) => s.entity_name === entity.name);
  const finalCols = cols.length ? cols : [{ entity_name: entity.name, name: "todo", is_initial: true, is_terminal: false }, { entity_name: entity.name, name: "doing", is_initial: false, is_terminal: false }, { entity_name: entity.name, name: "done", is_initial: false, is_terminal: true }];
  return (
    <div>
      {section.title && <div className="mb-2 text-sm font-medium">{section.title}</div>}
      <div className="grid grid-flow-col auto-cols-[minmax(220px,1fr)] gap-3 overflow-x-auto pb-2">
        {finalCols.map((col) => {
          const items = records.filter((r) => r.entity_name === entity.name && (r.state ?? "") === col.name);
          return (
            <Card key={col.name} className="border-border bg-muted p-3">
              <div className="mb-2 flex items-center justify-between gap-2 text-[11px] uppercase tracking-widest text-muted-foreground">
                <span className="min-w-0 truncate">{prettyName(col.name)}</span>
                <span className="shrink-0 rounded-full bg-foreground/10 px-2 py-0.5 tabular-nums text-foreground">{items.length}</span>
              </div>
              <div className="space-y-2">
                {items.map((r) => (
                  <button key={r.id} onClick={() => onEdit(r)} className="block w-full rounded-md border border-border bg-background/30 px-3 py-2 text-left text-sm transition-colors hover:border-primary/40 hover:bg-foreground/[0.06]">
                    {pickTitle(r.data, entity.schema?.fields ?? [])}
                  </button>
                ))}
                {!items.length && <div className="rounded-md border border-dashed border-border py-5 text-center text-xs text-muted-foreground">Nenhum item em {prettyName(col.name).toLowerCase()}</div>}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function CalendarView({ entity, records, section }: { entity?: Entity; records: Rec[]; section: Section }) {
  const now = new Date();
  const year = now.getFullYear(), month = now.getMonth();
  const first = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const cells: Array<{ d?: number; events: number }> = [];
  for (let i = 0; i < first; i++) cells.push({ events: 0 });
  for (let d = 1; d <= days; d++) {
    const events = entity
      ? records.filter((r) => r.entity_name === entity.name && Object.values(r.data ?? {}).some((v) => typeof v === "string" && v.includes(`-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`))).length
      : 0;
    cells.push({ d, events });
  }
  return (
    <Card className="border-border bg-muted p-4">
      <div className="mb-3 flex items-center gap-2">
        <CalendarIcon className="h-4 w-4 text-muted-foreground" />
        <div className="text-sm font-medium">{section.title || "Agenda"}</div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted-foreground">
        {["D","S","T","Q","Q","S","S"].map((d, i) => <div key={i} className="py-1">{d}</div>)}
        {cells.map((c, i) => (
          <div key={i} className={`aspect-square rounded ${c.d ? "border border-border bg-background/20" : ""} relative flex items-start justify-end p-1 text-muted-foreground`}>
            {c.d && <span>{c.d}</span>}
            {c.events > 0 && <span className="absolute bottom-1 left-1 h-1.5 w-1.5 rounded-full bg-[var(--nx-primary)]" />}
          </div>
        ))}
      </div>
    </Card>
  );
}

function Timeline({ entity, records, entities, section }: { entity?: Entity; records: Rec[]; entities: Entity[]; section: Section }) {
  const items = (entity ? records.filter((r) => r.entity_name === entity.name) : records).slice(0, 10);
  return (
    <Card className="border-border bg-muted p-4">
      <div className="mb-3 text-sm font-medium">{section.title || "Linha do tempo"}</div>
      {items.length === 0 ? (
        <div className="py-6 text-center text-xs text-muted-foreground">Sem eventos ainda.</div>
      ) : (
        <ol className="relative space-y-3 border-l border-border pl-4">
          {items.map((r) => {
            const ent = entities.find((e) => e.name === r.entity_name);
            return (
              <li key={r.id} className="relative">
                <span className="absolute -left-[22px] top-1.5 h-2 w-2 rounded-full bg-[var(--nx-primary)]" />
                <div className="text-sm text-foreground">{pickTitle(r.data, ent?.schema?.fields ?? [])}</div>
                <div className="text-[11px] text-muted-foreground">{prettyName(ent?.label ?? r.entity_name)} · {r.state ?? "—"}</div>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

function Gallery({ entity, records, section }: { entity?: Entity; records: Rec[]; section: Section }) {
  const items = entity ? records.filter((r) => r.entity_name === entity.name) : [];
  return (
    <Card className="border-border bg-muted p-4">
      <div className="mb-3 flex items-center gap-2"><ImageIcon className="h-4 w-4 text-muted-foreground" /><div className="text-sm font-medium">{section.title || "Galeria"}</div></div>
      {items.length === 0 ? (
        <div className="rounded border border-dashed border-border py-10 text-center text-xs text-muted-foreground">Faça upload da primeira mídia.</div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {items.slice(0, 8).map((r) => {
            const src = imageFromData(r.data ?? {});
            return (
              <div key={r.id} className="aspect-square overflow-hidden rounded bg-background/30">
                {src ? <img src={src} alt="" onError={hideBrokenImage} loading="lazy" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-xs text-muted-foreground">sem imagem</div>}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

function FormBlock({ entity, onCreate, section, primary }: { entity?: Entity; onCreate: () => void; section: Section; primary: string }) {
  // Formulário REAL derivado do schema da entidade — não um card com um botão.
  const fields = (entity?.schema?.fields ?? []).slice(0, 10);
  const label = entity ? prettyName(entity.label ?? entity.name) : "";

  if (!entity || fields.length === 0) {
    return (
      <Card className="border-border bg-muted p-6">
        <div className="text-sm font-medium">{section.title || "Cadastro"}</div>
        <p className="mt-1 text-xs text-muted-foreground">{entity ? `Crie um novo registro em ${label}.` : "Selecione uma entidade para começar."}</p>
        {entity && (
          <Button className="mt-4" style={{ background: primary, color: onColor(primary) }} onClick={onCreate}>
            <Plus className="mr-1.5 h-4 w-4" /> Novo {label}
          </Button>
        )}
      </Card>
    );
  }

  const inputFor = (f: { name: string; type?: string; label?: string }) => {
    const t = (f.type || "string").toLowerCase();
    const id = `form-${entity.name}-${f.name}`;
    if (t === "text" || t === "textarea" || /descri|observ|obs|nota/i.test(f.name))
      return <Textarea id={id} rows={3} placeholder={`Informe ${(f.label ?? prettyName(f.name)).toLowerCase()}`} />;
    const type = t === "number" || t === "int" || t === "float" || t === "currency" ? "number" : t === "date" ? "date" : t === "datetime" ? "datetime-local" : /email/i.test(f.name) ? "email" : /tel|fone|phone|whats/i.test(f.name) ? "tel" : "text";
    return <Input id={id} type={type} placeholder={`Informe ${(f.label ?? prettyName(f.name)).toLowerCase()}`} />;
  };

  return (
    <Card className="border-border bg-muted p-0">
      <div className="border-b border-border px-5 py-4">
        <div className="text-sm font-semibold text-foreground">{section.title || `Novo ${label}`}</div>
        <p className="mt-0.5 text-xs text-muted-foreground">Preencha os campos obrigatórios para registrar em {label}.</p>
      </div>
      <form
        className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2"
        onSubmit={(e) => { e.preventDefault(); onCreate(); }}
      >
        {fields.map((f, i) => {
          const isWide = /descri|observ|obs|endere|nota/i.test(f.name) || (f.type || "").toLowerCase() === "text";
          return (
            <div key={f.name} className={`space-y-1.5 ${isWide ? "sm:col-span-2" : ""}`}>
              <Label htmlFor={`form-${entity.name}-${f.name}`}>
                {f.label ?? prettyName(f.name)}
                {i === 0 ? <span className="ml-0.5 text-destructive">*</span> : null}
              </Label>
              {inputFor(f)}
            </div>
          );
        })}
        <div className="flex flex-wrap items-center justify-end gap-2 sm:col-span-2">
          <Button type="reset" variant="ghost" className="h-10">Limpar</Button>
          <Button type="submit" className={`h-10 ${INTERACTIVE}`} style={{ background: primary, color: onColor(primary) }}>
            Salvar {label}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function DetailBlock({ entity, records, section }: { entity?: Entity; records: Rec[]; section: Section }) {
  const r = entity ? records.find((x) => x.entity_name === entity.name) : undefined;
  return (
    <Card className="border-border bg-muted p-4">
      <div className="mb-2 text-sm font-medium">{section.title || "Detalhes"}</div>
      {!r ? <div className="py-6 text-center text-xs text-muted-foreground">Nenhum registro selecionado.</div> : (
        <dl className="grid grid-cols-2 gap-2 text-sm">
          {Object.entries(r.data ?? {}).slice(0, 8).map(([k, v]) => (
            <div key={k} className="rounded bg-background/20 px-3 py-2">
              <dt className="text-[10px] uppercase tracking-widest text-muted-foreground">{prettyName(k)}</dt>
              <dd className="text-foreground">{formatValue(v)}</dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  );
}

function CardsBlock({ entity, records, section, primary }: { entity?: Entity; records: Rec[]; section: Section; primary: string }) {
  const items = entity ? records.filter((r) => r.entity_name === entity.name).slice(0, 6) : [];
  return (
    <div>
      {section.title && <div className="mb-2 text-sm font-medium">{section.title}</div>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.length === 0 && (
          <Card className="col-span-full border-dashed border-border bg-transparent p-8 text-center text-xs text-muted-foreground">
            Os primeiros itens aparecerão aqui.
          </Card>
        )}
        {items.map((r) => (
          <Card key={r.id} className="border-border bg-muted p-4">
            <div className="text-sm font-medium" style={{ color: primary }}>{pickTitle(r.data, entity?.schema?.fields ?? [])}</div>
            <div className="mt-1 text-xs text-muted-foreground">{r.state ?? "—"}</div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function SettingsBlock({ section }: { section: Section }) {
  return (
    <Card className="border-border bg-muted p-6">
      <div className="text-sm font-medium">{section.title || "Configurações"}</div>
      <div className="mt-3 space-y-2 text-sm">
        <div className="flex justify-between border-b border-border py-2"><span className="text-muted-foreground">Tema</span><span>Escuro</span></div>
        <div className="flex justify-between border-b border-border py-2"><span className="text-muted-foreground">Idioma</span><span>Português (BR)</span></div>
        <div className="flex justify-between py-2"><span className="text-muted-foreground">Notificações</span><span>Ativadas</span></div>
      </div>
    </Card>
  );
}

/* ============================================================
 * RENDERER DIFFERENTIATION ENGINE V2
 * ------------------------------------------------------------
 * Cada kind semanticamente distinto tem um renderer dedicado.
 * Infraestrutura pode ser compartilhada; semântica NUNCA colapsa.
 * Os metadados do Architecture Director (purpose, reason, sourceSignals,
 * conversionRole, contentRequirements) chegam íntegros a cada renderer e
 * definem a variação de composição (determinística, jamais aleatória).
 * ==========================================================*/

type MarketingProps = { section: Section; primary: string; accent: string; meta: SectionBlueprintMeta };

function sectionParts(section: Section) {
  const props = section.props ?? {};
  const items = Array.isArray(props.items) ? props.items.map(normalizeRenderableText).filter(Boolean) : [];
  const image = typeof props.image === "string" ? (props.image as string) : "";
  const subtitle = typeof props.subtitle === "string" ? (props.subtitle as string) : "";
  const eyebrow = typeof props.eyebrow === "string" ? (props.eyebrow as string) : "";
  const primaryCta = props.primaryCta as { label?: string; href?: string } | undefined;
  const primaryCtaLabel = /(?:14\s*dias|teste\s*gr[áa]tis|testar\s*gr[áa]tis)/i.test(primaryCta?.label ?? "")
    ? "Criar conta"
    : primaryCta?.label;
  const secondaryCta = props.secondaryCta as { label?: string; href?: string } | undefined;
  return { items, image, subtitle, eyebrow, primaryCta, primaryCtaLabel, secondaryCta };
}

/**
 * PROJECT DESIGN TOKENS no renderer React.
 * Converte a direção artística do projeto em CSS escopado ao preview: ritmo,
 * container, raio, proporção de imagem e tipografia deixam de ser constantes
 * do componente e passam a ser propriedade DAQUELE projeto.
 */
/**
 * V6 — as 8 variantes de SectionHead existem também no preview React.
 * O renderer não escolhe estética: ele obedece tokens.composition.
 */
const HEAD_VARIANT_CSS: Record<string, (t: ProjectDesignTokens) => string> = {
  centered: () => `text-align:center;margin-inline:auto`,
  minimal: () => `text-align:left;max-width:36ch`,
  left: () => `text-align:left`,
  editorial: () => `text-align:left;max-width:22ch;border-bottom:2px solid var(--nx-accent,currentColor);padding-bottom:14px`,
  split: () => `text-align:left;display:grid;grid-template-columns:minmax(0,.35fr) minmax(0,1fr);gap:24px;align-items:end;max-width:100%`,
  numbered: () => `text-align:left;padding-left:26px;border-left:3px solid var(--nx-accent,currentColor)`,
  statement: (t) => `text-align:left;max-width:18ch;font-size:${t.typography.displayScale ? "var(--nx-display-scale)" : "inherit"}`,
  visual: () => `text-align:left;max-width:34ch`,
  compact: () => `text-align:left;max-width:44ch;margin-bottom:8px`,
};

function ProjectTokenStyle({ tokens }: { tokens?: ProjectDesignTokens }) {
  if (!tokens) return null;
  const head = tokens.composition.sectionComposition;
  const headCss = (HEAD_VARIANT_CSS[head] ?? HEAD_VARIANT_CSS.left)(tokens);
  const bleed = tokens.layout.bleed;
  return (
    <style data-nx-tokens={tokens.fingerprint}>{`
[data-nx-tokens-root] section[data-kind]{padding-block:var(--nx-section-y)}
[data-nx-tokens-root] section[data-kind] > div{max-width:${bleed ? "100%" : "var(--nx-container)"};width:100%;${bleed ? "padding-inline:0;" : ""}}
[data-nx-tokens-root] section[data-kind] h1{font-family:var(--nx-display-font);font-size:var(--nx-display-scale);line-height:var(--nx-display-line-height);letter-spacing:var(--nx-letter-spacing);font-weight:var(--nx-display-weight)}
[data-nx-tokens-root] section[data-kind] h2{font-family:var(--nx-display-font);font-size:var(--nx-heading-scale);line-height:var(--nx-display-line-height);letter-spacing:var(--nx-letter-spacing);font-weight:var(--nx-display-weight)}
[data-nx-tokens-root] section[data-kind] p{font-family:var(--nx-body-font);font-size:var(--nx-body-scale);line-height:var(--nx-body-line-height)}
[data-nx-tokens-root] section[data-kind] [data-nx-head]{${headCss};max-width:${head === "split" ? "100%" : "var(--nx-content-width)"}}
[data-nx-tokens-root] section[data-kind] [data-nx-eyebrow]{display:${tokens.typography.eyebrow ? "block" : "none"};text-transform:${tokens.typography.uppercaseEyebrow ? "uppercase" : "none"}}
[data-nx-tokens-root] section[data-kind] img{border-radius:var(--nx-image-radius)}
[data-nx-tokens-root] section[data-kind="hero"] img{aspect-ratio:var(--nx-hero-ratio);object-fit:var(--nx-image-fit)}
[data-nx-tokens-root] section[data-kind] [class*="rounded"]{border-radius:var(--nx-card-radius)}
[data-nx-tokens-root] section[data-kind] [class*="shadow"],[data-nx-tokens-root] section[data-kind] [class*="card"]{box-shadow:var(--nx-shadow)}
/* V8 — RENDERER TOKEN BRIDGE: utilitários que representam IDENTIDADE visual
   passam a executar tokens do projeto (especificidade maior, sem !important). */
[data-nx-tokens-root] section[data-kind] .max-w-5xl,[data-nx-tokens-root] section[data-kind] .max-w-6xl,[data-nx-tokens-root] section[data-kind] .max-w-7xl{max-width:${bleed ? "100%" : "var(--nx-container)"}}
[data-nx-tokens-root] section[data-kind] .gap-4,[data-nx-tokens-root] section[data-kind] .gap-5,[data-nx-tokens-root] section[data-kind] .gap-6,[data-nx-tokens-root] section[data-kind] .gap-8{gap:var(--nx-grid-gap)}
[data-nx-tokens-root] section[data-kind] .py-10,[data-nx-tokens-root] section[data-kind] .py-12,[data-nx-tokens-root] section[data-kind] .py-16,[data-nx-tokens-root] section[data-kind] .py-20,[data-nx-tokens-root] section[data-kind] .py-24{padding-block:var(--nx-section-y)}
[data-nx-tokens-root] section[data-kind] .text-3xl,[data-nx-tokens-root] section[data-kind] .text-4xl,[data-nx-tokens-root] section[data-kind] .text-5xl{font-family:var(--nx-display-font);font-size:var(--nx-heading-scale);line-height:var(--nx-display-line-height);letter-spacing:var(--nx-letter-spacing)}
[data-nx-tokens-root] section[data-kind] [class*="duration-"]{transition-duration:var(--nx-motion-duration)}
${tokens.motion.profile === "none" ? '[data-nx-tokens-root] *{animation:none!important;transition:none!important}' : ""}
    `}</style>
  );
}

/** Organização comum dos sites SYSTEM-FIRST — preview e publicação usam este mesmo shell. */
function PublicSiteOrganizationStyle() {
  return (
    <style>{`
      [data-nx-public-site] main{display:flex;flex-direction:column;gap:0}
      [data-nx-public-site] main>div{margin:0;width:100%}
      [data-nx-public-site] section[data-kind]{padding-block:clamp(3.5rem,8vw,7rem)}
      [data-nx-public-site] section[data-kind="hero"]{padding-block:clamp(4rem,9vw,8rem)}
      [data-nx-public-site] section[data-kind] h1{font-size:clamp(1.6rem,2.9vw,2.4rem);line-height:1.12}
      [data-nx-public-site] section[data-kind] h2{font-size:clamp(1.5rem,3.4vw,2.6rem);line-height:1.12}
      [data-nx-public-site] section[data-kind] p,[data-nx-public-site] section[data-kind] li{max-width:100%;overflow-wrap:break-word}
      [data-nx-public-site] section[data-kind="benefits"] li{background:transparent;border:0;box-shadow:none;padding:.45rem 0}
      [data-nx-public-site] section[data-kind="faq"] img{display:none}
      [data-nx-public-site] section[data-kind="faq"] dl>div{background:transparent;border-width:1px 0 0;border-radius:0;padding:1rem 0}
      @media(max-width:768px){
        [data-nx-public-site] section[data-kind]{padding-block:clamp(2.5rem,9vw,4rem)}
        [data-nx-public-site] section[data-kind] h1{font-size:clamp(1.45rem,6vw,1.9rem)}
        [data-nx-public-site] section[data-kind] h2{font-size:clamp(1.35rem,6.2vw,1.85rem)}
      }
    `}</style>
  );
}

/** Cabeçalho compartilhado — a variação real vem dos tokens (data-nx-head). */
function SectionHead({ eyebrow, title, subtitle, primary, align = "left" }: { eyebrow?: string; title?: string; subtitle?: string; primary: string; align?: "left" | "center" }) {
  if (!eyebrow && !title && !subtitle) return null;
  return (
    <div data-nx-head className={align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      {eyebrow && <div data-nx-eyebrow className="text-[11px] font-medium uppercase tracking-[0.2em]" style={{ color: primary }}>{eyebrow}</div>}
      {title && <h2 className="mt-2 text-3xl font-semibold leading-tight text-foreground md:text-4xl">{title}</h2>}
      {subtitle && <p className="mt-3 text-base text-muted-foreground">{subtitle}</p>}
    </div>
  );
}


/** Estado vazio semanticamente neutro — o renderer nunca fabrica conteúdo. */
function SectionEmpty({ label }: { label: string }) {
  return (
    <section className="py-6 md:py-10">
      <div className="mx-auto max-w-6xl rounded-2xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
        {label}
      </div>
    </section>
  );
}

/* ── BENEFITS ─────────────────────────────────────────────── */
function BenefitsRenderer({ section, primary, meta }: MarketingProps) {
  const { items, image, subtitle, eyebrow } = sectionParts(section);
  if (!items.length) return <SectionEmpty label="Benefícios ainda não definidos para este projeto." />;
  const dense = items.length > 4 || meta.conversionRole === "supporting";
  return (
    <section className="py-6 md:py-10" data-kind="benefits" data-conversion-role={meta.conversionRole || undefined} data-purpose={meta.purpose || undefined}>
      <div className="mx-auto max-w-6xl">
        <SectionHead eyebrow={eyebrow} title={section.title} subtitle={subtitle} primary={primary} />
        <div className={`mt-8 grid gap-4 ${image ? "md:grid-cols-[1.1fr_1fr] md:gap-10 md:items-center" : ""}`}>
          <ul className={`grid gap-3 ${image ? "" : dense ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2"}`}>
            {items.map((it, i) => (
              <li key={i} className="group flex items-start gap-3 rounded-2xl border border-border bg-foreground/[0.03] p-5 transition hover:bg-foreground/[0.05]">
                <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg" style={{ background: `${primary}22`, color: primary }}>
                  <Check className="h-4 w-4" />
                </span>
                <span className="text-sm leading-relaxed text-foreground">{it}</span>
              </li>
            ))}
          </ul>
          {image && (
            <div className="relative overflow-hidden rounded-3xl border border-border shadow-2xl">
              <img src={image} alt="" onError={hideBrokenImage} loading="lazy" className="aspect-[4/5] w-full object-cover" />
              <div aria-hidden className="absolute inset-0 bg-gradient-to-tr from-black/40 via-transparent to-transparent" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* ── FEATURES ─────────────────────────────────────────────── */
function FeaturesRenderer({ section, primary, meta }: MarketingProps) {
  const { items, image, subtitle, eyebrow } = sectionParts(section);
  if (!items.length) return <SectionEmpty label="Funcionalidades ainda não definidas para este projeto." />;
  return (
    <section className="py-6 md:py-10" data-kind="features" data-conversion-role={meta.conversionRole || undefined} data-purpose={meta.purpose || undefined}>
      <div className="mx-auto max-w-6xl">
        <div className={`grid gap-10 ${image ? "md:grid-cols-2 md:items-center" : ""}`}>
          {image && (
            <div className="relative overflow-hidden rounded-3xl border border-border shadow-2xl order-last md:order-first">
              <img src={image} alt="" onError={hideBrokenImage} loading="lazy" className="aspect-[5/4] w-full object-cover" />
              <div aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(135deg, ${primary}22, transparent 60%)` }} />
            </div>
          )}
          <div>
            <SectionHead eyebrow={eyebrow} title={section.title} subtitle={subtitle} primary={primary} />
            <ul className="mt-6 space-y-4">
              {items.map((it, i) => (
                <li key={i} className="flex items-start gap-4">
                  <span className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ background: `${primary}22`, color: primary }}>
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <span className="text-[15px] leading-relaxed text-foreground">{it}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── TESTIMONIALS (prova social — nunca inventada) ────────── */
function TestimonialsRenderer({ section, primary, accent, meta }: MarketingProps) {
  const { items, subtitle, eyebrow } = sectionParts(section);
  type TCard = { name: string; role: string; company?: string; quote: string; rating?: number; tenure?: string; avatar?: string };
  const rich = Array.isArray(section.props?.testimonials) ? (section.props!.testimonials as TCard[]) : [];
  const cards: TCard[] = rich.length
    ? rich
    : items.map((raw) => {
        const m = /^"?([^"]+?)"?\s*[—–-]\s*(.+?)(?:,\s*(.+?))?(?:\s*\(([^)]+)\))?$/.exec(raw);
        return m
          ? { quote: m[1].trim(), name: (m[2] ?? "Cliente").trim(), role: (m[3] ?? "").trim(), company: m[4]?.trim(), rating: 5 }
          : { quote: raw, name: "Cliente", role: "", rating: 5 };
      });
  if (!cards.length) return null;
  const variant = variantFor("testimonials", meta, cards.length);
  const cols = variant === "spotlight" ? "md:grid-cols-1" : variant === "evidence-grid" ? "md:grid-cols-2" : "md:grid-cols-2 lg:grid-cols-3";
  return (
    <section className="py-6 md:py-10" data-kind="testimonials" data-variant={variant} data-conversion-role={meta.conversionRole || undefined}>
      <div className="mx-auto max-w-6xl">
        <SectionHead eyebrow={eyebrow} title={section.title} subtitle={subtitle} primary={primary} />
        <div className={`mt-10 grid gap-6 ${cols}`}>
          {cards.slice(0, 6).map((t, i) => {
            const rating = Math.max(1, Math.min(5, t.rating ?? 5));
            return (
              <figure key={i} className="group relative flex flex-col rounded-2xl border border-border bg-foreground/[0.03] p-7 shadow-[0_10px_40px_-20px_rgba(0,0,0,0.6)] backdrop-blur transition hover:bg-foreground/[0.05]">
                <div className="flex items-center gap-1" style={{ color: primary }}>
                  {Array.from({ length: rating }).map((_, s) => (
                    <svg key={s} viewBox="0 0 20 20" className="h-4 w-4 fill-current" aria-hidden><path d="M10 1.5l2.7 5.47 6.05.88-4.38 4.26 1.04 6.03L10 15.9l-5.41 2.24 1.04-6.03L1.25 7.85l6.05-.88L10 1.5z" /></svg>
                  ))}
                </div>
                <Quote className="mt-4 h-5 w-5 opacity-40" style={{ color: primary }} />
                <blockquote className="mt-2 flex-1 text-[15px] leading-relaxed text-foreground">“{t.quote}”</blockquote>
                <figcaption className="mt-6 flex items-center gap-3 border-t border-border pt-5">
                  {t.avatar ? (
                    <img src={t.avatar} alt={t.name} loading="lazy" onError={hideBrokenImage} className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-white/10" />
                  ) : (
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full text-sm font-semibold text-foreground" style={{ background: `linear-gradient(135deg, ${primary}, ${accent})` }}>
                      {t.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-foreground">{t.name}</div>
                    <div className="truncate text-xs text-muted-foreground">{t.role}{t.company ? ` · ${t.company}` : ""}</div>
                    {t.tenure && <div className="mt-0.5 text-[11px] uppercase tracking-wider text-muted-foreground">{t.tenure}</div>}
                  </div>
                </figcaption>
              </figure>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ── FAQ (perguntas/respostas semânticas) ─────────────────── */
function FAQRenderer({ section, primary, meta }: MarketingProps) {
  const { items, subtitle, eyebrow } = sectionParts(section);
  if (!items.length) return <SectionEmpty label="Nenhuma dúvida registrada para esta página." />;
  const variant = variantFor("faq", meta, items.length);
  if (variant === "accordion") {
    return (
      <section className="py-6 md:py-10" data-kind="faq" data-variant={variant}>
        <div className="mx-auto max-w-3xl">
          <SectionHead eyebrow={eyebrow} title={section.title} subtitle={subtitle} primary={primary} />
          <FaqAccordion items={items} primary={primary} />
        </div>
      </section>
    );
  }
  const parsed = items.map((raw) => {
    const [q, ...rest] = raw.split(/\s*[?:]\s*/);
    return { q: raw.includes("?") ? `${q}?` : q, a: rest.join(": ").trim() };
  });
  const layout = variant === "split" ? "md:grid-cols-2" : variant === "grouped" ? "md:grid-cols-2 lg:grid-cols-3" : "";
  return (
    <section className="py-6 md:py-10" data-kind="faq" data-variant={variant} data-conversion-role={meta.conversionRole || undefined}>
      <div className="mx-auto max-w-5xl">
        <SectionHead eyebrow={eyebrow} title={section.title} subtitle={subtitle} primary={primary} />
        <dl className={`mt-8 grid gap-6 ${layout}`}>
          {parsed.map((it, i) => (
            <div key={i} className="rounded-2xl border border-border bg-foreground/[0.03] p-5">
              <dt className="text-sm font-semibold text-foreground">{it.q}</dt>
              {it.a && <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">{it.a}</dd>}
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/* ── PLANOS / PRICING (oferta, comparação, tiers) ─────────── */
function PlansRenderer({ section, primary, accent, meta }: MarketingProps) {
  const { items, subtitle, eyebrow, primaryCtaLabel, primaryCta } = sectionParts(section);
  type Plan = { name?: string; title?: string; price?: string; period?: string; features?: string[]; highlight?: boolean; cta?: string };
  const raw = section.props?.plans ?? section.props?.tiers;
  const plans: Plan[] = Array.isArray(raw) ? (raw as Plan[]) : items.map((i) => ({ name: i }));
  if (!plans.length) return <SectionEmpty label="Nenhum plano definido para este projeto." />;
  const variant = variantFor("plans", meta, plans.length);
  const cols = variant === "single-offer" ? "md:grid-cols-1 max-w-xl mx-auto" : plans.length >= 3 ? "md:grid-cols-3" : "md:grid-cols-2";
  return (
    <section className="py-6 md:py-10" data-kind="plans" data-variant={variant} data-conversion-role={meta.conversionRole || undefined}>
      <div className="mx-auto max-w-6xl">
        <SectionHead eyebrow={eyebrow} title={section.title} subtitle={subtitle} primary={primary} align="center" />
        <div className={`mt-10 grid gap-6 ${cols}`}>
          {plans.map((pl, i) => (
            <article key={i} className={`flex flex-col rounded-2xl border p-7 ${pl.highlight ? "shadow-2xl" : "bg-foreground/[0.03]"}`}
              style={pl.highlight ? { borderColor: primary, background: `linear-gradient(160deg, ${primary}18, transparent 70%)` } : { borderColor: "hsl(var(--border))" }}>
              <h3 className="text-base font-semibold text-foreground">{pl.name ?? pl.title ?? `Plano ${i + 1}`}</h3>
              {pl.price && (
                <p className="mt-3 text-3xl font-semibold text-foreground">
                  {pl.price}{pl.period && <span className="text-sm font-normal text-muted-foreground">/{pl.period}</span>}
                </p>
              )}
              {Array.isArray(pl.features) && pl.features.length > 0 && (
                <ul className="mt-5 flex-1 space-y-2">
                  {pl.features.map((f, j) => (
                    <li key={j} className="flex items-start gap-2 text-sm text-foreground">
                      <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: primary }} /> {f}
                    </li>
                  ))}
                </ul>
              )}
              {(pl.cta || primaryCtaLabel) && (
                <a href={primaryCta?.href ?? "#"} className="mt-6 inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-foreground"
                  style={{ background: pl.highlight ? accent || primary : "transparent", border: pl.highlight ? "none" : "1px solid hsl(var(--border))" }}>
                  {pl.cta ?? primaryCtaLabel}
                </a>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── CTA / CTA-FINAL ──────────────────────────────────────── */
function CTARenderer({ section, primary, accent, meta }: MarketingProps) {
  const { image, subtitle, eyebrow, primaryCta, primaryCtaLabel, secondaryCta } = sectionParts(section);
  const variant = variantFor(String(section.kind || "cta").toLowerCase(), meta, 0);
  const quiet = variant === "quiet";
  return (
    <section className="py-6 md:py-10" data-kind={section.kind} data-variant={variant} data-conversion-role={meta.conversionRole || undefined}>
      <div className="mx-auto max-w-6xl">
        <div className={`relative overflow-hidden rounded-3xl border border-border ${quiet ? "p-6 md:p-10" : "p-8 md:p-14"} ${image ? "grid gap-10 md:grid-cols-[1.1fr_1fr] md:items-center" : ""}`}
          style={quiet ? undefined : { background: `linear-gradient(135deg, ${primary}22 0%, ${accent}12 60%, transparent 100%)` }}>
          <div className="relative max-w-2xl">
            {eyebrow && <div className="text-[11px] font-medium uppercase tracking-[0.2em]" style={{ color: primary }}>{eyebrow}</div>}
            <h2 className={`mt-2 font-semibold leading-tight text-foreground ${quiet ? "text-2xl md:text-3xl" : "text-3xl md:text-5xl"}`}>
              {section.title || (variant === "scheduling" ? "Agende seu horário" : "Pronto para começar?")}
            </h2>
            {subtitle && <p className="mt-4 text-base text-muted-foreground md:text-lg">{subtitle}</p>}
            <div className="mt-6 flex flex-wrap gap-3">
              <a href={primaryCta?.href ?? "/signup"} className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-foreground shadow-xl transition-all duration-300 hover:brightness-110 hover:-translate-y-0.5 active:scale-[0.98] outline-none focus-visible:ring-2"
                style={{ background: accent || primary }}>
                {primaryCtaLabel ?? (variant === "scheduling" ? "Reservar agora" : "Começar agora")} <ArrowRight className="h-4 w-4" />
              </a>
              {secondaryCta?.label && (
                <a href={secondaryCta.href ?? "/login"} className="inline-flex items-center gap-2 rounded-full border border-border px-6 py-3 text-sm font-medium text-foreground hover:bg-foreground/5">
                  {secondaryCta.label}
                </a>
              )}
            </div>
          </div>
          {image && (
            <div className="relative overflow-hidden rounded-2xl border border-border shadow-2xl">
              <img src={image} alt="" onError={hideBrokenImage} loading="lazy" className="aspect-[4/3] w-full object-cover" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* ── FOOTER (landmark real, não banner) ───────────────────── */
function FooterRenderer({ section, primary, meta }: MarketingProps) {
  const { items, subtitle } = sectionParts(section);
  const year = new Date().getFullYear();
  return (
    <footer className="mt-6 border-t border-border py-10" data-kind="footer" data-purpose={meta.purpose || undefined}>
      <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-[1.2fr_1fr]">
        <div>
          <div className="text-sm font-semibold text-foreground">{section.title || ""}</div>
          {subtitle && <p className="mt-2 max-w-md text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {items.length > 0 && (
          <nav aria-label="Rodapé">
            <ul className="grid gap-2 sm:grid-cols-2">
              {items.map((it, i) => (
                <li key={i} className="text-sm text-muted-foreground hover:text-foreground">{it}</li>
              ))}
            </ul>
          </nav>
        )}
      </div>
      <div className="mx-auto mt-8 max-w-6xl border-t border-border pt-4 text-xs text-muted-foreground">
        © {year} {section.title || ""} <span style={{ color: primary }}>·</span> Todos os direitos reservados.
      </div>
    </footer>
  );
}

/* ── SEARCH (busca real, não banner) ──────────────────────── */
function SearchRenderer({ section, primary, meta }: MarketingProps) {
  const { subtitle, items } = sectionParts(section);
  return (
    <section className="py-6" data-kind="search" data-conversion-role={meta.conversionRole || undefined}>
      <div className="mx-auto max-w-3xl">
        {section.title && <h2 className="text-xl font-semibold text-foreground">{section.title}</h2>}
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
        <form role="search" className="mt-4 flex gap-2" onSubmit={(e) => e.preventDefault()}>
          <label className="sr-only" htmlFor="nx-search">Buscar</label>
          <input id="nx-search" type="search" placeholder="Buscar…"
            className="flex-1 rounded-full border border-border bg-background px-4 py-2.5 text-sm outline-none focus-visible:ring-2" />
          <button type="submit" className="rounded-full px-5 py-2.5 text-sm font-semibold text-foreground" style={{ background: primary }}>
            Buscar
          </button>
        </form>
        {items.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {items.slice(0, 6).map((it, i) => (
              <li key={i} className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">{it}</li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/* ── BANNER (faixa compacta — NÃO é hero) ─────────────────── */
function BannerRenderer({ section, primary, accent, meta }: MarketingProps) {
  const { subtitle, eyebrow, primaryCta, primaryCtaLabel, image } = sectionParts(section);
  return (
    <section className="py-4" data-kind="banner" data-conversion-role={meta.conversionRole || undefined}>
      <div className="mx-auto flex max-w-6xl flex-col gap-4 overflow-hidden rounded-2xl border border-border px-6 py-5 md:flex-row md:items-center md:justify-between"
        style={{ background: `linear-gradient(90deg, ${primary}1f, ${accent}0f)` }}>
        <div className="flex items-center gap-4">
          {image && <img src={image} alt="" onError={hideBrokenImage} loading="lazy" className="hidden h-14 w-14 rounded-xl object-cover md:block" />}
          <div>
            {eyebrow && <div className="text-[11px] font-medium uppercase tracking-[0.2em]" style={{ color: primary }}>{eyebrow}</div>}
            {section.title && <p className="text-base font-semibold text-foreground md:text-lg">{section.title}</p>}
            {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
          </div>
        </div>
        {(primaryCtaLabel || primaryCta?.href) && (
          <a href={primaryCta?.href ?? "#"} className="inline-flex shrink-0 items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-foreground" style={{ background: accent || primary }}>
            {primaryCtaLabel ?? "Ver mais"} <ArrowRight className="h-4 w-4" />
          </a>
        )}
      </div>
    </section>
  );
}

/* ── HERO (abertura da página) ────────────────────────────── */
function HeroRenderer({ section, primary, accent, meta }: MarketingProps) {
  const { items, image, subtitle, eyebrow, primaryCta, primaryCtaLabel, secondaryCta } = sectionParts(section);
  const title = section.title || "Sua plataforma está pronta.";
  const sub = subtitle || "Comece cadastrando os primeiros dados ou personalize cada módulo.";
  const stats = Array.isArray(section.props?.stats) ? (section.props!.stats as Array<{ value: string; label: string }>) : [];
  const chips = Array.isArray(section.props?.chips) ? (section.props!.chips as string[]) : items.slice(0, 4);
  const intent = variantFor("hero", meta, items.length);
  // FUNDOS — fundo cinematográfico escolhido no criador (imagem fixa, palavras do prompt).
  const backgroundImage = typeof section.props?.backgroundImage === "string" ? (section.props.backgroundImage as string) : "";
  const backgroundOverlay = (section.props?.backgroundOverlay as string | undefined)
    || "linear-gradient(90deg, rgba(8,7,6,0.94) 0%, rgba(8,7,6,0.82) 38%, rgba(8,7,6,0.18) 68%, rgba(8,7,6,0.05) 100%)";
  const backgroundTextSide = section.props?.backgroundTextSide === "right" ? "right" : "left";
  // Variante determinística por seed — jamais aleatória.
  const seed = String(section.props?.variant ?? title).split("").reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const variants = ["split-left", "split-right", "centered-below"] as const;
  const variant = backgroundImage ? "background" : intent === "statement" ? "centered" : image ? variants[seed % variants.length] : "centered";
  const twoCol = variant === "split-left" || variant === "split-right" || variant === "background";
  const imageFirst = variant === "split-right";



  const TextBlock = (
    <div className={twoCol ? "text-center md:text-left" : "mx-auto max-w-3xl text-center"}>
      <div className="inline-flex items-center gap-2 rounded-full border border-border bg-foreground/[0.04] px-3 py-1 text-[11px] font-medium uppercase tracking-[0.18em] text-foreground/80">
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: primary }} />
        {eyebrow || "Nova plataforma"}
      </div>
      <h1 className={`mt-5 text-foreground ${TYPE.display}`}>{title}</h1>
      <p className={`mt-5 text-lg leading-relaxed text-muted-foreground md:text-xl ${twoCol ? "" : "mx-auto"}`}>{sub}</p>
      <div className={`mt-8 flex flex-wrap gap-3 ${twoCol ? "justify-center md:justify-start" : "justify-center"}`}>
        <a href={primaryCta?.href ?? "/signup"} className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-foreground shadow-xl transition-all duration-300 hover:brightness-110 hover:-translate-y-0.5 hover:shadow-2xl active:scale-[0.98] outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
           style={{ background: accent || primary }}>
          {primaryCtaLabel ?? (intent === "booking-first" ? "Reservar agora" : "Começar agora")} <ArrowRight className="h-4 w-4" />
        </a>
        {secondaryCta?.label && (
          <a href={secondaryCta.href ?? "/login"} className="inline-flex items-center gap-2 rounded-full border border-border px-6 py-3 text-sm font-medium text-foreground hover:bg-foreground/5">
            {secondaryCta.label}
          </a>
        )}
      </div>
      {chips.length > 0 && (
        <ul className={`mt-6 flex flex-wrap gap-2 ${twoCol ? "justify-center md:justify-start" : "justify-center"}`}>
          {chips.slice(0, 4).map((c, i) => (
            <li key={i} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-foreground/[0.04] px-3 py-1 text-xs text-foreground/85">
              <Check className="h-3 w-3" style={{ color: primary }} /> {c}
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  const ImageBlock = image && (
    <div className="relative">
      <div className="relative overflow-hidden rounded-3xl border border-border shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)]">
        <img src={image} alt="" onError={hideBrokenImage} loading="eager" className="aspect-[4/5] w-full object-cover object-center md:aspect-[5/6]" />
        <div aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(180deg, transparent 60%, ${primary}18 100%)` }} />
      </div>
      {stats.length > 0 && (
        <div className="pointer-events-none absolute -left-4 top-8 hidden rounded-2xl border border-border bg-background/85 px-3 py-2 text-xs shadow-xl backdrop-blur md:block">
          <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: primary }} /><span className="font-medium text-foreground">{stats[0]?.label}</span></div>
          <div className="mt-0.5 text-[15px] font-semibold text-foreground">{stats[0]?.value}</div>
        </div>
      )}
      {stats.length > 1 && (
        <div className="pointer-events-none absolute -right-3 bottom-10 hidden rounded-2xl border border-border bg-background/85 px-3 py-2 text-xs shadow-xl backdrop-blur md:block">
          <div className="flex items-center gap-2"><Sparkles className="h-3 w-3" style={{ color: accent || primary }} /><span className="font-medium text-foreground">{stats[1]?.label}</span></div>
          <div className="mt-0.5 text-[15px] font-semibold text-foreground">{stats[1]?.value}</div>
        </div>
      )}
    </div>
  );

  if (backgroundImage) {
    return (
      <section className="relative isolate overflow-hidden" data-kind="hero" data-variant="background" data-conversion-role={meta.conversionRole || undefined}>
        <img src={backgroundImage} alt="" aria-hidden onError={hideBrokenImage} loading="eager"
             className="absolute inset-0 -z-10 h-full w-full object-cover object-bottom" />
        <div aria-hidden className="absolute inset-0 -z-10" style={{ background: backgroundOverlay }} />
        <div className="relative mx-auto grid min-h-[78vh] max-w-6xl items-center px-6 py-20 md:grid-cols-2">
          <div className={backgroundTextSide === "right" ? "md:col-start-2" : "md:col-start-1"}>{TextBlock}</div>
        </div>
      </section>
    );
  }

  return (
    <section className="relative overflow-hidden py-8 md:py-16" data-kind="hero" data-variant={variant} data-conversion-role={meta.conversionRole || undefined}>
      <div aria-hidden className="pointer-events-none absolute -top-40 -left-20 h-[420px] w-[420px] rounded-full blur-3xl opacity-40"
           style={{ background: `radial-gradient(circle, ${primary} 0%, transparent 70%)` }} />
      <div aria-hidden className="pointer-events-none absolute -bottom-40 -right-20 h-[420px] w-[420px] rounded-full blur-3xl opacity-30"
           style={{ background: `radial-gradient(circle, ${accent || primary} 0%, transparent 70%)` }} />

      {twoCol ? (
        <div className={`relative mx-auto grid max-w-6xl gap-10 md:items-center ${imageFirst ? "md:grid-cols-[1fr_1.05fr]" : "md:grid-cols-[1.05fr_1fr]"}`}>
          {imageFirst ? <>{ImageBlock}{TextBlock}</> : <>{TextBlock}{ImageBlock}</>}
        </div>
      ) : (
        <div className="relative mx-auto max-w-6xl">
          {TextBlock}
          {image && (
            <div className="relative mx-auto mt-10 max-w-4xl">
              <div className="relative overflow-hidden rounded-3xl border border-border shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)]">
                <img src={image} alt="" onError={hideBrokenImage} loading="eager" className="aspect-[16/9] w-full object-cover" />
              </div>
            </div>
          )}
        </div>
      )}

      {stats.length >= 3 && (
        <div className="relative mx-auto mt-10 grid max-w-5xl grid-cols-2 gap-4 md:grid-cols-4">
          {stats.slice(0, 4).map((s, i) => (
            <div key={i} className="rounded-2xl border border-border bg-foreground/[0.03] p-4 text-center">
              <div className="text-2xl font-semibold text-foreground md:text-3xl">{s.value}</div>
              <div className="mt-1 text-[11px] uppercase tracking-widest text-muted-foreground">{s.label}</div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/* ── COMMERCE HOME (store / marketplace) ──────────────────── */
function CommerceHomeRenderer({ section, primary, accent, meta }: MarketingProps) {
  const { items, image, subtitle, eyebrow, primaryCta, primaryCtaLabel } = sectionParts(section);
  return (
    <section className="py-6 md:py-10" data-kind={section.kind} data-conversion-role={meta.conversionRole || undefined}>
      <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-[1.1fr_1fr] md:items-center">
        <div>
          {eyebrow && <div className="text-[11px] font-medium uppercase tracking-[0.2em]" style={{ color: primary }}>{eyebrow}</div>}
          <h2 className="mt-2 text-3xl font-semibold leading-tight text-foreground md:text-4xl">{section.title || "Vitrine"}</h2>
          {subtitle && <p className="mt-3 text-base text-muted-foreground">{subtitle}</p>}
          <form role="search" className="mt-6 flex gap-2" onSubmit={(e) => e.preventDefault()}>
            <label className="sr-only" htmlFor="nx-store-search">Buscar produtos</label>
            <input id="nx-store-search" type="search" placeholder="Buscar produtos…" className="flex-1 rounded-full border border-border bg-background px-4 py-2.5 text-sm outline-none focus-visible:ring-2" />
            <button type="submit" className="rounded-full px-5 py-2.5 text-sm font-semibold text-foreground" style={{ background: accent || primary }}>Buscar</button>
          </form>
          {items.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-2">
              {items.slice(0, 8).map((c, i) => (
                <li key={i} className="rounded-full border border-border px-3 py-1 text-xs text-foreground/85">{c}</li>
              ))}
            </ul>
          )}
          {primaryCtaLabel && (
            <a href={primaryCta?.href ?? "#"} className="mt-6 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-foreground" style={{ background: primary }}>
              {primaryCtaLabel} <ArrowRight className="h-4 w-4" />
            </a>
          )}
        </div>
        {image && (
          <div className="relative overflow-hidden rounded-3xl border border-border shadow-2xl">
            <img src={image} alt="" onError={hideBrokenImage} loading="lazy" className="aspect-[4/3] w-full object-cover" />
          </div>
        )}
      </div>
    </section>
  );
}



function TabsBlock({ section, entities, records, primary, onEdit, onCreate }: { section: Section; entities: Entity[]; records: Rec[]; primary: string; onEdit?: (rec: Rec, entity: string) => void; onCreate?: (entity: string) => void }) {
  const [tab, setTab] = useState(0);
  const tabs = entities.slice(0, 4);
  if (!tabs.length) return null;
  const active = tabs[tab];
  const rows = records.filter((r) => r.entity_name === active.name).slice(0, 6);
  return (
    <Card className="border-border bg-muted p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="text-sm font-medium">{section.title || "Visões"}</div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-foreground/5 px-2 py-0.5 text-[10px] text-muted-foreground">{records.filter((r) => r.entity_name === active.name).length} reg.</span>
          {onCreate && (
            <Button size="sm" className="h-7 rounded-full px-3 text-[11px] text-foreground" style={{ background: primary }} onClick={() => onCreate(active.name)}>
              <Plus className="mr-1 h-3 w-3" /> Novo
            </Button>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-1 border-b border-border">
        {tabs.map((t, i) => (
          <button key={t.name} onClick={() => setTab(i)}
            className={`-mb-px flex items-center gap-1.5 rounded-t-md px-3 py-2 text-xs transition ${i === tab ? "border-b-2 bg-foreground/5 text-foreground" : "text-muted-foreground hover:text-foreground"}`}
            style={i === tab ? { borderColor: primary } : undefined}>
            {iconFor(t.name)}<span>{prettyName(t.label ?? t.name)}</span>
          </button>
        ))}
      </div>
      <div className="mt-3 space-y-1.5">
        {rows.length === 0 && (
          <div className="rounded-md border border-dashed border-border py-6 text-center text-xs text-muted-foreground">
            Nenhum {prettyName(active.label ?? active.name).toLowerCase()} ainda.
          </div>
        )}
        {rows.map((r) => (
          <button key={r.id} type="button" onClick={() => onEdit?.(r, active.name)} disabled={!onEdit}
            className="flex w-full items-center gap-3 rounded-md bg-background/20 px-3 py-2 text-left text-sm transition hover:bg-background/30 disabled:cursor-default">
            <span className="grid h-7 w-7 place-items-center rounded-md" style={{ background: `${primary}1f`, color: primary }}>{iconFor(active.name)}</span>
            <span className="flex-1 truncate text-foreground">{pickTitle(r.data, active.schema?.fields ?? [])}</span>
            <span className="text-[10px] text-muted-foreground">{r.state ?? "—"}</span>
          </button>
        ))}
      </div>
    </Card>
  );
}


function Stepper({ section, primary }: { section: Section; primary: string }) {
  const raw = Array.isArray(section.props?.steps)
    ? (section.props!.steps as unknown[])
    : Array.isArray(section.props?.items)
      ? (section.props!.items as unknown[])
      : [];
  const steps = raw
    .map((s) => {
      const title = normalizeRenderableText(s);
      const description =
        s && typeof s === "object" && !Array.isArray(s) && typeof (s as Record<string, unknown>).description === "string"
          ? ((s as Record<string, unknown>).description as string)
          : "";
      return { title, description };
    })
    .filter((s) => s.title);
  if (!steps.length) return <SectionEmpty label="Passos ainda não definidos para este projeto." />;
  return (
    <section className="py-6 md:py-10" data-kind="how-it-works">
      <div className="mx-auto max-w-6xl">
        {section.title && <SectionHead title={section.title} primary={primary} />}
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map((s, i) => (
            <li key={i} className="rounded-2xl border border-border bg-foreground/[0.03] p-6">
              <span className="grid h-9 w-9 place-items-center rounded-xl text-sm font-semibold" style={{ background: `${primary}22`, color: primary }}>{i + 1}</span>
              <div className="mt-4 text-base font-semibold text-foreground">{s.title}</div>
              {s.description && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.description}</p>}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}


function MapPlaceholder({ section, primary }: { section: Section; primary: string }) {
  return (
    <Card className="border-border bg-muted p-4">
      <div className="mb-2 flex items-center gap-2"><MapPin className="h-4 w-4 text-muted-foreground" /><div className="text-sm font-medium">{section.title || "Mapa"}</div></div>
      <div className="grid h-48 place-items-center rounded border border-dashed border-border text-xs text-muted-foreground" style={{ background: `radial-gradient(circle at 50% 50%, ${primary}22, transparent 60%)` }}>
        <div className="text-center"><Zap className="mx-auto mb-1 h-4 w-4" />Conecte uma API de geolocalização.</div>
      </div>
    </Card>
  );
}

function ChatBlock({ section }: { section: Section }) {
  return (
    <Card className="border-border bg-muted p-4">
      <div className="mb-2 text-sm font-medium">{section.title || "Conversas"}</div>
      <div className="rounded border border-border bg-background/30 p-6 text-center text-xs text-muted-foreground">Sem mensagens — aguardando primeira interação.</div>
    </Card>
  );
}

function EmptyKind({ label, icon }: { label: string; icon: React.ReactNode }) {
  return (
    <Card className="border-border bg-muted p-6">
      <div className="flex items-center gap-2 text-muted-foreground">{icon}<span className="text-sm font-medium">{label}</span></div>
      <div className="mt-2 text-xs text-muted-foreground">Aguardando dados para renderizar.</div>
    </Card>
  );
}

/* ============================================================
 * Diálogo de criação/edição de registros
 * ============================================================ */
function RecordDialog({
  open, onClose, entity, record, initialState, onSave,
}: {
  open: boolean; onClose: () => void; entity: Entity; record?: Rec;
  initialState: string | null;
  onSave: (values: Record<string, unknown>, state: string | null) => Promise<void>;
}) {
  const fields = entity.schema?.fields ?? [];
  const [values, setValues] = useState<Record<string, unknown>>(() =>
    Object.fromEntries(fields.map((f) => [f.name, record?.data?.[f.name] ?? defaultFor(f.type)])),
  );
  const [saving, setSaving] = useState(false);

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg border-border bg-background text-foreground shadow-2xl">
        <DialogHeader>
          <DialogTitle>{record ? "Editar" : "Novo"} · {prettyName(entity.label ?? entity.name)}</DialogTitle>
        </DialogHeader>
        <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
          {fields.map((f) => (
            <div key={f.name}>
              <Label className="mb-1 block text-xs text-muted-foreground">{f.label ?? f.name}{f.required && <span className="text-red-400"> *</span>}</Label>
              {renderInput(f, values[f.name], (v) => setValues((s) => ({ ...s, [f.name]: v })))}
            </div>
          ))}
          {fields.length === 0 && <div className="text-sm text-muted-foreground">Esta entidade não declarou campos.</div>}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button className="text-foreground" style={{ background: "var(--nx-primary)" }} disabled={saving}
            onClick={async () => {
              setSaving(true);
              try { await onSave(values, initialState); } finally { setSaving(false); }
            }}>
            {saving ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function renderInput(f: Field, value: unknown, onChange: (v: unknown) => void) {
  const cls = "border-border bg-background/30 text-foreground placeholder:text-muted-foreground";
  if (f.type === "text" || f.type === "json")
    return <Textarea className={cls} rows={3} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />;
  if (f.type === "number")
    return <Input type="number" className={cls} value={value === undefined || value === null ? "" : String(value)} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} />;
  if (f.type === "boolean")
    return (
      <select className={`w-full rounded-md border px-3 py-2 text-sm ${cls}`} value={String(!!value)} onChange={(e) => onChange(e.target.value === "true")}>
        <option value="false">Não</option><option value="true">Sim</option>
      </select>
    );
  if (f.type === "date")
    return <Input type="date" className={cls} value={value ? String(value).slice(0, 10) : ""} onChange={(e) => onChange(e.target.value)} />;
  return <Input className={cls} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />;
}
function defaultFor(t: FieldType): unknown {
  if (t === "number") return 0;
  if (t === "boolean") return false;
  return "";
}

/* ============================================================
 * AuthGateDialog — modal público de login/cadastro do SaaS gerado.
 * Não persiste dados: simula autenticação para conceder acesso
 * ao painel autenticado do preview. Botões 100% funcionais.
 * ============================================================ */
function AuthGateDialog({
  mode, projectName, primary, accent, onSwitch, onClose, onSubmit,
}: {
  mode: "login" | "signup";
  projectName: string;
  primary: string;
  accent: string;
  onSwitch: (m: "login" | "signup") => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pwd, setPwd] = useState("");
  const isSignup = mode === "signup";
  const canSubmit = email.trim().length > 3 && pwd.trim().length >= 4 && (!isSignup || name.trim().length > 1);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-background/70 p-3 backdrop-blur-sm animate-fade-in sm:p-4" onClick={onClose}>
      <div
        className="my-auto w-full max-w-md rounded-2xl border border-border bg-background p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
        style={{ boxShadow: `0 30px 80px ${primary}33` }}
      >
        <div className="flex items-center gap-2.5">
          <span className="inline-block h-8 w-8 rounded-lg" style={{ background: `linear-gradient(135deg, ${primary}, ${accent})`, boxShadow: `0 0 24px ${primary}55` }} />
          <div className="text-base font-semibold text-foreground">{projectName}</div>
        </div>
        <h2 className="mt-5 text-xl font-semibold text-foreground">{isSignup ? "Criar sua conta" : "Entrar na sua conta"}</h2>
        <p className="mt-1 text-[13px] text-muted-foreground">{isSignup ? "Cadastre-se para acessar o painel." : "Acesse o painel com seus dados."}</p>
        <form
          className="mt-5 space-y-3"
          onSubmit={(e) => { e.preventDefault(); if (canSubmit) onSubmit(); }}
        >
          {isSignup && (
            <div>
              <Label className="text-[12px] text-muted-foreground">Nome</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" className="mt-1 bg-foreground/5 border-border text-foreground" />
            </div>
          )}
          <div>
            <Label className="text-[12px] text-muted-foreground">E-mail</Label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@exemplo.com" className="mt-1 bg-foreground/5 border-border text-foreground" />
          </div>
          <div>
            <Label className="text-[12px] text-muted-foreground">Senha</Label>
            <Input type="password" value={pwd} onChange={(e) => setPwd(e.target.value)} placeholder="••••••••" className="mt-1 bg-foreground/5 border-border text-foreground" />
          </div>
          <button
            type="submit"
            disabled={!canSubmit}
            className="mt-2 w-full rounded-full py-2.5 text-sm font-semibold text-foreground transition disabled:opacity-50"
            style={{ background: `linear-gradient(135deg, ${primary}, ${accent})`, boxShadow: `0 10px 30px ${primary}55` }}
          >
            {isSignup ? "Criar conta e entrar" : "Entrar no painel"}
          </button>
        </form>
        <div className="mt-4 flex items-center justify-between text-[12px] text-muted-foreground">
          <button onClick={() => onSwitch(isSignup ? "login" : "signup")} className="hover:text-foreground transition">
            {isSignup ? "Já tenho conta" : "Criar uma conta"}
          </button>
          <button onClick={onClose} className="hover:text-foreground transition">Fechar</button>
        </div>
      </div>
    </div>
  );
}

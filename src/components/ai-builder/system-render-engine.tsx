/**
 * NEXORA — SYSTEM RENDER ENGINE V2
 * Interpreta o SystemSpec persistido e gera AUTOMATICAMENTE um app completo:
 *  - Sidebar com Dashboard + Entidades + Configurações
 *  - Topbar com breadcrumb
 *  - Dashboard com KPIs e distribuição de estados
 *  - CRUD por entidade (listagem, pesquisa, paginação, criar, editar, excluir)
 *  - Transição de estados via flows
 *
 * Sem placeholders, sem JSON bruto — dark theme, layout responsivo.
 */
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  getActiveSystemSpec,
  transitionRecordState,
  upsertSystemRecord,
  deleteSystemRecord,
} from "@/lib/system-spec.functions";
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
  LayoutDashboard, Settings, Plus, Search, Pencil, Trash2,
  ChevronLeft, ChevronRight, Database, Loader2, Inbox,
  Users, ShoppingCart, Package, FileText, CreditCard, BarChart3,
  Calendar, Briefcase, Tag, Truck, Mail, MessageSquare, Building2,
  Wallet, ClipboardList, Layers, Activity, Megaphone, Star, Folder,
  Heart, BookOpen, GraduationCap, Target, TrendingUp,
} from "lucide-react";
import { screensForCategory } from "./category-screens";

function iconFor(name: string): React.ReactNode {
  const n = (name || "").toLowerCase();
  const cls = "h-4 w-4";
  if (/(client|customer|contact|lead|user|member|people)/.test(n)) return <Users className={cls} />;
  if (/(team|equipe|staff|employee)/.test(n)) return <Briefcase className={cls} />;
  if (/(order|pedido|sale|venda|checkout|cart)/.test(n)) return <ShoppingCart className={cls} />;
  if (/(product|produto|item|sku|catalog)/.test(n)) return <Package className={cls} />;
  if (/(contract|contrato|document|doc|invoice|nota)/.test(n)) return <FileText className={cls} />;
  if (/(payment|pagamento|billing|fatur|subscription|assinatura|plan)/.test(n)) return <CreditCard className={cls} />;
  if (/(finance|financ|wallet|receita|despesa|expense|cash)/.test(n)) return <Wallet className={cls} />;
  if (/(report|relator|metric|kpi|analytics|chart)/.test(n)) return <BarChart3 className={cls} />;
  if (/(deal|funnel|funil|pipeline|opportunity)/.test(n)) return <TrendingUp className={cls} />;
  if (/(appointment|agenda|calendar|booking|schedule)/.test(n)) return <Calendar className={cls} />;
  if (/(task|todo|atividade|activity)/.test(n)) return <ClipboardList className={cls} />;
  if (/(category|categoria|tag|label)/.test(n)) return <Tag className={cls} />;
  if (/(ship|delivery|entrega|logistic)/.test(n)) return <Truck className={cls} />;
  if (/(email|message|mensagem|chat|inbox)/.test(n)) return <MessageSquare className={cls} />;
  if (/(mail|newsletter)/.test(n)) return <Mail className={cls} />;
  if (/(company|empresa|organization|tenant)/.test(n)) return <Building2 className={cls} />;
  if (/(project|projeto|module)/.test(n)) return <Layers className={cls} />;
  if (/(course|curso|lesson|aula)/.test(n)) return <GraduationCap className={cls} />;
  if (/(post|article|blog|content|conteudo)/.test(n)) return <BookOpen className={cls} />;
  if (/(campaign|ad|anuncio|marketing)/.test(n)) return <Megaphone className={cls} />;
  if (/(review|rating|favorite|wishlist)/.test(n)) return <Star className={cls} />;
  if (/(folder|file|arquivo|media)/.test(n)) return <Folder className={cls} />;
  if (/(health|saude|patient|paciente)/.test(n)) return <Heart className={cls} />;
  if (/(goal|meta|objetivo|target)/.test(n)) return <Target className={cls} />;
  if (/(log|event|history|historico)/.test(n)) return <Activity className={cls} />;
  return <Database className={cls} />;
}

type FieldType = "string" | "text" | "number" | "boolean" | "date" | "image" | "url" | "json" | "ref";
type Field = { name: string; type: FieldType; required?: boolean; label?: string; ref?: string };
type Entity = {
  id: string; name: string; label: string | null;
  schema: { fields?: Field[] };
};
type Rec = { id: string; entity_name: string; data: Record<string, unknown>; state: string | null };
type Flow = { id: string; entity_name: string; from_state: string; to_state: string; trigger: string };
type StateRow = { entity_name: string; name: string; is_initial: boolean | null; is_terminal: boolean | null };
type Role = { id: string; name: string; label: string | null; description: string | null; is_default: boolean };
type Permission = { id: string; role_name: string; entity_name: string; can_view: boolean; can_create: boolean; can_update: boolean; can_delete: boolean; can_transition: boolean };

type PermAction = "can_view" | "can_create" | "can_update" | "can_delete" | "can_transition";
function permFor(perms: Permission[], role: string, entity: string): Permission | null {
  return perms.find((p) => p.role_name === role && p.entity_name === entity) ?? null;
}
function can(perms: Permission[], role: string, entity: string, action: PermAction): boolean {
  const p = permFor(perms, role, entity);
  if (!p) return role === "admin"; // sem matriz definida ⇒ admin libera tudo
  return !!p[action];
}


const PAGE_SIZE = 8;

export function SystemRenderEngine({ projectId }: { projectId: string }) {
  const fetchSpec = useServerFn(getActiveSystemSpec);
  const fireTransition = useServerFn(transitionRecordState);
  const upsertRecord = useServerFn(upsertSystemRecord);
  const removeRecord = useServerFn(deleteSystemRecord);

  const [bundle, setBundle] = useState<Awaited<ReturnType<typeof fetchSpec>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<string>("__dashboard");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<{ rec?: Rec; entity: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewRole, setPreviewRole] = useState<string>("admin");

  const reload = async () => {
    try { setBundle(await fetchSpec({ data: { projectId } })); }
    finally { setLoading(false); }
  };

  useEffect(() => { setLoading(true); void reload(); /* eslint-disable-next-line */ }, [projectId]);

  useEffect(() => {
    const specId = bundle?.spec?.id as string | undefined;
    if (!specId) return;
    const ch = supabase.channel(`sys-${specId}-${Math.random().toString(36).slice(2, 8)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "system_records", filter: `spec_id=eq.${specId}` }, () => { void reload(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "system_entities", filter: `spec_id=eq.${specId}` }, () => { void reload(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "system_permissions", filter: `spec_id=eq.${specId}` }, () => { void reload(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "system_specs", filter: `project_id=eq.${projectId}` }, () => { void reload(); })
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bundle?.spec?.id, projectId]);

  const entities = (bundle?.entities ?? []) as Entity[];
  const records = (bundle?.records ?? []) as Rec[];
  const flows = (bundle?.flows ?? []) as Flow[];
  const states = (bundle?.states ?? []) as StateRow[];
  const roles = ((bundle as unknown as { roles?: Role[] })?.roles ?? []) as Role[];
  const permissions = ((bundle as unknown as { permissions?: Permission[] })?.permissions ?? []) as Permission[];
  const systemType = (bundle?.spec?.system_type ?? "sistema") as string;
  const manifest = (bundle?.spec?.manifest ?? {}) as {
    intention?: { business?: string; niche?: string; goal?: string };
    modules?: Array<{ name: string; label?: string; icon?: string; entities?: string[] }>;
    navigation?: Array<{ label: string; route: string; icon?: string; group?: string }>;
    pages?: Array<{ slug: string; title: string; type: string; entity?: string }>;
    blueprint?: {
      design?: {
        primary?: string; accent?: string; surface?: string; surfaceMuted?: string;
        text?: string; textMuted?: string; font?: string; layout?: string; mood?: string;
      };
    };
  };
  const design = manifest.blueprint?.design ?? {};
  const surface = design.surface || "#0a0b14";
  const surfaceMuted = design.surfaceMuted || "#0d0f1a";
  const text = design.text || "#e2e8f0";
  const textMuted = design.textMuted || "#94a3b8";
  const primary = design.primary || "#6366f1";
  const accent = design.accent || "#22d3ee";
  const fontFamily = design.font === "serif"
    ? "ui-serif, Georgia, serif"
    : design.font === "display"
      ? '"Space Grotesk", "Inter", ui-sans-serif, system-ui'
      : design.font === "mono"
        ? "ui-monospace, SFMono-Regular, Menlo, monospace"
        : '"Inter", ui-sans-serif, system-ui';
  const themeStyle: React.CSSProperties = {
    background: surface, color: text, fontFamily,
    ["--nx-surface" as never]: surface,
    ["--nx-surface-muted" as never]: surfaceMuted,
    ["--nx-text" as never]: text,
    ["--nx-text-muted" as never]: textMuted,
    ["--nx-primary" as never]: primary,
    ["--nx-accent" as never]: accent,
  };
  const projectName = manifest.intention?.business || "Sistema Nexora";
  const niche = manifest.intention?.niche || "";

  const visibleEntities = useMemo(
    () => entities.filter((e) => can(permissions, previewRole, e.name, "can_view")),
    [entities, permissions, previewRole],
  );
  // Navegação vinda do manifest (AI-driven). Cada projeto tem sidebar única.
  const navItems = useMemo(() => {
    const nav = manifest.navigation ?? [];
    return nav
      .map((n) => {
        // route "/contracts" → entidade "contracts" (se existir)
        const entityName = n.route.replace(/^\/+/, "").split("/")[0];
        const ent = visibleEntities.find((e) => e.name === entityName);
        return { label: n.label, route: n.route, group: n.group, entity: ent };
      })
      .filter((n) => n.entity); // só renderiza nav que mapeia para uma entidade visível
  }, [manifest.navigation, visibleEntities]);
  const extraScreens = useMemo(() => screensForCategory(systemType), [systemType]);
  const currentExtra = useMemo(
    () => extraScreens.find((s) => s.key === view) ?? null,
    [extraScreens, view],
  );
  const currentEntity = useMemo(
    () => view !== "__dashboard" && view !== "__settings" && !currentExtra
      ? visibleEntities.find((e) => e.name === view) ?? null
      : null,
    [currentExtra, view, visibleEntities],
  );

  // Se o role atual não tem acesso à entidade atual, volta pro dashboard.
  // Este hook precisa rodar em todas as renderizações para evitar quebra de hooks do React.
  useEffect(() => {
    if (!bundle) return;
    if (view !== "__dashboard" && view !== "__settings" && !currentExtra && !visibleEntities.find((e) => e.name === view)) {
      setView("__dashboard");
    }
  }, [bundle, currentExtra, previewRole, view, visibleEntities]);

  const canCreateHere = currentEntity ? can(permissions, previewRole, currentEntity.name, "can_create") : false;

  if (loading) {
    return (
      <div className="grid h-full place-items-center bg-[var(--nx-surface)] text-slate-400">
        <div className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Carregando sistema…</div>
      </div>
    );
  }

  if (!bundle) {
    return (
      <div className="grid h-full place-items-center bg-[var(--nx-surface)] p-8 text-center text-slate-400">
        <div>
          <Database className="mx-auto mb-3 h-8 w-8 opacity-50" />
          <p className="text-sm">Nenhum SystemSpec gerado ainda.</p>
          <p className="mt-1 text-xs opacity-70">Use o gerador no modo DATA-FIRST para criar o manifesto.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full overflow-hidden" style={themeStyle}>
      {/* Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-white/5 md:flex" style={{ background: surfaceMuted }}>
        <div className="border-b border-white/5 px-4 py-4">
          <div className="text-[10px] uppercase tracking-widest text-slate-500">Aplicação</div>
          <div className="mt-0.5 truncate text-sm font-semibold">{projectName}</div>
        </div>
        <nav className="flex-1 overflow-y-auto p-2">
          <SideItem icon={<LayoutDashboard className="h-4 w-4" />} active={view === "__dashboard"} onClick={() => setView("__dashboard")}>Dashboard</SideItem>
          {(() => {
            // Prioriza navegação do manifest (gerada pela IA). Se vazia, usa entidades visíveis.
            const items = navItems.length > 0
              ? navItems.map((n) => ({ name: n.entity!.name, label: n.label, group: n.group }))
              : visibleEntities.map((e) => ({ name: e.name, label: prettyName(e.label ?? e.name), group: "Módulos" }));
            const groups = items.reduce<Record<string, typeof items>>((acc, it) => {
              const g = it.group || "Módulos";
              (acc[g] ||= []).push(it);
              return acc;
            }, {});
            return Object.entries(groups).map(([group, list]) => (
              <div key={group}>
                <div className="mt-3 px-3 pb-1 text-[10px] uppercase tracking-widest text-slate-500">{group}</div>
                {list.map((it) => (
                  <SideItem key={it.name} icon={iconFor(it.name)}
                    active={view === it.name}
                    onClick={() => { setView(it.name); setPage(1); setQuery(""); }}
                    count={records.filter((r) => r.entity_name === it.name).length}>
                    {it.label}
                  </SideItem>
                ))}
              </div>
            ));
          })()}
          {extraScreens.length > 0 && (
            <>
              <div className="mt-3 px-3 pb-1 text-[10px] uppercase tracking-widest text-slate-500">Telas</div>
              {extraScreens.map((s) => (
                <SideItem key={s.key} icon={s.icon} active={view === s.key} onClick={() => setView(s.key)}>{s.label}</SideItem>
              ))}
            </>
          )}
          <div className="mt-3 px-3 pb-1 text-[10px] uppercase tracking-widest text-slate-500">Conta</div>
          <SideItem icon={<Settings className="h-4 w-4" />} active={view === "__settings"} onClick={() => setView("__settings")}>Configurações</SideItem>
        </nav>
      </aside>

      {/* Main */}
      <main className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="flex h-14 items-center justify-between border-b border-white/5 px-4 backdrop-blur" style={{ background: `${surfaceMuted}cc` }}>
          <div className="flex items-center gap-2 text-sm" style={{ color: textMuted }}>
            <span>{projectName}</span>
            <span className="opacity-60">/</span>
            <span style={{ color: text }}>
              {view === "__dashboard" ? "Dashboard" : view === "__settings" ? "Configurações" : currentExtra ? currentExtra.label : prettyName(currentEntity?.label ?? currentEntity?.name ?? "")}
            </span>
          </div>
          {currentEntity && canCreateHere && (
            <Button size="sm" style={{ background: primary, color: "#fff" }} onClick={() => setEditing({ entity: currentEntity.name })}>
              <Plus className="mr-1 h-4 w-4" /> Novo
            </Button>
          )}
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {view === "__dashboard" && (
            <DashboardView entities={visibleEntities} records={records} states={states} systemType={systemType} niche={niche} projectName={projectName} goal={manifest.intention?.goal ?? ""} onOpen={(n) => { setView(n); setPage(1); }} />
          )}
          {view === "__settings" && bundle?.spec && (
            <SettingsView
              systemType={systemType} entities={entities} flows={flows} states={states} projectName={projectName}
              roles={roles} permissions={permissions} specId={bundle.spec.id as string}
            />
          )}
          {currentExtra && currentExtra.render({ entities: visibleEntities, records, states })}
          {currentEntity && (
            <EntityView
              entity={currentEntity}
              records={records.filter((r) => r.entity_name === currentEntity.name)}
              flows={flows.filter((f) => f.entity_name === currentEntity.name)}
              states={states.filter((s) => s.entity_name === currentEntity.name)}
              query={query} setQuery={setQuery}
              page={page} setPage={setPage}
              busyId={busyId}
              canUpdate={can(permissions, previewRole, currentEntity.name, "can_update")}
              canDelete={can(permissions, previewRole, currentEntity.name, "can_delete")}
              canTransition={can(permissions, previewRole, currentEntity.name, "can_transition")}
              onEdit={(rec) => setEditing({ rec, entity: currentEntity.name })}
              onDelete={async (rec) => {
                if (!confirm("Excluir este registro?")) return;
                setBusyId(rec.id);
                try { await removeRecord({ data: { id: rec.id } }); await reload(); }
                finally { setBusyId(null); }
              }}
              onTransition={async (rec, trigger) => {
                setBusyId(rec.id);
                try { await fireTransition({ data: { recordId: rec.id, trigger } }); await reload(); }
                finally { setBusyId(null); }
              }}
            />
          )}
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
          }}
        />
      )}
    </div>
  );
}


/* ---------------- Sidebar item ---------------- */
function SideItem({ icon, children, active, onClick, count }: { icon: React.ReactNode; children: React.ReactNode; active?: boolean; onClick?: () => void; count?: number }) {
  return (
    <button onClick={onClick}
      className={`mt-0.5 flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition ${
        active ? "bg-[var(--nx-primary)]/15 text-[var(--nx-primary)]" : "text-slate-300 hover:bg-white/5"
      }`}>
      {icon}
      <span className="flex-1 truncate">{children}</span>
      {typeof count === "number" && (
        <span className={`rounded px-1.5 py-0.5 text-[10px] ${active ? "bg-[var(--nx-primary)]/30 text-white" : "bg-white/5 text-slate-400"}`}>{count}</span>
      )}
    </button>
  );
}

/* ---------------- Dashboard ---------------- */
function DashboardView({
  entities, records, states: _states, systemType, niche, projectName, goal, onOpen,
}: { entities: Entity[]; records: Rec[]; states: StateRow[]; systemType: string; niche?: string; projectName?: string; goal?: string; onOpen: (name: string) => void }) {
  void _states; void systemType;
  const kpis = entities.slice(0, 4).map((e) => ({
    name: e.name, label: prettyName(e.label ?? e.name),
    total: records.filter((r) => r.entity_name === e.name).length,
  }));

  return (
    <div className="p-6">
      <div className="mb-6">
        <div className="text-[10px] uppercase tracking-widest text-slate-500">
          {niche ? `Nicho · ${niche}` : "Visão geral"}
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{projectName || "Painel principal"}</h1>
        {goal && <p className="mt-1 text-sm text-slate-400">{goal}</p>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.name} className="cursor-pointer border-white/5 bg-[var(--nx-surface-muted)] p-4 transition hover:border-[var(--nx-primary)]/40"
            onClick={() => onOpen(k.name)}>
            <div className="text-[11px] uppercase tracking-widest text-slate-500">{k.label}</div>
            <div className="mt-2 text-3xl font-semibold text-white">{k.total}</div>
            <div className="mt-1 text-xs text-slate-500">registros</div>
          </Card>
        ))}
        {kpis.length === 0 && (
          <Card className="col-span-full border-white/5 bg-[var(--nx-surface-muted)] p-8 text-center text-sm text-slate-400">
            Comece adicionando registros nos módulos da sua aplicação.
          </Card>
        )}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="border-white/5 bg-[var(--nx-surface-muted)] p-4 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div className="text-[10px] uppercase tracking-widest text-slate-500">Atividade recente</div>
            <span className="text-[10px] text-slate-600">últimos 6</span>
          </div>
          <div className="-mx-4 divide-y divide-white/5">
            {records.slice(-6).reverse().map((r) => {
              const ent = entities.find((e) => e.name === r.entity_name);
              const title = pickTitle(r.data, ent?.schema?.fields ?? []);
              return (
                <div key={r.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                  <span className="grid h-7 w-7 place-items-center rounded-md bg-[var(--nx-primary)]/10 text-[var(--nx-primary)]">{iconFor(r.entity_name)}</span>
                  <span className="flex-1 truncate text-slate-200">{title}</span>
                  <span className="text-xs text-slate-500">{prettyName(ent?.label ?? r.entity_name)}</span>
                </div>
              );
            })}
            {records.length === 0 && (
              <div className="px-4 py-10 text-center text-sm text-slate-500">Sem atividade — sua aplicação está pronta para receber dados reais.</div>
            )}
          </div>
        </Card>
        <Card className="border-white/5 bg-[var(--nx-surface-muted)] p-4">
          <div className="mb-3 text-[10px] uppercase tracking-widest text-slate-500">Distribuição por módulo</div>
          <DistributionDonut entities={entities} records={records} />
        </Card>
      </div>
    </div>
  );
}

function DistributionDonut({ entities, records }: { entities: Entity[]; records: Rec[] }) {
  const palette = ["#6366f1", "#22d3ee", "#a78bfa", "#f472b6", "#34d399", "#fbbf24", "#fb7185", "#60a5fa"];
  const data = entities.map((e, i) => ({
    name: prettyName(e.label ?? e.name),
    value: records.filter((r) => r.entity_name === e.name).length,
    color: palette[i % palette.length],
  })).filter((d) => d.value > 0);
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total === 0) {
    return (
      <div className="grid place-items-center py-10 text-center text-xs text-slate-500">
        <div className="mb-2 h-24 w-24 rounded-full border-[10px] border-white/5" />
        Sem dados ainda
      </div>
    );
  }
  const R = 42, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 110 110" className="h-28 w-28 -rotate-90">
        <circle cx="55" cy="55" r={R} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="14" />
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
            <span className="flex items-center gap-2 truncate text-slate-300">
              <span className="h-2 w-2 rounded-sm" style={{ background: d.color }} />
              <span className="truncate">{d.name}</span>
            </span>
            <span className="text-slate-500">{Math.round((d.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}


/* ---------------- Settings (account-level only, no internal structure) ---------------- */
function SettingsView({ systemType: _systemType, entities: _entities, flows: _flows, states: _states, projectName, roles: _roles, permissions: _permissions, specId: _specId }: {
  systemType: string; entities: Entity[]; flows: Flow[]; states: StateRow[]; projectName: string;
  roles: Role[]; permissions: Permission[]; specId: string;
}) {
  void _systemType; void _entities; void _flows; void _states; void _roles; void _permissions; void _specId;
  return (
    <div className="space-y-4 p-6">
      <div>
        <div className="text-[10px] uppercase tracking-widest text-slate-500">Conta</div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Configurações</h1>
        <p className="mt-1 text-sm text-slate-400">Preferências da sua aplicação.</p>
      </div>
      <Card className="border-white/5 bg-[var(--nx-surface-muted)] p-4 text-sm">
        <Row k="Nome da aplicação" v={projectName} />
        <Row k="Tema" v="Escuro" />
        <Row k="Idioma" v="Português (BR)" />
      </Card>
    </div>
  );
}
function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between border-b border-white/5 py-2 last:border-0"><span className="text-slate-400">{k}</span><span className="text-slate-100">{v}</span></div>;
}



/* ---------------- Entity CRUD ---------------- */
function EntityView({
  entity, records, flows, states: _states, query, setQuery, page, setPage, busyId,
  canUpdate, canDelete, canTransition,
  onEdit, onDelete, onTransition,
}: {
  entity: Entity; records: Rec[]; flows: Flow[]; states: StateRow[];
  query: string; setQuery: (s: string) => void;
  page: number; setPage: (n: number) => void;
  busyId: string | null;
  canUpdate: boolean; canDelete: boolean; canTransition: boolean;
  onEdit: (r: Rec) => void;
  onDelete: (r: Rec) => void;
  onTransition: (r: Rec, trigger: string) => void;
}) {
  void _states;

  const fields = entity.schema?.fields ?? [];
  const cols = fields.slice(0, 4);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) => JSON.stringify(r.data).toLowerCase().includes(q));
  }, [records, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageData = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="p-6">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <Input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            placeholder={`Pesquisar em ${prettyName(entity.label ?? entity.name)}...`}
            className="border-white/10 bg-[var(--nx-surface-muted)] pl-8 text-sm text-slate-100 placeholder:text-slate-500" />
        </div>
        <div className="text-xs text-slate-500">{filtered.length} resultado(s)</div>
      </div>

      <Card className="border-white/5 bg-[var(--nx-surface-muted)] p-0 overflow-hidden">
        {pageData.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-14 text-center text-slate-400">
            <Inbox className="h-8 w-8 opacity-50" />
            <div className="text-sm">Nenhum registro</div>
            <div className="text-xs text-slate-500">Clique em “Novo” para adicionar.</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-black/30 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  {cols.map((c) => <th key={c.name} className="px-4 py-3 text-left font-medium">{c.label ?? c.name}</th>)}
                  <th className="px-4 py-3 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {pageData.map((r) => {
                  const allowed = flows.filter((f) => f.from_state === (r.state ?? ""));
                  return (
                    <tr key={r.id} className="hover:bg-white/[0.03]">
                      {cols.map((c) => (
                        <td key={c.name} className="max-w-[220px] truncate px-4 py-3 text-slate-200">{formatValue(r.data?.[c.name], c.type)}</td>
                      ))}
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap justify-end gap-1">
                          {canTransition && allowed.map((f) => (
                            <Button key={f.id} size="sm" variant="ghost" disabled={busyId === r.id}
                              className="h-7 border border-white/10 px-2 text-[11px] text-[var(--nx-primary)] hover:bg-[var(--nx-primary)]/10"
                              onClick={() => onTransition(r, f.trigger)}>
                              {prettyName(f.trigger)}
                            </Button>
                          ))}
                          {canUpdate && (
                            <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-300 hover:bg-white/5" onClick={() => onEdit(r)} disabled={busyId === r.id}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {canDelete && (
                            <Button size="icon" variant="ghost" className="h-7 w-7 text-red-300 hover:bg-red-500/10" onClick={() => onDelete(r)} disabled={busyId === r.id}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {!canUpdate && !canDelete && !canTransition && (
                            <span className="text-[10px] text-slate-600">somente leitura</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}

              </tbody>
            </table>
          </div>
        )}
      </Card>

      {totalPages > 1 && (
        <div className="mt-3 flex items-center justify-end gap-2 text-xs text-slate-400">
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span>Página {page} de {totalPages}</span>
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setPage(Math.min(totalPages, page + 1))} disabled={page === totalPages}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

/* ---------------- Record Dialog (auto form) ---------------- */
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
      <DialogContent className="max-w-lg border-white/10 bg-[var(--nx-surface-muted)] text-slate-100">
        <DialogHeader>
          <DialogTitle>{record ? "Editar" : "Novo"} · {prettyName(entity.label ?? entity.name)}</DialogTitle>
        </DialogHeader>
        <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
          {fields.map((f) => (
            <div key={f.name}>
              <Label className="mb-1 block text-xs text-slate-400">{f.label ?? f.name}{f.required && <span className="text-red-400"> *</span>}</Label>
              {renderInput(f, values[f.name], (v) => setValues((s) => ({ ...s, [f.name]: v })))}
            </div>
          ))}
          {fields.length === 0 && <div className="text-sm text-slate-500">Esta entidade não declarou campos.</div>}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button className="text-white" style={{background: "var(--nx-primary)"}} disabled={saving}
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
  const cls = "border-white/10 bg-black/30 text-slate-100 placeholder:text-slate-500";
  if (f.type === "text" || f.type === "json") {
    return <Textarea className={cls} rows={3} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />;
  }
  if (f.type === "number") {
    return <Input type="number" className={cls} value={value === undefined || value === null ? "" : String(value)} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} />;
  }
  if (f.type === "boolean") {
    return (
      <select className={`w-full rounded-md border px-3 py-2 text-sm ${cls}`} value={String(!!value)} onChange={(e) => onChange(e.target.value === "true")}>
        <option value="false">Não</option>
        <option value="true">Sim</option>
      </select>
    );
  }
  if (f.type === "date") {
    return <Input type="date" className={cls} value={value ? String(value).slice(0, 10) : ""} onChange={(e) => onChange(e.target.value)} />;
  }
  return <Input className={cls} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />;
}

function defaultFor(t: FieldType): unknown {
  if (t === "number") return 0;
  if (t === "boolean") return false;
  return "";
}

/* ---------------- helpers ---------------- */
function prettyName(s: string | null | undefined): string {
  if (!s) return "";
  return s.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
function pickTitle(data: Record<string, unknown>, fields: Field[]): string {
  const pref = ["title", "name", "full_name", "label", "email"];
  for (const k of pref) if (data?.[k]) return String(data[k]);
  const first = fields.find((f) => f.type === "string" || f.type === "text");
  if (first && data?.[first.name]) return String(data[first.name]);
  return "Registro";
}
function formatValue(v: unknown, t?: FieldType): string {
  if (v == null || v === "") return "—";
  if (t === "boolean") return v ? "Sim" : "Não";
  if (t === "number") return String(v);
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

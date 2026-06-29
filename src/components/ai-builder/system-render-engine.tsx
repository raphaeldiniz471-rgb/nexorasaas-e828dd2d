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
  updateSystemPermission,
} from "@/lib/system-spec.functions";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  LayoutDashboard, Settings, Plus, Search, Pencil, Trash2,
  ChevronLeft, ChevronRight, Database, Workflow, Loader2, Inbox, Shield, Lock,
} from "lucide-react";
import { screensForCategory } from "./category-screens";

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
  const projectName = ((bundle?.spec?.intention as { business?: string })?.business) || "Sistema Nexora";

  const visibleEntities = useMemo(
    () => entities.filter((e) => can(permissions, previewRole, e.name, "can_view")),
    [entities, permissions, previewRole],
  );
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
      <div className="grid h-full place-items-center bg-[#0a0b14] text-slate-400">
        <div className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Carregando sistema…</div>
      </div>
    );
  }

  if (!bundle) {
    return (
      <div className="grid h-full place-items-center bg-[#0a0b14] p-8 text-center text-slate-400">
        <div>
          <Database className="mx-auto mb-3 h-8 w-8 opacity-50" />
          <p className="text-sm">Nenhum SystemSpec gerado ainda.</p>
          <p className="mt-1 text-xs opacity-70">Use o gerador no modo DATA-FIRST para criar o manifesto.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full overflow-hidden bg-[#0a0b14] text-slate-100">
      {/* Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-white/5 bg-[#0d0f1a] md:flex">
        <div className="border-b border-white/5 px-4 py-4">
          <div className="text-[10px] uppercase tracking-widest text-slate-500">Sistema</div>
          <div className="mt-0.5 truncate text-sm font-semibold">{projectName}</div>
          <div className="mt-1 text-[10px] uppercase tracking-wide text-indigo-400">{systemType}</div>
        </div>
        <nav className="flex-1 overflow-y-auto p-2">
          <SideItem icon={<LayoutDashboard className="h-4 w-4" />} active={view === "__dashboard"} onClick={() => setView("__dashboard")}>Dashboard</SideItem>
          <div className="mt-3 px-3 pb-1 text-[10px] uppercase tracking-widest text-slate-500">Módulos</div>
          {visibleEntities.map((e) => (
            <SideItem key={e.id} icon={<Database className="h-4 w-4" />}
              active={view === e.name}
              onClick={() => { setView(e.name); setPage(1); setQuery(""); }}
              count={records.filter((r) => r.entity_name === e.name).length}>
              {prettyName(e.label ?? e.name)}
            </SideItem>
          ))}
          {visibleEntities.length === 0 && (
            <div className="mt-1 flex items-center gap-2 px-3 py-2 text-xs text-slate-500"><Lock className="h-3 w-3" /> Sem módulos visíveis</div>
          )}
          {extraScreens.length > 0 && (
            <>
              <div className="mt-3 px-3 pb-1 text-[10px] uppercase tracking-widest text-slate-500">Telas</div>
              {extraScreens.map((s) => (
                <SideItem key={s.key} icon={s.icon} active={view === s.key} onClick={() => setView(s.key)}>{s.label}</SideItem>
              ))}
            </>
          )}
          <div className="mt-3 px-3 pb-1 text-[10px] uppercase tracking-widest text-slate-500">Sistema</div>
          <SideItem icon={<Settings className="h-4 w-4" />} active={view === "__settings"} onClick={() => setView("__settings")}>Configurações</SideItem>
        </nav>
        {/* Preview as role */}
        <div className="border-t border-white/5 p-3">
          <div className="mb-1 flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-slate-500">
            <Shield className="h-3 w-3" /> Visualizar como
          </div>
          <select value={previewRole} onChange={(e) => setPreviewRole(e.target.value)}
            className="w-full rounded-md border border-white/10 bg-black/30 px-2 py-1.5 text-xs text-slate-100">
            {(roles.length ? roles : [{ name: "admin", label: "Administrador" }, { name: "member", label: "Membro" }, { name: "viewer", label: "Visitante" }] as Role[]).map((r) => (
              <option key={r.name} value={r.name}>{r.label ?? r.name}</option>
            ))}
          </select>
        </div>
      </aside>

      {/* Main */}
      <main className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="flex h-14 items-center justify-between border-b border-white/5 bg-[#0d0f1a]/80 px-4 backdrop-blur">
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <span>{projectName}</span>
            <span className="text-slate-600">/</span>
            <span className="text-slate-200">
              {view === "__dashboard" ? "Dashboard" : view === "__settings" ? "Configurações" : currentExtra ? currentExtra.label : prettyName(currentEntity?.label ?? currentEntity?.name ?? "")}
            </span>
            <Badge variant="outline" className="ml-2 border-indigo-500/30 bg-indigo-500/10 text-[10px] text-indigo-200">
              <Shield className="mr-1 h-2.5 w-2.5" /> {previewRole}
            </Badge>
          </div>
          {currentEntity && canCreateHere && (
            <Button size="sm" className="bg-indigo-500 hover:bg-indigo-400" onClick={() => setEditing({ entity: currentEntity.name })}>
              <Plus className="mr-1 h-4 w-4" /> Novo
            </Button>
          )}
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {view === "__dashboard" && (
            <DashboardView entities={visibleEntities} records={records} states={states} systemType={systemType} onOpen={(n) => { setView(n); setPage(1); }} />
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
        active ? "bg-indigo-500/15 text-indigo-200" : "text-slate-300 hover:bg-white/5"
      }`}>
      {icon}
      <span className="flex-1 truncate">{children}</span>
      {typeof count === "number" && (
        <span className={`rounded px-1.5 py-0.5 text-[10px] ${active ? "bg-indigo-500/30 text-indigo-100" : "bg-white/5 text-slate-400"}`}>{count}</span>
      )}
    </button>
  );
}

/* ---------------- Dashboard ---------------- */
function DashboardView({
  entities, records, states, systemType, onOpen,
}: { entities: Entity[]; records: Rec[]; states: StateRow[]; systemType: string; onOpen: (name: string) => void }) {
  const kpis = entities.slice(0, 4).map((e) => ({
    name: e.name, label: prettyName(e.label ?? e.name),
    total: records.filter((r) => r.entity_name === e.name).length,
  }));
  const entitiesWithStates = entities.filter((e) => states.some((s) => s.entity_name === e.name));

  return (
    <div className="p-6">
      <div className="mb-6">
        <div className="text-[10px] uppercase tracking-widest text-slate-500">Visão geral</div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Painel {prettyName(systemType)}</h1>
        <p className="mt-1 text-sm text-slate-400">Indicadores em tempo real do sistema, alimentados pelo banco de dados.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.name} className="cursor-pointer border-white/5 bg-[#0d0f1a] p-4 transition hover:border-indigo-500/40"
            onClick={() => onOpen(k.name)}>
            <div className="text-[11px] uppercase tracking-widest text-slate-500">{k.label}</div>
            <div className="mt-2 text-3xl font-semibold text-white">{k.total}</div>
            <div className="mt-1 text-xs text-slate-500">registros</div>
          </Card>
        ))}
        {kpis.length === 0 && (
          <Card className="col-span-full border-white/5 bg-[#0d0f1a] p-8 text-center text-sm text-slate-400">
            Defina entidades no SystemSpec para ver KPIs aqui.
          </Card>
        )}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {entitiesWithStates.map((e) => {
          const machine = states.filter((s) => s.entity_name === e.name);
          const total = records.filter((r) => r.entity_name === e.name).length || 1;
          return (
            <Card key={e.id} className="border-white/5 bg-[#0d0f1a] p-4">
              <div className="mb-3 flex items-center gap-2">
                <Workflow className="h-4 w-4 text-indigo-300" />
                <div className="text-sm font-medium">{prettyName(e.label ?? e.name)} · distribuição de estados</div>
              </div>
              <div className="space-y-2">
                {machine.map((st) => {
                  const c = records.filter((r) => r.entity_name === e.name && r.state === st.name).length;
                  const pct = Math.round((c / total) * 100);
                  return (
                    <div key={st.name}>
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>{st.name}</span><span>{c} ({pct}%)</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded bg-white/5">
                        <div className="h-full bg-gradient-to-r from-indigo-500 to-fuchsia-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </div>

      <div className="mt-6">
        <div className="mb-2 text-[10px] uppercase tracking-widest text-slate-500">Atividade recente</div>
        <Card className="border-white/5 bg-[#0d0f1a]">
          <div className="divide-y divide-white/5">
            {records.slice(-6).reverse().map((r) => {
              const ent = entities.find((e) => e.name === r.entity_name);
              const title = pickTitle(r.data, ent?.schema?.fields ?? []);
              return (
                <div key={r.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                  <Database className="h-3.5 w-3.5 text-slate-500" />
                  <span className="text-slate-300">{title}</span>
                  <span className="text-xs text-slate-500">em {prettyName(ent?.label ?? r.entity_name)}</span>
                  {r.state && <Badge variant="outline" className="ml-auto border-white/10 text-[10px] text-slate-300">{r.state}</Badge>}
                </div>
              );
            })}
            {records.length === 0 && (
              <div className="px-4 py-6 text-center text-sm text-slate-500">Sem registros ainda — crie o primeiro em qualquer módulo.</div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ---------------- Settings ---------------- */
function SettingsView({ systemType, entities, flows, states, projectName, roles, permissions, specId }: {
  systemType: string; entities: Entity[]; flows: Flow[]; states: StateRow[]; projectName: string;
  roles: Role[]; permissions: Permission[]; specId: string;
}) {
  const updatePerm = useServerFn(updateSystemPermission);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const rolesList = roles.length ? roles : [
    { id: "r1", name: "admin", label: "Administrador", description: null, is_default: false },
    { id: "r2", name: "member", label: "Membro", description: null, is_default: true },
    { id: "r3", name: "viewer", label: "Visitante", description: null, is_default: false },
  ] as Role[];

  const togglePerm = async (role: string, entity: string, action: PermAction, value: boolean) => {
    const key = `${role}:${entity}:${action}`;
    setSavingKey(key);
    try {
      await updatePerm({ data: { specId, roleName: role, entityName: entity, patch: { [action]: value } as Record<string, boolean> } });
    } finally { setSavingKey(null); }
  };

  const actions: { key: PermAction; label: string }[] = [
    { key: "can_view", label: "Ver" },
    { key: "can_create", label: "Criar" },
    { key: "can_update", label: "Editar" },
    { key: "can_delete", label: "Excluir" },
    { key: "can_transition", label: "Transição" },
  ];

  return (
    <div className="space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Configurações do sistema</h1>
      <Card className="border-white/5 bg-[#0d0f1a] p-4 text-sm">
        <Row k="Nome" v={projectName} />
        <Row k="Tipo de sistema" v={systemType} />
        <Row k="Entidades" v={String(entities.length)} />
        <Row k="Estados modelados" v={String(states.length)} />
        <Row k="Fluxos / transições" v={String(flows.length)} />
        <Row k="Papéis configurados" v={String(rolesList.length)} />
      </Card>

      {/* Permission Matrix */}
      <Card className="border-white/5 bg-[#0d0f1a] p-4">
        <div className="mb-3 flex items-center gap-2">
          <Shield className="h-4 w-4 text-indigo-300" />
          <div className="text-sm font-medium">Permissões por papel</div>
          <Badge variant="outline" className="ml-auto border-indigo-500/30 text-[10px] text-indigo-200">Permission Engine v1</Badge>
        </div>
        <p className="mb-3 text-xs text-slate-500">Defina o que cada papel pode fazer em cada módulo. As alterações são salvas automaticamente.</p>

        <div className="space-y-4">
          {rolesList.map((role) => (
            <div key={role.name} className="rounded-lg border border-white/5 bg-black/20 p-3">
              <div className="mb-2 flex items-center gap-2">
                <Badge className="bg-indigo-500/20 text-indigo-100">{role.name}</Badge>
                <div className="text-xs text-slate-400">{role.label ?? role.name}{role.description ? ` · ${role.description}` : ""}</div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-xs">
                  <thead>
                    <tr className="text-left text-[10px] uppercase tracking-wider text-slate-500">
                      <th className="py-1.5 pr-3 font-medium">Módulo</th>
                      {actions.map((a) => <th key={a.key} className="px-2 py-1.5 text-center font-medium">{a.label}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {entities.map((e) => {
                      const p = permFor(permissions, role.name, e.name);
                      const hasStateMachine = states.some((s) => s.entity_name === e.name);
                      return (
                        <tr key={e.id}>
                          <td className="py-2 pr-3 text-slate-200">{prettyName(e.label ?? e.name)}</td>
                          {actions.map((a) => {
                            if (a.key === "can_transition" && !hasStateMachine) {
                              return <td key={a.key} className="px-2 py-2 text-center text-slate-700">—</td>;
                            }
                            const key = `${role.name}:${e.name}:${a.key}`;
                            const value = p ? !!p[a.key] : a.key === "can_view" || role.name === "admin";
                            return (
                              <td key={a.key} className="px-2 py-2 text-center">
                                <Checkbox checked={value} disabled={savingKey === key}
                                  onCheckedChange={(v) => void togglePerm(role.name, e.name, a.key, !!v)} />
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                    {entities.length === 0 && (
                      <tr><td colSpan={actions.length + 1} className="py-4 text-center text-slate-500">Sem entidades para configurar.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card className="border-white/5 bg-[#0d0f1a] p-4">
        <div className="mb-2 text-sm font-medium">Entidades & campos</div>
        <div className="space-y-3">
          {entities.map((e) => (
            <div key={e.id} className="rounded border border-white/5 bg-black/20 p-3">
              <div className="mb-1 text-sm font-medium">{prettyName(e.label ?? e.name)}</div>
              <div className="flex flex-wrap gap-1.5">
                {(e.schema?.fields ?? []).map((f) => (
                  <span key={f.name} className="rounded bg-white/5 px-2 py-0.5 text-[11px] text-slate-300">
                    {f.name}<span className="ml-1 text-slate-500">:{f.type}</span>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between border-b border-white/5 py-2 last:border-0"><span className="text-slate-400">{k}</span><span className="text-slate-100">{v}</span></div>;
}


/* ---------------- Entity CRUD ---------------- */
function EntityView({
  entity, records, flows, states, query, setQuery, page, setPage, busyId,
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
            className="border-white/10 bg-[#0d0f1a] pl-8 text-sm text-slate-100 placeholder:text-slate-500" />
        </div>
        <div className="text-xs text-slate-500">{filtered.length} resultado(s)</div>
      </div>

      <Card className="border-white/5 bg-[#0d0f1a] p-0 overflow-hidden">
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
                  {states.length > 0 && <th className="px-4 py-3 text-left font-medium">Estado</th>}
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
                      {states.length > 0 && (
                        <td className="px-4 py-3">
                          {r.state ? <Badge variant="outline" className="border-indigo-500/30 bg-indigo-500/10 text-indigo-200">{r.state}</Badge> : <span className="text-slate-600">—</span>}
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap justify-end gap-1">
                          {canTransition && allowed.map((f) => (
                            <Button key={f.id} size="sm" variant="ghost" disabled={busyId === r.id}
                              className="h-7 border border-white/10 px-2 text-[11px] text-indigo-200 hover:bg-indigo-500/10"
                              onClick={() => onTransition(r, f.trigger)}>
                              {f.trigger}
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
      <DialogContent className="max-w-lg border-white/10 bg-[#0d0f1a] text-slate-100">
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
          <Button className="bg-indigo-500 hover:bg-indigo-400" disabled={saving}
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

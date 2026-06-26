import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { CONNECTORS, CATEGORIES, type Connector } from "@/lib/connectors-catalog";
import {
  listUserApiKeys, saveUserApiKey, deleteUserApiKey,
  testConnector, listConnectorLogs, getUserApiKey,
} from "@/lib/connectors.functions";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Check, Lock, Plug, Search, Trash2, Zap, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

type SavedKey = { id: string; provider: string; label: string | null; status: string; last_tested_at: string | null };

export function ConnectorsHub() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("Todos");
  const [planFilter, setPlanFilter] = useState<"all"|"free"|"pro">("all");
  const [editing, setEditing] = useState<Connector | null>(null);

  const profile = useQuery({
    queryKey: ["nx-plan"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return { plan: "free" as const };
      const { data } = await supabase.from("profiles").select("plan").eq("id", u.user.id).maybeSingle();
      return { plan: (data?.plan ?? "free") as "free"|"pro" };
    },
  });
  const isPro = profile.data?.plan === "pro";

  const listFn = useServerFn(listUserApiKeys);
  const keys = useQuery({ queryKey: ["user-api-keys"], queryFn: () => listFn() });
  const savedByProvider = useMemo(() => {
    const m = new Map<string, SavedKey>();
    (keys.data ?? []).forEach((k: any) => m.set(k.provider, k));
    return m;
  }, [keys.data]);

  const filtered = useMemo(() => CONNECTORS.filter(c =>
    (cat === "Todos" || c.category === cat) &&
    (planFilter === "all" || c.plan === planFilter) &&
    (q.trim() === "" || c.name.toLowerCase().includes(q.toLowerCase()) || c.category.toLowerCase().includes(q.toLowerCase()))
  ), [q, cat, planFilter]);

  return (
    <div className="flex h-full w-full gap-4 p-4 md:p-6">
      {/* Sidebar de categorias */}
      <aside className="hidden md:flex w-56 shrink-0 flex-col gap-1 rounded-2xl border border-white/10 bg-white/[0.02] p-3 overflow-y-auto">
        <div className="px-2 pb-2 text-[11px] uppercase tracking-wider text-white/40">Categorias</div>
        {["Todos", ...CATEGORIES].map(c => (
          <button key={c} onClick={() => setCat(c)}
            className={`text-left rounded-lg px-3 py-2 text-sm transition ${cat === c ? "bg-violet-500/20 text-white" : "text-white/70 hover:bg-white/[0.04]"}`}>
            {c}
          </button>
        ))}
      </aside>

      {/* Conteúdo */}
      <section className="flex-1 min-w-0 flex flex-col gap-4">
        <header className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-2xl bg-gradient-to-br from-violet-500/20 to-sky-400/10 px-3 py-2">
            <Plug className="h-5 w-5 text-violet-300" />
            <div>
              <div className="font-semibold text-white">Hub de Conectores</div>
              <div className="text-[11px] text-white/50">Integre seu site/app a qualquer serviço</div>
            </div>
          </div>
          <div className="flex-1 min-w-[200px] relative">
            <Search className="h-4 w-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar conector..." className="pl-9 bg-white/[0.03] border-white/10" />
          </div>
          <div className="flex gap-1 rounded-xl bg-white/[0.04] p-1">
            {(["all","free","pro"] as const).map(p => (
              <button key={p} onClick={() => setPlanFilter(p)}
                className={`px-3 py-1.5 text-xs rounded-lg ${planFilter === p ? "bg-violet-500/30 text-white" : "text-white/60"}`}>
                {p === "all" ? "Todos" : p.toUpperCase()}
              </button>
            ))}
          </div>
        </header>

        {!isPro && (
          <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.04] px-3 py-2 text-xs text-amber-200/80 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" /> Plano Free: conectores PRO ficam visíveis com cadeado. Faça upgrade para liberar.
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 overflow-y-auto pr-1">
          {filtered.map(c => {
            const saved = savedByProvider.get(c.id);
            const locked = c.plan === "pro" && !isPro;
            return (
              <button key={c.id} disabled={locked && !saved} onClick={() => !locked && setEditing(c)}
                className={`group text-left rounded-2xl border p-4 transition relative ${
                  saved ? "border-emerald-400/30 bg-emerald-400/[0.04]" :
                  locked ? "border-white/5 bg-white/[0.01] opacity-60 cursor-not-allowed" :
                  "border-white/10 bg-white/[0.02] hover:border-violet-400/40 hover:bg-white/[0.04]"
                }`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">{c.name}</div>
                    <div className="text-[11px] text-white/50">{c.category}</div>
                  </div>
                  {saved ? <Check className="h-4 w-4 text-emerald-400 shrink-0" /> :
                    locked ? <Lock className="h-4 w-4 text-white/40 shrink-0" /> : null}
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <Badge variant="outline" className={c.plan === "pro" ? "border-violet-400/40 text-violet-200" : "border-emerald-400/40 text-emerald-200"}>
                    {c.plan.toUpperCase()}
                  </Badge>
                  {saved && <span className="text-[10px] text-emerald-300/80">Conectado</span>}
                </div>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="col-span-full text-center text-sm text-white/40 py-12">Nenhum conector encontrado.</div>
          )}
        </div>
      </section>

      <ConnectorDrawer
        connector={editing}
        onClose={() => setEditing(null)}
        savedId={editing ? savedByProvider.get(editing.id)?.id ?? null : null}
        onChanged={() => {
          qc.invalidateQueries({ queryKey: ["user-api-keys"] });
        }}
      />
    </div>
  );
}

function ConnectorDrawer({ connector, onClose, savedId, onChanged }: {
  connector: Connector | null; onClose: () => void; savedId: string | null; onChanged: () => void;
}) {
  const [fields, setFields] = useState<Record<string,string>>({});
  const [busy, setBusy] = useState<"test"|"save"|"delete"|null>(null);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  const getFn = useServerFn(getUserApiKey);
  const saveFn = useServerFn(saveUserApiKey);
  const delFn = useServerFn(deleteUserApiKey);
  const testFn = useServerFn(testConnector);
  const logsFn = useServerFn(listConnectorLogs);

  const logs = useQuery({
    queryKey: ["connector-logs", connector?.id],
    queryFn: () => logsFn({ data: { provider: connector!.id, limit: 5 } }),
    enabled: !!connector,
  });

  // carrega saved
  useState(() => { return null; });
  // Carregamento via efeito simples ao abrir
  useMemo(() => {
    if (!connector) { setFields({}); setResult(null); return; }
    if (savedId) {
      getFn({ data: { id: savedId } }).then((row: any) => {
        if (row?.fields) setFields(row.fields);
      }).catch(() => {});
    } else {
      setFields({});
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connector?.id, savedId]);

  if (!connector) return null;

  const set = (k: string, v: string) => setFields(p => ({ ...p, [k]: v }));

  const doTest = async () => {
    setBusy("test"); setResult(null);
    try {
      const r = await testFn({ data: { provider: connector.id, fields } });
      setResult({ ok: r.ok, message: r.message });
      r.ok ? toast.success("Conexão validada") : toast.error(r.message);
    } catch (e: any) { toast.error(e?.message ?? "Falha"); }
    finally { setBusy(null); }
  };
  const doSave = async () => {
    setBusy("save");
    try {
      await saveFn({ data: { provider: connector.id, fields } });
      toast.success(`${connector.name} salvo na sua biblioteca`);
      onChanged();
    } catch (e: any) { toast.error(e?.message ?? "Falha ao salvar"); }
    finally { setBusy(null); }
  };
  const doDelete = async () => {
    if (!savedId) return;
    setBusy("delete");
    try {
      await delFn({ data: { id: savedId } });
      toast.success("Removido"); onChanged(); onClose();
    } catch (e: any) { toast.error(e?.message ?? "Falha"); }
    finally { setBusy(null); }
  };

  return (
    <Sheet open={!!connector} onOpenChange={v => !v && onClose()}>
      <SheetContent className="w-full sm:max-w-md bg-[#0a0d1f] border-white/10 overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2 text-white">
            <Plug className="h-4 w-4 text-violet-300" /> {connector.name}
          </SheetTitle>
        </SheetHeader>

        <div className="mt-4 space-y-3">
          {connector.fields.map(f => (
            <div key={f.key} className="space-y-1">
              <label className="text-[11px] uppercase tracking-wider text-white/50">{f.label}</label>
              <Input type={f.secret ? "password" : "text"} placeholder={f.placeholder ?? f.label}
                value={fields[f.key] ?? ""} onChange={e => set(f.key, e.target.value)}
                className="bg-white/[0.03] border-white/10" />
            </div>
          ))}
        </div>

        {result && (
          <div className={`mt-3 rounded-lg px-3 py-2 text-xs ${result.ok ? "bg-emerald-400/10 text-emerald-200" : "bg-rose-400/10 text-rose-200"}`}>
            {result.message}
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={doTest} disabled={!!busy} variant="outline" className="border-white/10">
            {busy === "test" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
            Testar conexão
          </Button>
          <Button onClick={doSave} disabled={!!busy} className="bg-gradient-to-r from-violet-500 to-sky-400 text-black">
            {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Salvar na biblioteca
          </Button>
          {savedId && (
            <Button onClick={doDelete} disabled={!!busy} variant="ghost" className="text-rose-300 hover:text-rose-200">
              <Trash2 className="h-4 w-4" /> Remover
            </Button>
          )}
        </div>

        <div className="mt-6">
          <div className="text-[11px] uppercase tracking-wider text-white/40 mb-2">Últimos testes</div>
          <div className="space-y-1">
            {(logs.data ?? []).map((l: any) => (
              <div key={l.id} className="flex items-center justify-between text-xs rounded-md bg-white/[0.02] px-2 py-1.5">
                <span className={l.status === "ok" ? "text-emerald-300" : "text-rose-300"}>{l.status}</span>
                <span className="text-white/60 truncate mx-2 flex-1">{l.message}</span>
                <span className="text-white/40">{l.latency_ms}ms</span>
              </div>
            ))}
            {(logs.data ?? []).length === 0 && <div className="text-xs text-white/30">Sem registros ainda.</div>}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

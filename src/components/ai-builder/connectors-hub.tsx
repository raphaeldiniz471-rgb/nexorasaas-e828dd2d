import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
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
import {
  Check, Lock, Plug, Search, Trash2, Zap, Loader2, ShieldCheck,
  Crown, Settings, Plus, ExternalLink, ArrowLeft,
} from "lucide-react";
import { toast } from "sonner";

const LOGO_MAP: Record<string, { slug: string; color: string }> = {
  supabase: { slug: "supabase", color: "3FCF8E" },
  firebase: { slug: "firebase", color: "DD2C00" },
  postgresql: { slug: "postgresql", color: "4169E1" },
  mysql: { slug: "mysql", color: "4479A1" },
  mongodb: { slug: "mongodb", color: "47A248" },
  google_login: { slug: "google", color: "4285F4" },
  github_login: { slug: "github", color: "ffffff" },
  microsoft_login: { slug: "microsoft", color: "5E5E5E" },
  clerk: { slug: "clerk", color: "6C47FF" },
  auth0: { slug: "auth0", color: "EB5424" },
  openai: { slug: "openai", color: "ffffff" },
  anthropic: { slug: "anthropic", color: "D97757" },
  grok: { slug: "x", color: "ffffff" },
  deepseek: { slug: "deepseek", color: "4D6BFE" },
  stripe: { slug: "stripe", color: "635BFF" },
  mercadopago: { slug: "mercadopago", color: "00B1EA" },
  asaas: { slug: "moneygram", color: "17B26A" },
  paypal: { slug: "paypal", color: "003087" },
  kiwify: { slug: "kickstarter", color: "05CE78" },
  hotmart: { slug: "hotjar", color: "FF3C00" },
  ga: { slug: "googleanalytics", color: "E37400" },
  meta_pixel: { slug: "meta", color: "0467DF" },
  gsc: { slug: "googlesearchconsole", color: "458CF5" },
  clarity: { slug: "microsoft", color: "5E5E5E" },
  vercel: { slug: "vercel", color: "ffffff" },
  netlify: { slug: "netlify", color: "00C7B7" },
  cloudflare: { slug: "cloudflare", color: "F38020" },
  whatsapp: { slug: "whatsapp", color: "25D366" },
  telegram: { slug: "telegram", color: "26A5E4" },
  discord: { slug: "discord", color: "5865F2" },
  sendgrid: { slug: "sendgrid", color: "1A82E2" },
  n8n: { slug: "n8n", color: "EA4B71" },
  zapier: { slug: "zapier", color: "FF4A00" },
  make: { slug: "make", color: "6D00CC" },
  cloudflare_dns: { slug: "cloudflare", color: "F38020" },
  registrobr: { slug: "internetarchive", color: "00A98F" },
  godaddy: { slug: "godaddy", color: "1BDBDB" },
  namecheap: { slug: "namecheap", color: "DE3910" },
};
const logoFor = (id: string) => {
  const l = LOGO_MAP[id];
  return l ? `https://cdn.simpleicons.org/${l.slug}/${l.color}` : null;
};

type SavedKey = { id: string; provider: string; label: string | null; status: string; last_tested_at: string | null };

export function ConnectorsHub({ projectId, onBack }: { projectId: string | null; onBack?: () => void }) {
  if (!projectId) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#06081a] text-center text-sm text-muted-foreground p-8">
        Selecione ou crie um site para gerenciar conectores deste projeto.
      </div>
    );
  }
  return <ConnectorsHubInner projectId={projectId} onBack={onBack} />;
}

function ConnectorsHubInner({ projectId, onBack }: { projectId: string; onBack?: () => void }) {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("Todos");
  const [planFilter, setPlanFilter] = useState<"all" | "free" | "pro">("all");
  const [editing, setEditing] = useState<Connector | null>(null);

  const profile = useQuery({
    queryKey: ["nx-plan"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return { plan: "free" as const };
      const { data } = await supabase.from("profiles").select("plan").eq("id", u.user.id).maybeSingle();
      const plan = (data?.plan ?? "free") as string;
      return { plan: (plan === "pro" || plan === "business" ? "pro" : "free") as "free" | "pro" };
    },
  });
  const isPro = profile.data?.plan === "pro";

  const listFn = useServerFn(listUserApiKeys);
  const keys = useQuery({ queryKey: ["user-api-keys", projectId], queryFn: () => listFn({ data: { projectId } }) });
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

  const total = CONNECTORS.length;
  const connectedCount = savedByProvider.size;

  return (
    <div className="flex h-full w-full flex-col bg-gradient-to-b from-[#06081a] via-[#070920] to-[#05071a] text-white">
      {/* ===== Header ===== */}
      <div className="border-b border-border px-4 py-4 md:px-6 md:py-5">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="mb-3 inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground hover:border-violet-400/40 hover:bg-accent hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Voltar ao chat do projeto
          </button>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-violet-500/30 to-sky-400/20 ring-1 ring-violet-400/30">
              <Plug className="h-5 w-5 text-violet-200" />
            </div>
            <div>
              <h1 className="text-lg font-semibold md:text-xl">Hub de Conectores</h1>
              <p className="text-xs text-muted-foreground">
                {connectedCount} de {total} integrações ativas · Plano <span className={isPro ? "text-violet-300" : "text-emerald-300"}>{isPro ? "PRO" : "FREE"}</span>
              </p>
            </div>
          </div>
          {!isPro && (
            <Button asChild size="sm" className="ml-auto bg-gradient-to-r from-amber-400 to-orange-500 text-black hover:opacity-90">
              <Link to="/creditos"><Crown className="mr-1 h-3.5 w-3.5" /> Upgrade PRO</Link>
            </Button>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 sm:min-w-[180px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q} onChange={e => setQ(e.target.value)}
              placeholder="Buscar conector..."
              className="border-border bg-muted/40 pl-9 text-foreground placeholder:text-muted-foreground"
            />
          </div>
          <div className="flex gap-1 rounded-xl bg-muted/40 p-1">
            {(["all", "free", "pro"] as const).map(p => (
              <button key={p} onClick={() => setPlanFilter(p)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${planFilter === p ? "bg-violet-500/30 text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                {p === "all" ? "Todos" : p.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Chips de categoria — funciona em qualquer largura */}
        <div className="-mx-4 mt-3 overflow-x-auto px-4 md:mx-0 md:px-0">
          <div className="flex gap-2 pb-1">
            {["Todos", ...CATEGORIES].map(c => (
              <button key={c} onClick={() => setCat(c)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  cat === c
                    ? "border-violet-400/50 bg-violet-500/20 text-foreground"
                    : "border-border bg-muted/40 text-muted-foreground hover:border-border hover:text-foreground"
                }`}>
                {c}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ===== Grid ===== */}
      <div className="flex-1 overflow-y-auto px-4 py-4 md:px-6 md:py-6">
        {!isPro && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.04] px-3 py-2 text-xs text-amber-100/80">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Conectores <strong>PRO</strong> ficam visíveis com cadeado. Faça upgrade para liberar todos.</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map(c => {
            const saved = savedByProvider.get(c.id);
            const locked = c.plan === "pro" && !isPro && !saved;
            return (
              <article key={c.id}
                className={`group relative flex flex-col rounded-2xl border p-4 transition ${
                  saved ? "border-emerald-400/30 bg-emerald-400/[0.05]" :
                  locked ? "border-border bg-muted/40 opacity-75" :
                  "border-border bg-muted/40 hover:-translate-y-0.5 hover:border-violet-400/40 hover:bg-accent"
                }`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`grid h-9 w-9 place-items-center overflow-hidden rounded-xl text-sm font-bold ${
                      saved ? "bg-emerald-500/15 text-emerald-200" : "bg-muted/40 text-muted-foreground"
                    }`}>
                      {logoFor(c.id) ? (
                        <img
                          src={logoFor(c.id)!}
                          alt={c.name}
                          loading="lazy"
                          className="h-5 w-5 object-contain"
                          onError={(e) => {
                            const el = e.currentTarget;
                            el.style.display = "none";
                            const parent = el.parentElement;
                            if (parent && !parent.querySelector("span")) {
                              const span = document.createElement("span");
                              span.textContent = c.name.slice(0, 1);
                              parent.appendChild(span);
                            }
                          }}
                        />
                      ) : (
                        c.name.slice(0, 1)
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{c.name}</div>
                      <div className="text-[11px] text-muted-foreground">{c.category}</div>
                    </div>
                  </div>
                  {c.plan === "pro" && (
                    <Badge className="border-violet-400/40 bg-violet-500/15 text-[10px] text-violet-200">PRO</Badge>
                  )}
                </div>

                {c.description && (
                  <p className="mt-3 line-clamp-2 text-[12px] leading-relaxed text-muted-foreground">{c.description}</p>
                )}

                <div className="mt-3 flex items-center gap-1.5">
                  <span className={`h-1.5 w-1.5 rounded-full ${saved ? "bg-emerald-400" : "bg-muted/40"}`} />
                  <span className="text-[11px] text-muted-foreground">{saved ? "Conectado" : "Não conectado"}</span>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {locked ? (
                    <Button asChild size="sm" className="h-8 w-full bg-gradient-to-r from-amber-400 to-orange-500 text-black hover:opacity-90">
                      <Link to="/creditos"><Lock className="mr-1 h-3.5 w-3.5" /> Fazer Upgrade</Link>
                    </Button>
                  ) : saved ? (
                    <>
                      <Button size="sm" variant="outline" onClick={() => setEditing(c)}
                        className="h-8 flex-1 border-border bg-muted/40 text-foreground hover:bg-accent">
                        <Settings className="mr-1 h-3.5 w-3.5" /> Configurar
                      </Button>
                    </>
                  ) : (
                    <Button size="sm" onClick={() => setEditing(c)}
                      className="h-8 w-full bg-gradient-to-r from-violet-500 to-sky-400 font-medium text-black hover:opacity-95">
                      <Plus className="mr-1 h-3.5 w-3.5" /> Conectar
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
          {filtered.length === 0 && (
            <div className="col-span-full py-16 text-center text-sm text-muted-foreground">
              Nenhum conector encontrado.
            </div>
          )}
        </div>
      </div>

      <ConnectorDrawer
        connector={editing}
        projectId={projectId}
        onClose={() => setEditing(null)}
        savedId={editing ? savedByProvider.get(editing.id)?.id ?? null : null}
        onChanged={() => qc.invalidateQueries({ queryKey: ["user-api-keys", projectId] })}
      />
    </div>
  );
}

function ConnectorDrawer({ connector, projectId, onClose, savedId, onChanged }: {
  connector: Connector | null; projectId: string; onClose: () => void; savedId: string | null; onChanged: () => void;
}) {
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<"test" | "save" | "delete" | null>(null);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  const getFn = useServerFn(getUserApiKey);
  const saveFn = useServerFn(saveUserApiKey);
  const delFn = useServerFn(deleteUserApiKey);
  const testFn = useServerFn(testConnector);
  const logsFn = useServerFn(listConnectorLogs);

  const logs = useQuery({
    queryKey: ["connector-logs", projectId, connector?.id],
    queryFn: () => logsFn({ data: { projectId, provider: connector!.id, limit: 5 } }),
    enabled: !!connector,
  });

  useEffect(() => {
    if (!connector) { setFields({}); setResult(null); return; }
    if (savedId) {
      getFn({ data: { id: savedId } }).then((row: any) => {
        if (row?.fields) setFields(row.fields);
      }).catch(() => {});
    } else {
      setFields({});
    }
  }, [connector?.id, savedId]);

  if (!connector) return null;
  const set = (k: string, v: string) => setFields(p => ({ ...p, [k]: v }));

  const doTest = async () => {
    setBusy("test"); setResult(null);
    try {
      const r = await testFn({ data: { projectId, provider: connector.id, fields } });
      setResult({ ok: r.ok, message: r.message });
      r.ok ? toast.success("Conexão validada") : toast.error(r.message);
    } catch (e: any) { toast.error(e?.message ?? "Falha"); }
    finally { setBusy(null); }
  };
  const doSave = async () => {
    setBusy("save");
    try {
      await saveFn({ data: { projectId, provider: connector.id, fields } });
      toast.success(`${connector.name} salvo`);
      onChanged();
    } catch (e: any) { toast.error(e?.message ?? "Falha ao salvar"); }
    finally { setBusy(null); }
  };
  const doDelete = async () => {
    if (!savedId) return;
    setBusy("delete");
    try {
      await delFn({ data: { id: savedId } });
      toast.success("Desconectado"); onChanged(); onClose();
    } catch (e: any) { toast.error(e?.message ?? "Falha"); }
    finally { setBusy(null); }
  };

  return (
    <Sheet open={!!connector} onOpenChange={v => !v && onClose()}>
      <SheetContent className="w-full overflow-y-auto border-border bg-[#0a0d1f] text-foreground sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2 text-foreground">
            <Plug className="h-4 w-4 text-violet-300" /> {connector.name}
            {connector.plan === "pro" && <Badge className="border-violet-400/40 bg-violet-500/15 text-[10px] text-violet-200">PRO</Badge>}
          </SheetTitle>
        </SheetHeader>

        {connector.description && (
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{connector.description}</p>
        )}
        {connector.docs && (
          <a href={connector.docs} target="_blank" rel="noreferrer"
            className="mt-2 inline-flex items-center gap-1 text-[11px] text-violet-300 hover:underline">
            Documentação <ExternalLink className="h-3 w-3" />
          </a>
        )}

        <div className="mt-5 space-y-3">
          {connector.fields.map(f => (
            <div key={f.key} className="space-y-1">
              <label className="text-[11px] uppercase tracking-wider text-muted-foreground">{f.label}</label>
              <Input type={f.secret ? "password" : "text"} placeholder={f.placeholder ?? f.label}
                value={fields[f.key] ?? ""} onChange={e => set(f.key, e.target.value)}
                className="border-border bg-muted/40 text-foreground" />
            </div>
          ))}
        </div>

        {result && (
          <div className={`mt-3 rounded-lg px-3 py-2 text-xs ${result.ok ? "bg-emerald-400/10 text-emerald-200" : "bg-rose-400/10 text-rose-200"}`}>
            {result.message}
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={doTest} disabled={!!busy} variant="outline"
            className="border-border bg-muted/40 text-foreground hover:bg-accent">
            {busy === "test" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Zap className="mr-1 h-4 w-4" />}
            Testar
          </Button>
          <Button onClick={doSave} disabled={!!busy}
            className="bg-gradient-to-r from-violet-500 to-sky-400 font-medium text-black">
            {busy === "save" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Check className="mr-1 h-4 w-4" />}
            {savedId ? "Atualizar" : "Conectar"}
          </Button>
          {savedId && (
            <Button onClick={doDelete} disabled={!!busy} variant="ghost"
              className="text-rose-300 hover:bg-rose-500/10 hover:text-rose-200">
              <Trash2 className="mr-1 h-4 w-4" /> Desconectar
            </Button>
          )}
        </div>

        <div className="mt-6">
          <div className="mb-2 text-[11px] uppercase tracking-wider text-muted-foreground">Últimos testes</div>
          <div className="space-y-1">
            {(logs.data ?? []).map((l: any) => (
              <div key={l.id} className="flex items-center justify-between rounded-md bg-muted/40 px-2 py-1.5 text-xs">
                <span className={l.status === "ok" ? "text-emerald-300" : "text-rose-300"}>{l.status}</span>
                <span className="mx-2 flex-1 truncate text-muted-foreground">{l.message}</span>
                <span className="text-muted-foreground">{l.latency_ms}ms</span>
              </div>
            ))}
            {(logs.data ?? []).length === 0 && <div className="text-xs text-muted-foreground">Sem registros ainda.</div>}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

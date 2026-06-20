import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Loader2, Sparkles, TrendingUp, AlertTriangle, Target, Bot, Plug,
  Facebook, Chrome, Activity, Zap,
} from "lucide-react";
import { toast } from "sonner";
import { auditCampaign, adsConsult } from "@/lib/ads-intelligence.functions";
import { startAdsOAuth, listAdsConnections, disconnectAdsAccount, syncAdsAccount } from "@/lib/ads-connections.functions";
import { useEffect } from "react";

export const Route = createFileRoute("/_authenticated/ads-intelligence")({
  component: AdsIntelligencePage,
  head: () => ({ meta: [{ title: "Ads Intelligence · Nexora" }] }),
});

type AuditResult = Awaited<ReturnType<typeof auditCampaign>>;
type Metric = {
  platform: "meta" | "google";
  spend?: number; impressions?: number; clicks?: number;
  ctr?: number; cpc?: number; cpm?: number;
  conversions?: number; cpa?: number; roas?: number;
  frequency?: number; qualityScore?: number; notes?: string;
};

const CONNECTORS = [
  {
    id: "google",
    name: "Google Ads",
    icon: Chrome,
    accent: "from-yellow-400/20 to-orange-500/10",
    iconColor: "text-yellow-400",
    description: "Campanhas, palavras-chave, públicos, conversões e métricas em tempo real.",
  },
  {
    id: "meta",
    name: "Meta Ads",
    icon: Facebook,
    accent: "from-blue-500/20 to-violet-500/10",
    iconColor: "text-blue-400",
    description: "Contas, páginas, pixels, criativos, públicos e performance unificada.",
  },
] as const;

function AdsIntelligencePage() {
  const runAudit = useServerFn(auditCampaign);
  const runConsult = useServerFn(adsConsult);

  const [product, setProduct] = useState("");
  const [objective, setObjective] = useState("");
  const [landingUrl, setLandingUrl] = useState("");
  const [creativeNotes, setCreativeNotes] = useState("");
  const [metrics, setMetrics] = useState<Metric[]>([
    { platform: "meta", spend: 1000, impressions: 80000, clicks: 1600, ctr: 2, cpc: 0.62, cpa: 35, roas: 1.8, frequency: 3.2, conversions: 28 },
  ]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AuditResult | null>(null);

  const [chatInput, setChatInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chat, setChat] = useState<{ role: "user" | "ai"; text: string }[]>([]);

  const fnStart = useServerFn(startAdsOAuth);
  const fnList = useServerFn(listAdsConnections);
  const fnDisconnect = useServerFn(disconnectAdsAccount);
  const fnSync = useServerFn(syncAdsAccount);

  type Conn = { provider: string; account_name: string | null; status: string; expires_at: string | null };
  const [connections, setConnections] = useState<Conn[]>([]);
  const [connBusy, setConnBusy] = useState<string | null>(null);

  const refreshConns = async () => {
    try {
      const r = await fnList({});
      setConnections(r.items as Conn[]);
    } catch { /* unauth on first load is fine */ }
  };
  useEffect(() => { refreshConns(); }, []);

  const connectProvider = async (provider: string) => {
    setConnBusy(provider);
    try {
      const r = await fnStart({ data: { provider: provider as never } });
      window.location.href = r.url;
    } catch (e) {
      toast.error((e as Error).message);
      setConnBusy(null);
    }
  };
  const disconnectProvider = async (provider: string) => {
    setConnBusy(provider);
    try {
      await fnDisconnect({ data: { provider: provider as never } });
      toast.success("Desconectado");
      await refreshConns();
    } catch (e) {
      toast.error((e as Error).message);
    } finally { setConnBusy(null); }
  };
  const syncProvider = async (provider: string) => {
    setConnBusy(provider);
    try {
      await fnSync({ data: { provider: provider as never } });
      toast.success("Sincronizado");
      await refreshConns();
    } catch (e) {
      toast.error((e as Error).message);
    } finally { setConnBusy(null); }
  };
  const isConnected = (id: string) => connections.some((c) => c.provider === id && c.status === "connected");

  const updateMetric = (i: number, patch: Partial<Metric>) =>
    setMetrics((m) => m.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const addMetric = (platform: "meta" | "google") =>
    setMetrics((m) => [...m, { platform }]);
  const removeMetric = (i: number) => setMetrics((m) => m.filter((_, k) => k !== i));

  const submit = async () => {
    if (!product.trim() || metrics.length === 0) {
      toast.error("Preencha produto e ao menos 1 métrica");
      return;
    }
    setLoading(true); setResult(null);
    try {
      const r = await runAudit({ data: {
        product, objective: objective || undefined,
        landingUrl: landingUrl || undefined,
        creativeNotes: creativeNotes || undefined,
        metrics,
      }});
      setResult(r);
      toast.success(`Auditoria completa — Score ${r.scoreOverall}/100`);
    } catch (e) {
      toast.error((e as Error).message || "Falha na auditoria");
    } finally { setLoading(false); }
  };

  const ask = async () => {
    if (!chatInput.trim()) return;
    const q = chatInput.trim();
    setChat((c) => [...c, { role: "user", text: q }]);
    setChatInput(""); setChatBusy(true);
    try {
      const ctx = result
        ? `Score: ${result.scoreOverall}/100. Resumo: ${result.summary}. Diagnósticos: ${result.diagnostics.slice(0,3).map(d=>d.title).join("; ")}.`
        : `Produto: ${product || "—"}. Métricas: ${JSON.stringify(metrics)}`;
      const r = await runConsult({ data: { question: q, context: ctx } });
      setChat((c) => [...c, { role: "ai", text: r.answer }]);
    } catch (e) {
      toast.error((e as Error).message || "Falha");
    } finally { setChatBusy(false); }
  };

  const sevColor = (s: string) => ({
    critico: "bg-red-500/15 text-red-300 border-red-500/30",
    alto: "bg-orange-500/15 text-orange-300 border-orange-500/30",
    medio: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
    baixo: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  }[s] || "bg-muted text-muted-foreground");

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <header>
        <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-violet-300">
          <Sparkles className="h-3 w-3" /> Nexora Ads Intelligence
        </div>
        <h1 className="mt-2 text-3xl font-semibold">Auditoria & Otimização de Tráfego com IA</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Conecte suas contas, analise campanhas, descubra gargalos e receba recomendações acionáveis. 2 créditos por auditoria.
        </p>
      </header>

      <Tabs defaultValue="audit" className="space-y-4">
        <TabsList className="flex flex-wrap">
          <TabsTrigger value="audit"><TrendingUp className="h-4 w-4 mr-1"/>Auditoria</TabsTrigger>
          <TabsTrigger value="connections"><Plug className="h-4 w-4 mr-1"/>Conexões</TabsTrigger>
          <TabsTrigger value="chat"><Bot className="h-4 w-4 mr-1"/>Consultor IA</TabsTrigger>
        </TabsList>

        <TabsContent value="connections" className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {CONNECTORS.map((c) => {
              const Icon = c.icon;
              const conn = connections.find((x) => x.provider === c.id);
              const on = !!conn && conn.status === "connected";
              const busy = connBusy === c.id;
              const lastSync = conn?.metadata && typeof conn.metadata === "object"
                ? ((conn.metadata as Record<string, unknown>).last_sync as string | undefined)
                : undefined;
              const expSoon = conn?.expires_at && new Date(conn.expires_at).getTime() < Date.now() + 24 * 3600_000;
              const health = !on ? "off" : expSoon ? "warn" : "ok";
              return (
                <Card key={c.id} className={`relative overflow-hidden p-5 bg-gradient-to-br ${c.accent}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="rounded-lg bg-card/80 p-2 border">
                        <Icon className={`h-6 w-6 ${c.iconColor}`} />
                      </div>
                      <div>
                        <div className="font-semibold flex items-center gap-2">
                          {c.name}
                          <span className={`inline-block h-2 w-2 rounded-full ${
                            health === "ok" ? "bg-emerald-400" : health === "warn" ? "bg-yellow-400" : "bg-muted-foreground/40"
                          }`} />
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">{c.description}</div>
                      </div>
                    </div>
                    <Badge variant={on ? "default" : "outline"} className={on ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30" : ""}>
                      {on ? "Conectado" : "Desconectado"}
                    </Badge>
                  </div>

                  {on && (
                    <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-md border bg-card/40 p-2">
                        <div className="text-muted-foreground">Última sincronização</div>
                        <div className="font-medium mt-0.5">
                          {lastSync ? new Date(lastSync).toLocaleString("pt-BR") : "Nunca"}
                        </div>
                      </div>
                      <div className="rounded-md border bg-card/40 p-2">
                        <div className="text-muted-foreground">Saúde da conexão</div>
                        <div className={`font-medium mt-0.5 ${health === "ok" ? "text-emerald-300" : "text-yellow-300"}`}>
                          {health === "ok" ? "Saudável" : "Token próximo de expirar"}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2">
                    {!on ? (
                      <Button onClick={() => connectProvider(c.id)} disabled={busy} className="flex-1 min-w-[140px]">
                        {busy ? <><Loader2 className="h-4 w-4 mr-2 animate-spin"/>Conectando…</> : <><Plug className="h-4 w-4 mr-2"/>Conectar {c.name}</>}
                      </Button>
                    ) : (
                      <>
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => syncProvider(c.id)}>
                          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin"/> : <><Activity className="h-3.5 w-3.5 mr-1"/>Sincronizar</>}
                        </Button>
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => connectProvider(c.id)}>
                          <Zap className="h-3.5 w-3.5 mr-1"/>Reconectar
                        </Button>
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => disconnectProvider(c.id)}>
                          Desconectar
                        </Button>
                      </>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          <Card className="p-4 bg-card/40">
            <div className="flex items-start gap-3">
              <Sparkles className="h-4 w-4 text-violet-400 mt-0.5" />
              <div className="text-xs text-muted-foreground">
                <b className="text-foreground">Conexão segura.</b> Você é redirecionado ao login oficial do provedor para autorizar o acesso. Nenhuma credencial técnica precisa ser inserida — a Nexora cuida de tokens, renovação automática e sincronização periódica em segundo plano.
              </div>
            </div>
          </Card>
        </TabsContent>
        </TabsContent>

        <TabsContent value="audit" className="space-y-4">
          <Card className="p-5 space-y-4">
            <div>
              <label className="text-sm font-medium">Produto / Oferta</label>
              <Textarea value={product} onChange={(e)=>setProduct(e.target.value)} className="mt-1 min-h-[90px]"
                placeholder="Ex: Curso de inglês em 6 meses, R$ 497, garantia 30d, público iniciante 25-45a…"/>
            </div>
            <div className="grid md:grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium">Objetivo</label>
                <Input value={objective} onChange={(e)=>setObjective(e.target.value)} className="mt-1" placeholder="vendas, leads, instalações…"/>
              </div>
              <div>
                <label className="text-sm font-medium">Landing Page (URL)</label>
                <Input value={landingUrl} onChange={(e)=>setLandingUrl(e.target.value)} className="mt-1" placeholder="https://…"/>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Notas sobre criativos (opcional)</label>
              <Textarea value={creativeNotes} onChange={(e)=>setCreativeNotes(e.target.value)} className="mt-1 min-h-[60px]"
                placeholder="Ex: 3 vídeos UGC + 2 imagens estáticas, hook focado em transformação…"/>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">Métricas das campanhas</label>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={()=>addMetric("meta")}>+ Meta</Button>
                  <Button size="sm" variant="outline" onClick={()=>addMetric("google")}>+ Google</Button>
                </div>
              </div>
              {metrics.map((m, i) => (
                <Card key={i} className="p-3 bg-card/40">
                  <div className="flex items-center justify-between mb-2">
                    <Badge variant="outline" className="capitalize">{m.platform === "meta" ? "Meta Ads" : "Google Ads"}</Badge>
                    <Button size="sm" variant="ghost" onClick={()=>removeMetric(i)}>Remover</Button>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {([
                      ["spend","Gasto R$"],["impressions","Impressões"],["clicks","Cliques"],
                      ["ctr","CTR %"],["cpc","CPC"],["cpm","CPM"],
                      ["conversions","Conversões"],["cpa","CPA"],["roas","ROAS"],
                      ["frequency","Freq."],["qualityScore","Q. Score"],
                    ] as const).map(([k,label])=>(
                      <div key={k}>
                        <div className="text-[10px] text-muted-foreground">{label}</div>
                        <Input type="number" value={(m as unknown as Record<string, number|undefined>)[k] ?? ""}
                          onChange={(e)=>updateMetric(i,{[k]: e.target.value === "" ? undefined : Number(e.target.value)} as Partial<Metric>)}
                          className="h-8 text-sm"/>
                      </div>
                    ))}
                  </div>
                </Card>
              ))}
            </div>

            <Button onClick={submit} disabled={loading} className="w-full">
              {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin"/>Auditando campanhas…</> : <><Sparkles className="h-4 w-4 mr-2"/>Auditar com IA</>}
            </Button>
          </Card>

          {result && (
            <div className="space-y-4">
              <Card className="p-5">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div>
                    <div className="text-xs text-muted-foreground uppercase tracking-wide">Score Geral</div>
                    <div className="text-5xl font-bold bg-gradient-to-r from-violet-400 to-pink-400 bg-clip-text text-transparent">
                      {result.scoreOverall}<span className="text-xl text-muted-foreground">/100</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 md:grid-cols-6 gap-2 text-center">
                    {Object.entries(result.scores).map(([k,v]) => (
                      <div key={k} className="rounded-md border p-2 min-w-[70px]">
                        <div className="text-[10px] uppercase text-muted-foreground">{k}</div>
                        <div className="text-lg font-semibold">{v}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <p className="mt-4 text-sm text-muted-foreground">{result.summary}</p>
              </Card>

              <Card className="p-5">
                <h3 className="font-medium mb-3 flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-orange-400"/>Diagnósticos</h3>
                <div className="space-y-3">
                  {result.diagnostics.map((d,i)=>(
                    <div key={i} className="rounded-lg border p-3 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] px-2 py-0.5 rounded border ${sevColor(d.severity)} uppercase`}>{d.severity}</span>
                        <div className="font-medium text-sm">{d.title}</div>
                      </div>
                      <div className="text-xs text-muted-foreground"><b className="text-foreground">O que está errado:</b> {d.whatsWrong}</div>
                      <div className="text-xs text-muted-foreground"><b className="text-foreground">Por quê:</b> {d.why}</div>
                      <div className="text-xs text-muted-foreground"><b className="text-foreground">Impacto:</b> {d.impact}</div>
                      <div className="text-xs text-emerald-300"><b>Correção:</b> {d.fix}</div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-5">
                <h3 className="font-medium mb-3 flex items-center gap-2"><Sparkles className="h-4 w-4 text-violet-400"/>Recomendações da IA</h3>
                <div className="grid md:grid-cols-2 gap-4">
                  {([
                    ["headlines","Headlines"],["copies","Copies"],["ctas","CTAs"],
                    ["audiences","Públicos"],["angles","Ângulos"],
                    ["videoHooks","Hooks de vídeo"],["budgetTips","Orçamento"],
                  ] as const).map(([k,label])=>(
                    <div key={k}>
                      <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">{label}</div>
                      <ul className="list-disc list-inside text-sm space-y-1">
                        {result.recommendations[k].map((x,i)=><li key={i}>{x}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}
        </TabsContent>

        <TabsContent value="chat">
          <Card className="p-5 space-y-3">
            <p className="text-sm text-muted-foreground">
              Pergunte sobre CTR, CPA, ROAS, escala, validação de oferta, criativos. A IA usa o contexto da última auditoria.
            </p>
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {chat.length === 0 && <div className="text-xs text-muted-foreground">Sem mensagens ainda.</div>}
              {chat.map((m,i)=>(
                <div key={i} className={`rounded-lg p-3 text-sm ${m.role==="user"?"bg-violet-500/10 border border-violet-500/20":"bg-card border"}`}>
                  <div className="text-[10px] uppercase text-muted-foreground mb-1">{m.role==="user"?"Você":"IA"}</div>
                  <div className="whitespace-pre-wrap">{m.text}</div>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Input value={chatInput} onChange={(e)=>setChatInput(e.target.value)}
                onKeyDown={(e)=>{ if(e.key==="Enter" && !chatBusy) ask(); }}
                placeholder="Como reduzir CPA em 30%?" disabled={chatBusy}/>
              <Button onClick={ask} disabled={chatBusy || !chatInput.trim()}>
                {chatBusy ? <Loader2 className="h-4 w-4 animate-spin"/> : "Enviar"}
              </Button>
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </main>
  );
}

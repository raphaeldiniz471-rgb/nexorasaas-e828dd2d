import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Loader2, Sparkles, Bot, Plug,
  Facebook, Chrome, Activity, Zap,
} from "lucide-react";
import { toast } from "sonner";
import { adsConsult } from "@/lib/ads-intelligence.functions";
import { startAdsOAuth, listAdsConnections, disconnectAdsAccount, syncAdsAccount } from "@/lib/ads-connections.functions";

export const Route = createFileRoute("/_authenticated/ads-intelligence")({
  component: AdsIntelligencePage,
  head: () => ({ meta: [{ title: "Ads Intelligence · Nexora" }] }),
});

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
  const runConsult = useServerFn(adsConsult);

  const [chatInput, setChatInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chat, setChat] = useState<{ role: "user" | "ai"; text: string }[]>([]);

  const fnStart = useServerFn(startAdsOAuth);
  const fnList = useServerFn(listAdsConnections);
  const fnDisconnect = useServerFn(disconnectAdsAccount);
  const fnSync = useServerFn(syncAdsAccount);

  type Conn = { provider: string; account_name: string | null; status: string; expires_at: string | null; metadata?: unknown };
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

  const ask = async () => {
    if (!chatInput.trim()) return;
    const q = chatInput.trim();
    setChat((c) => [...c, { role: "user", text: q }]);
    setChatInput(""); setChatBusy(true);
    try {
      const r = await runConsult({ data: { question: q } });
      setChat((c) => [...c, { role: "ai", text: r.answer }]);
    } catch (e) {
      toast.error((e as Error).message || "Falha");
    } finally { setChatBusy(false); }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <header>
        <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-violet-300">
          <Sparkles className="h-3 w-3" /> Nexora Ads Intelligence
        </div>
        <h1 className="mt-2 text-3xl font-semibold">Conexões & Consultor de Tráfego com IA</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Conecte suas contas e converse com o consultor IA para receber recomendações acionáveis.
        </p>
      </header>

      <Tabs defaultValue="connections" className="space-y-4">
        <TabsList className="flex flex-wrap">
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

        <TabsContent value="chat">
          <Card className="p-5 space-y-3">
            <p className="text-sm text-muted-foreground">
              Pergunte sobre CTR, CPA, ROAS, escala, validação de oferta, criativos e estratégia de tráfego.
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

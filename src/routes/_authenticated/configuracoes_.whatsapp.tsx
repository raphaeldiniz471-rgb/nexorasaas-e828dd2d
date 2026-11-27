import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { waGetConfig, waSaveConfig, waTestConnection, waEvolutionQr } from "@/lib/whatsapp.functions";

export const Route = createFileRoute("/_authenticated/configuracoes_/whatsapp")({
  head: () => ({ meta: [
    { title: "Conexão WhatsApp — Nexora" },
    { name: "description", content: "Configurações de conexão e envio do WhatsApp." },
    { property: "og:title", content: "Conexão WhatsApp — Nexora" },
    { property: "og:description", content: "Configurações de conexão e envio do WhatsApp." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: WaConfigPage,
});

const PROVIDERS: Record<string, string> = {
  manual: "Manual (wa.me)",
  wapi: "W-API",
  zapi: "Z-API",
  evolution: "Evolution API",
  meta_cloud: "Meta Cloud API",
};

function WaConfigPage() {
  const qc = useQueryClient();
  const getCfg = useServerFn(waGetConfig);
  const saveCfg = useServerFn(waSaveConfig);
  const testCon = useServerFn(waTestConnection);
  const { data } = useQuery({ queryKey: ["wa-config"], queryFn: () => getCfg() });
  const [f, setF] = useState<any>({
    provider_type: "manual", base_url: "", instance_id: "", token: "",
    client_token: "", secret_key: "", webhook_url: "", webhook_token: "",
    sender_number: "", timeout_ms: 15000, is_active: false, company_name: "",
  });
  useEffect(() => { if (data) setF({ ...f, ...data }); /* eslint-disable-next-line */ }, [data]);

  const m = useMutation({
    mutationFn: () => saveCfg({ data: {
      provider_type: f.provider_type,
      base_url: f.base_url || null,
      instance_id: f.instance_id || null,
      token: f.token || null,
      client_token: f.client_token || null,
      secret_key: f.secret_key || null,
      webhook_url: f.webhook_url || null,
      webhook_token: f.webhook_token || null,
      sender_number: f.sender_number || null,
      timeout_ms: Number(f.timeout_ms) || 15000,
      is_active: !!f.is_active,
      company_name: f.company_name || null,
    } }),
    onSuccess: () => { toast.success("Configurações salvas"); qc.invalidateQueries({ queryKey: ["wa-config"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const t = useMutation({
    mutationFn: () => testCon(),
    onSuccess: (r) => { if (r.ok) toast.success(`Conexão OK (${r.provider})`); else toast.error(r.error ?? "Falhou"); qc.invalidateQueries({ queryKey: ["wa-config"] }); },
  });

  const qrFn = useServerFn(waEvolutionQr);
  const [qr, setQr] = useState<string | null>(null);
  const qm = useMutation({
    mutationFn: () => qrFn(),
    onSuccess: (r: any) => {
      if (r.connected) { setQr(null); toast.success("WhatsApp já está conectado"); }
      else if (r.ok && r.qr) setQr(r.qr.startsWith("data:") ? r.qr : `data:image/png;base64,${r.qr}`);
      else toast.error(r.error ?? "Falhou");
    },
  });

  const showApiFields = f.provider_type !== "manual";

  return (
    <div className="nx-suite mx-auto space-y-6 max-w-3xl">
      <div className="nx-suite-heading flex items-center gap-2">
        <Button asChild variant="ghost" size="sm"><Link to="/whatsapp"><ArrowLeft className="h-4 w-4" /></Link></Button>
        <h1 className="text-2xl font-bold">Configurações · WhatsApp</h1>
      </div>

      <Card className="p-5 space-y-4">
        <div>
          <Label>Tipo da API</Label>
          <Select value={f.provider_type} onValueChange={(v) => setF({ ...f, provider_type: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(PROVIDERS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground mt-1">
            No modo <b>Manual</b>, o botão "Enviar" abre o WhatsApp Web com a mensagem pronta. Providers de API ficam disponíveis quando forem plugados.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div><Label>Empresa (usada em {"{{empresa}}"})</Label><Input value={f.company_name ?? ""} onChange={(e) => setF({ ...f, company_name: e.target.value })} /></div>
          <div><Label>Número remetente</Label><Input value={f.sender_number ?? ""} onChange={(e) => setF({ ...f, sender_number: e.target.value })} placeholder="5521999999999" /></div>
        </div>

        {showApiFields && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-border/40">
            <div><Label>URL Base</Label><Input value={f.base_url ?? ""} onChange={(e) => setF({ ...f, base_url: e.target.value })} /></div>
            <div><Label>Instance ID</Label><Input value={f.instance_id ?? ""} onChange={(e) => setF({ ...f, instance_id: e.target.value })} /></div>
            <div><Label>Token</Label><Input type="password" value={f.token ?? ""} onChange={(e) => setF({ ...f, token: e.target.value })} /></div>
            <div><Label>Client Token</Label><Input type="password" value={f.client_token ?? ""} onChange={(e) => setF({ ...f, client_token: e.target.value })} /></div>
            <div><Label>Secret Key</Label><Input type="password" value={f.secret_key ?? ""} onChange={(e) => setF({ ...f, secret_key: e.target.value })} /></div>
            <div><Label>Timeout (ms)</Label><Input type="number" value={f.timeout_ms ?? 15000} onChange={(e) => setF({ ...f, timeout_ms: e.target.value })} /></div>
            <div className="sm:col-span-2"><Label>Webhook URL</Label><Input value={f.webhook_url ?? ""} onChange={(e) => setF({ ...f, webhook_url: e.target.value })} /></div>
            <div className="sm:col-span-2"><Label>Webhook Token</Label><Input type="password" value={f.webhook_token ?? ""} onChange={(e) => setF({ ...f, webhook_token: e.target.value })} /></div>
          </div>
        )}

        <div className="nx-suite-heading flex items-center gap-2">
          <Switch checked={!!f.is_active} onCheckedChange={(v) => setF({ ...f, is_active: v })} />
          <Label>Ativo</Label>
        </div>

        {data?.last_sync_at && (
          <div className="text-xs text-muted-foreground flex items-center gap-2">
            {data.last_error
              ? <><XCircle className="h-3 w-3 text-destructive" /> Último erro: {data.last_error}</>
              : <><CheckCircle2 className="h-3 w-3 text-success" /> Última sincronização: {new Date(data.last_sync_at).toLocaleString("pt-BR")}</>}
          </div>
        )}

        <div className="nx-suite-actions flex gap-2 pt-3 border-t border-border/40">
          <Button onClick={() => m.mutate()} disabled={m.isPending}>Salvar</Button>
          <Button variant="outline" onClick={() => t.mutate()} disabled={t.isPending}>Testar conexão</Button>
          {f.provider_type === "evolution" && <Button variant="secondary" onClick={() => qm.mutate()} disabled={qm.isPending}>Gerar QR Code</Button>}
        </div>
        {qr && (
          <div className="flex flex-col items-center gap-2 pt-3">
            <img src={qr} alt="QR Code do WhatsApp" className="h-64 w-64 max-w-full rounded-lg bg-primary-foreground p-2" />
            <p className="text-xs text-muted-foreground text-center">No celular: WhatsApp → Aparelhos conectados → Conectar aparelho, e escaneie. Depois clique em "Testar conexão".</p>
          </div>
        )}
      </Card>
    </div>
  );
}

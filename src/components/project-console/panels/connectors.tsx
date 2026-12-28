import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveWebhook, testWebhook } from "@/lib/app-webhooks.functions";
import { Block, Panel } from "../shared";

const EV: Record<string, string> = { "order.created": "Pedido novo", "order.status_updated": "Pedido atualizado", "order.paid": "Pedido pago", "booking.created": "Horário marcado", "booking.status_updated": "Horário atualizado", "webhook.test": "Teste" };

export default function ConnectorsPanel({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const save = useServerFn(saveWebhook), test = useServerFn(testWebhook);
  const qk = ["hooks", projectId];
  const { data } = useQuery({
    queryKey: qk, refetchInterval: 15000,
    queryFn: async () => {
      const [h, d] = await Promise.all([
        supabase.from("nx_app_webhooks").select("url,secret,enabled").eq("project_id", projectId).maybeSingle(),
        supabase.from("nx_app_webhook_deliveries").select("id,event,status_code,ok,ms,error,created_at").eq("project_id", projectId).order("created_at", { ascending: false }).limit(30),
      ]);
      return { hook: h.data, list: d.data ?? [] };
    },
  });
  const [url, setUrl] = useState(""); const [busy, setBusy] = useState(false); const [show, setShow] = useState(false);
  useEffect(() => { if (data?.hook) setUrl(data.hook.url); }, [data?.hook?.url]);
  const run = async (u: string, enabled = true) => {
    setBusy(true);
    const r = await save({ data: { projectId, url: u, enabled } }).catch(() => ({ ok: false, error: "Não foi possível salvar." }));
    setBusy(false);
    if (!r.ok) return toast.error((r as { error?: string }).error);
    toast.success(u ? "Endereço salvo." : "Webhook removido."); if (!u) setUrl("");
    qc.invalidateQueries({ queryKey: qk });
  };
  const ping = async () => {
    setBusy(true); const r = await test({ data: { projectId } }).catch(() => ({ ok: false, error: "erro" })); setBusy(false);
    if (r.ok) toast.success("Evento de teste recebido."); else toast.error(`Não recebeu: ${(r as { error?: string }).error ?? "erro"}`);
    qc.invalidateQueries({ queryKey: qk });
  };
  if (!data) return <Panel title="Conectores"><p className="text-sm text-muted-foreground">Carregando…</p></Panel>;
  return (
    <Panel title="Conectores e webhooks" description="Envie pedidos e horários do seu app para n8n, Make, Zapier, planilha ou CRM">
      <Block title="Endereço que recebe os eventos">
        <p className="text-sm text-muted-foreground">Toda vez que entrar um pedido, um horário for marcado ou você mudar um status, a Nexora avisa esse endereço.</p>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." />
          <Button disabled={busy || !url} onClick={() => run(url, data.hook?.enabled ?? true)}>Salvar</Button>
        </div>
        {data.hook && (
          <div className="mt-3 space-y-2 text-sm">
            <p>Chave de assinatura: <code className="break-all">{show ? data.hook.secret : "••••••••" + data.hook.secret.slice(-4)}</code> <button className="underline" onClick={() => setShow(!show)}>{show ? "Ocultar" : "Mostrar"}</button></p>
            <p className="text-xs text-muted-foreground">Cada envio traz o cabeçalho X-Nexora-Signature (t=…,v1=…) para você confirmar que veio da Nexora.</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={busy} onClick={ping}>Enviar evento de teste</Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => run(data.hook!.url, !data.hook!.enabled)}>{data.hook.enabled ? "Pausar envios" : "Retomar envios"}</Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => run("")}>Remover</Button>
            </div>
          </div>
        )}
      </Block>
      <Block title="Últimos envios">
        {data.list.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum envio ainda.</p> : data.list.map((d) => (
          <div key={d.id} className="flex flex-wrap justify-between gap-2 border-b border-border py-2 text-sm last:border-0">
            <span>{EV[d.event] ?? d.event} · {d.ok ? "Recebido" : `Falhou${d.error ? ` (${d.error})` : ""}`}{d.ms != null ? ` · ${d.ms} ms` : ""}</span>
            <time className="text-muted-foreground">{new Date(d.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</time>
          </div>
        ))}
      </Block>
    </Panel>
  );
}

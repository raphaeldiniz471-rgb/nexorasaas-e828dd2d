import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getAiControl, saveAiKey } from "@/lib/app-ai-control.functions";
import { Block, Panel } from "../shared";

const ST: Record<string, string> = { processando: "Criando", concluido: "Pronta", falhou: "Falhou" };

export default function AiControlPanel({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const getCtl = useServerFn(getAiControl), save = useServerFn(saveAiKey);
  const [key, setKey] = useState(""); const [busy, setBusy] = useState(false);
  const qk = ["ai-ctl", projectId];
  const { data } = useQuery({
    queryKey: qk, refetchInterval: 15000,
    queryFn: async () => {
      const since = new Date(Date.now() - 864e5).toISOString();
      const [jobs, pause, ctl] = await Promise.all([
        supabase.from("nx_app_ai_jobs").select("id,prompt,status,cost,created_at").eq("project_id", projectId).order("created_at", { ascending: false }).limit(200),
        supabase.from("nx_app_ai_pause").select("reason").eq("project_id", projectId).maybeSingle(),
        getCtl({ data: { projectId } }),
      ]);
      const j = jobs.data ?? [];
      const day = j.filter((x) => x.created_at >= since && x.status !== "falhou");
      return { jobs: j, pause: pause.data, ctl, today: day.length, spent: day.reduce((s, x) => s + x.cost, 0) };
    },
  });
  const run = async (k: string) => {
    setBusy(true);
    const r = await save({ data: { projectId, key: k } }).catch(() => ({ ok: false, error: "Não foi possível salvar." }));
    setBusy(false);
    if (!r.ok) return toast.error((r as { error?: string }).error);
    toast.success(k ? "Chave salva. As imagens agora usam sua conta OpenAI." : "Chave removida."); setKey("");
    qc.invalidateQueries({ queryKey: qk });
  };
  const unpause = async () => {
    const { error } = await supabase.from("nx_app_ai_pause").delete().eq("project_id", projectId);
    if (error) toast.error("Não foi possível liberar."); else qc.invalidateQueries({ queryKey: qk });
  };
  if (!data) return <Panel title="IA do app"><p className="text-sm text-muted-foreground">Carregando…</p></Panel>;
  return (
    <Panel title="IA do app" description="Imagens geradas pelos clientes do seu app">
      <div className="grid grid-cols-3 gap-2">
        {[["Imagens hoje", String(data.today)], ["Créditos hoje", String(data.spent)], ["Quem paga", data.ctl.byok ? "Sua chave" : "Créditos"]].map(([l, v]) => (
          <Block key={l}><p className="text-xs text-muted-foreground">{l}</p><p className="text-lg font-semibold">{v}</p></Block>
        ))}
      </div>
      {data.pause && (
        <Block title="Geração pausada">
          <p className="text-sm text-muted-foreground">A geração parou porque faltou saldo ou acesso. Recarregue os créditos ou use sua chave e libere.</p>
          <Button size="sm" className="mt-2" onClick={unpause}>Liberar geração</Button>
        </Block>
      )}
      <Block title="Usar minha própria chave (OpenAI)">
        <p className="text-sm text-muted-foreground">Com sua chave, as imagens são cobradas na sua conta OpenAI e não gastam seus créditos. Limites por cliente continuam valendo.</p>
        {data.ctl.byok && <p className="mt-2 text-sm">Chave ativa: {data.ctl.hint}</p>}
        <div className="mt-2 flex gap-2">
          <Input type="password" placeholder="sk-..." value={key} onChange={(e) => setKey(e.target.value)} />
          <Button disabled={busy || key.length < 20} onClick={() => run(key)}>Salvar</Button>
          {data.ctl.byok && <Button variant="outline" disabled={busy} onClick={() => run("")}>Remover</Button>}
        </div>
      </Block>
      <Block title="Últimas gerações">
        {data.jobs.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma imagem gerada ainda.</p> : data.jobs.slice(0, 30).map((j) => (
          <div key={j.id} className="flex justify-between gap-2 border-b border-border py-2 text-sm last:border-0">
            <p className="truncate">{j.prompt}</p>
            <p className="shrink-0 text-muted-foreground">{ST[j.status] ?? j.status} · {new Date(j.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</p>
          </div>
        ))}
      </Block>
    </Panel>
  );
}

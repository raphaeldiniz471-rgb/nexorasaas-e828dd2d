import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useServerFn } from "@tanstack/react-start";
import { setAppStatus } from "@/lib/app-webhooks.functions";
import { statusMessage, waDigits } from "@/lib/app-webhooks";
import { Block, Panel } from "../shared";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const BK: Record<string, string> = { confirmado: "Confirmado", concluido: "Concluído", cancelado: "Cancelado", faltou: "Faltou" };
const OR: Record<string, string> = { pendente: "Pendente", aguardando_pagamento: "Aguardando pagamento", pago: "Pago", concluido: "Entregue", cancelado: "Cancelado" };
type Item = { i: string; v: number; q: number };

export default function OperationsPanel({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const key = ["ops", projectId];
  const { data, isLoading } = useQuery({
    queryKey: key,
    refetchInterval: 15000,
    queryFn: async () => {
      const [b, o, a, active, total] = await Promise.all([
        supabase.from("nx_app_bookings").select("id,service,pro,starts_at,minutes,customer_name,customer_phone,status")
          .eq("project_id", projectId).gte("starts_at", new Date(Date.now() - 7 * 864e5).toISOString()).order("starts_at").limit(300),
        supabase.from("nx_app_tab_orders").select("id,code,kind,items,total,method,status,customer_name,created_at")
          .eq("project_id", projectId).order("created_at", { ascending: false }).limit(200),
        supabase.from("nx_app_user_activity").select("id,end_user_id,kind,created_at").eq("project_id", projectId).order("created_at", { ascending: false }).limit(100),
        supabase.from("nx_app_user_activity").select("end_user_id").eq("project_id", projectId).gte("created_at", new Date(Date.now() - 7 * 864e5).toISOString()).limit(10000),
        supabase.from("nx_app_user_activity").select("id", { count: "exact", head: true }).eq("project_id", projectId),
      ]);
      const error = b.error || o.error || a.error || active.error || total.error;
      if (error) throw error;
      return { bookings: b.data ?? [], orders: o.data ?? [], activity: a.data ?? [], active: new Set((active.data ?? []).map((r) => r.end_user_id)).size, records: total.count ?? 0 };
    },
  });
  const setStatus = useServerFn(setAppStatus);
  const set = async (table: "nx_app_bookings" | "nx_app_tab_orders", id: string, status: "pago" | "concluido" | "cancelado" | "faltou") => {
    const r = await setStatus({ data: { projectId, kind: table === "nx_app_bookings" ? "booking" : "order", id, status } }).catch(() => ({ ok: false }));
    if (!r.ok) toast.error("Não foi possível atualizar."); else qc.invalidateQueries({ queryKey: key });
  };
  if (isLoading || !data) return <Panel title="Operações"><p className="text-sm text-muted-foreground">Carregando…</p></Panel>;
  const today = new Date().toDateString();
  const hoje = data.bookings.filter((b) => new Date(b.starts_at).toDateString() === today && b.status !== "cancelado").length;
  const pago = data.orders.filter((o) => ["pago", "concluido"].includes(o.status)).reduce((s, o) => s + Number(o.total), 0);
  const pend = data.orders.filter((o) => ["pendente", "aguardando_pagamento"].includes(o.status)).reduce((s, o) => s + Number(o.total), 0);
  return (
    <Panel title="Operações" description="Agenda e pedidos feitos pelos clientes do seu app">
      <div className="grid grid-cols-3 gap-2">
        {[["Horários hoje", String(hoje)], ["Recebido", brl(pago)], ["A receber", brl(pend)]].map(([l, v]) => (
          <Block key={l}><p className="text-xs text-muted-foreground">{l}</p><p className="text-lg font-semibold">{v}</p></Block>
        ))}
      </div>
      <Block title="Agenda">
        {data.bookings.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum horário marcado.</p> : data.bookings.map((b) => (
          <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2 text-sm last:border-0">
            <div>
              <p className="font-medium">{new Date(b.starts_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · {b.service}{b.pro ? ` com ${b.pro}` : ""}</p>
              <p className="text-muted-foreground">{b.customer_name} · {waDigits(b.customer_phone) ? <a className="underline" href={`https://wa.me/${waDigits(b.customer_phone)}?text=${encodeURIComponent(statusMessage("booking", b.customer_name, new Date(b.starts_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }), b.status))}`} target="_blank" rel="noreferrer">Avisar no WhatsApp</a> : b.customer_phone} · {BK[b.status] ?? b.status}</p>
            </div>
            <div className="flex gap-1">
              {(["concluido", "faltou", "cancelado"] as const).map((s) => (
                <Button key={s} size="sm" variant={b.status === s ? "default" : "outline"} onClick={() => set("nx_app_bookings", b.id, s)}>{BK[s]}</Button>
              ))}
            </div>
          </div>
        ))}
      </Block>
      <Block title="Pedidos">
        {data.orders.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum pedido ainda.</p> : data.orders.map((o) => (
          <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2 text-sm last:border-0">
            <div>
              <p className="font-medium">{o.code} · {brl(Number(o.total))} · {o.method === "pix" ? "Pix" : o.method === "whatsapp" ? "WhatsApp" : "Manual"}</p>
              <p className="text-muted-foreground">{((o.items as Item[]) ?? []).map((i) => `${i.q}× ${i.i}`).join(", ")}{o.customer_name ? ` · ${o.customer_name}` : ""} · {OR[o.status] ?? o.status}</p>
            </div>
            <div className="flex gap-1">
              {(["pago", "concluido", "cancelado"] as const).map((s) => (
                <Button key={s} size="sm" variant={o.status === s ? "default" : "outline"} onClick={() => set("nx_app_tab_orders", o.id, s)}>{OR[s]}</Button>
              ))}
            </div>
          </div>
        ))}
      </Block>
      <Block title="Atividade dos clientes">
        <div className="flex flex-wrap gap-6 pb-3 text-sm"><span><b>{data.active}</b> clientes ativos nos últimos 7 dias</span><span><b>{data.records}</b> registros sincronizados</span></div>
        {data.activity.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum registro sincronizado ainda.</p> : data.activity.map((a) => (
          <div key={a.id} className="flex flex-wrap justify-between gap-2 border-b border-border py-2 text-sm last:border-0">
            <span>Cliente {a.end_user_id.slice(0, 8)} · {({ treino: "Carga de treino salva", presenca: "Presença marcada", progresso: "Rotina atualizada", perfil: "Perfil atualizado", registro: "Registro salvo" } as Record<string, string>)[a.kind] ?? "Registro salvo"}</span>
            <time className="text-muted-foreground">{new Date(a.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</time>
          </div>
        ))}
      </Block>
    </Panel>
  );
}

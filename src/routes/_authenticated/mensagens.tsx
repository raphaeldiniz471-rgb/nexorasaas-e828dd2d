import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/page-shell";
import { Bell, TrendingUp, TrendingDown, FolderKanban, Calendar, Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/mensagens")({ component: Mensagens });

type Notif = { id: string; icon: any; color: string; title: string; desc: string; at: string };

function Mensagens() {
  const { data: txs = [] } = useQuery({ queryKey: ["transactions"], queryFn: async () => {
    const { data } = await supabase.from("transactions").select("*").order("created_at", { ascending: false }).limit(20);
    return data ?? [];
  }});
  const { data: projects = [] } = useQuery({ queryKey: ["projects"], queryFn: async () => {
    const { data } = await supabase.from("projects").select("*").order("created_at", { ascending: false }).limit(10);
    return data ?? [];
  }});
  const { data: appts = [] } = useQuery({ queryKey: ["appointments-all"], queryFn: async () => {
    const { data } = await supabase.from("appointments").select("*").order("created_at", { ascending: false }).limit(10);
    return data ?? [];
  }});

  const notifs: Notif[] = [];
  txs.forEach((t: any) => notifs.push({
    id: `tx-${t.id}`, icon: t.type === "income" ? TrendingUp : TrendingDown,
    color: t.type === "income" ? "text-emerald-400 bg-emerald-500/10" : "text-rose-400 bg-rose-500/10",
    title: t.type === "income" ? "Nova receita" : "Novo gasto",
    desc: `${t.description} · R$ ${Number(t.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
    at: t.created_at,
  }));
  projects.forEach((p: any) => notifs.push({
    id: `pr-${p.id}`, icon: FolderKanban, color: "text-violet-400 bg-violet-500/10",
    title: "Projeto criado", desc: p.title, at: p.created_at,
  }));
  appts.forEach((a: any) => notifs.push({
    id: `ap-${a.id}`, icon: Calendar, color: "text-sky-400 bg-sky-500/10",
    title: "Agendamento adicionado", desc: `${a.title} · ${new Date(a.starts_at).toLocaleString("pt-BR")}`, at: a.created_at,
  }));
  notifs.sort((a, b) => (b.at || "").localeCompare(a.at || ""));

  return (
    <PageShell title="Mensagens & Notificações" description="Tudo que acontece no seu negócio em um só lugar.">
      <div className="rounded-2xl border border-violet-500/20 bg-gradient-to-br from-violet-500/5 to-card/60 p-5 mb-4">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-violet-500/20 text-violet-300 grid place-items-center"><Sparkles className="h-4 w-4" /></div>
          <div>
            <div className="font-semibold text-sm">Central de atividades</div>
            <div className="text-xs text-muted-foreground">{notifs.length} eventos registrados</div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border/60 bg-card/60 divide-y divide-border/40">
        {notifs.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">
            <Bell className="h-8 w-8 mx-auto mb-3 opacity-40" />
            Nenhuma atividade ainda. Comece adicionando transações ou projetos.
          </div>
        ) : notifs.map(n => (
          <div key={n.id} className="flex items-start gap-3 p-4">
            <div className={`h-9 w-9 rounded-lg grid place-items-center shrink-0 ${n.color}`}><n.icon className="h-4 w-4" /></div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium">{n.title}</div>
              <div className="text-xs text-muted-foreground truncate">{n.desc}</div>
            </div>
            <div className="text-[11px] text-muted-foreground whitespace-nowrap">{n.at ? new Date(n.at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : ""}</div>
          </div>
        ))}
      </div>
    </PageShell>
  );
}

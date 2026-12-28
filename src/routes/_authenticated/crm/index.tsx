import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Users, UserCheck, FolderKanban, CheckCircle2, AlertCircle, Wallet } from "lucide-react";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/crm/")({
  head: () => ({ meta: [
    { title: "CRM — Nexora" },
    { name: "description", content: "Clientes, projetos e pagamentos do seu negócio." },
    { property: "og:title", content: "CRM — Nexora" },
    { property: "og:description", content: "Clientes, projetos e pagamentos do seu negócio." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: CrmDashboard,
});

function StatCard({ icon: Icon, label, value, tone = "primary" }: any) {
  const tones: Record<string, string> = {
    primary: "from-primary/20 to-primary/5 text-primary",
    success: "from-success/20 to-success/5 text-success",
    warning: "from-warning/20 to-warning/5 text-warning",
    danger: "from-destructive/20 to-destructive/5 text-destructive",
    info: "from-primary/20 to-primary/5 text-primary",
  };
  return (
    <div className="nx-suite-card border p-4 sm:p-5">
      <div className={`inline-flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br ${tones[tone]}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="nx-suite-stat mt-3 text-2xl font-semibold">{value}</div>
      <div className="text-xs text-muted-foreground mt-1">{label}</div>
    </div>
  );
}

function CrmDashboard() {
  const { data } = useQuery({
    queryKey: ["crm", "dashboard"],
    queryFn: async () => {
      const [clients, projects, payments] = await Promise.all([
        supabase.from("crm_clients").select("id,status"),
        supabase.from("crm_projects").select("id,status,amount"),
        supabase.from("crm_payments").select("amount_total,amount_paid,status"),
      ]);
      const cs = clients.data ?? [];
      const ps = projects.data ?? [];
      const pays = payments.data ?? [];
      return {
        totalClients: cs.length,
        activeClients: cs.filter((c) => c.status === "cliente_ativo" || c.status === "projeto_iniciado").length,
        ongoing: ps.filter((p) => p.status === "em_andamento" || p.status === "planejamento").length,
        done: ps.filter((p) => p.status === "concluido").length,
        pending: pays.filter((p) => p.status === "pendente" || p.status === "atrasado" || p.status === "parcial").length,
        revenue: pays.reduce((s, p) => s + Number(p.amount_total || 0), 0),
      };
    },
  });

  const d = data ?? { totalClients: 0, activeClients: 0, ongoing: 0, done: 0, pending: 0, revenue: 0 };
  const fmt = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  return (
    <PageShell
      title="CRM Nexora"
      description="Gerencie clientes, projetos, pagamentos e prazos em um só lugar."
      actions={<Button asChild><Link to="/crm/clientes">Ver clientes</Link></Button>}
    >
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <StatCard icon={Users} label="Total de clientes" value={d.totalClients} tone="primary" />
        <StatCard icon={UserCheck} label="Clientes ativos" value={d.activeClients} tone="success" />
        <StatCard icon={FolderKanban} label="Projetos em andamento" value={d.ongoing} tone="info" />
        <StatCard icon={CheckCircle2} label="Projetos concluídos" value={d.done} tone="success" />
        <StatCard icon={AlertCircle} label="Pagamentos pendentes" value={d.pending} tone="warning" />
        <StatCard icon={Wallet} label="Receita cadastrada" value={fmt(d.revenue)} tone="primary" />
      </div>

      {d.totalClients === 0 && (
        <div className="rounded-lg border border-border/60 bg-card/40 p-10 text-center mt-6">
          <h3 className="text-lg font-semibold">Nenhum cliente encontrado.</h3>
          <p className="text-muted-foreground mt-2 max-w-md mx-auto">
            Cadastre seu primeiro cliente para começar a organizar seus projetos e pagamentos.
          </p>
          <Button asChild className="mt-4"><Link to="/crm/clientes">Criar primeiro cliente</Link></Button>
        </div>
      )}
    </PageShell>
  );
}

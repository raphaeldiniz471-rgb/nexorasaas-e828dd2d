import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  ArrowLeft, Mail, Phone, MapPin, MessageCircle, Plus, Pencil, Trash2, Activity, Building2,
} from "lucide-react";
import { toast } from "sonner";
import {
  ClientFormDialog, CLIENT_STATUS, type CrmClient,
} from "@/components/crm/client-form-dialog";
import {
  ProjectFormDialog, PROJECT_STATUS, type CrmProject,
} from "@/components/crm/project-form-dialog";
import {
  PaymentFormDialog, PAYMENT_STATUS, type CrmPayment,
} from "@/components/crm/payment-form-dialog";

export const Route = createFileRoute("/_authenticated/crm/cliente/$id")({
  component: ClientProfile,
});

const STATUS_TONE: Record<string, string> = {
  lead: "bg-slate-500/15 text-slate-300",
  negociacao: "bg-amber-500/15 text-amber-400",
  projeto_iniciado: "bg-sky-500/15 text-sky-400",
  cliente_ativo: "bg-emerald-500/15 text-emerald-400",
  finalizado: "bg-violet-500/15 text-violet-400",
};

const PROJ_TONE: Record<string, string> = {
  planejamento: "bg-slate-500/15 text-slate-300",
  em_andamento: "bg-sky-500/15 text-sky-400",
  aguardando_cliente: "bg-amber-500/15 text-amber-400",
  concluido: "bg-emerald-500/15 text-emerald-400",
  cancelado: "bg-rose-500/15 text-rose-400",
};

const PAY_TONE: Record<string, string> = {
  pago: "bg-emerald-500/15 text-emerald-400",
  parcial: "bg-sky-500/15 text-sky-400",
  pendente: "bg-amber-500/15 text-amber-400",
  atrasado: "bg-rose-500/15 text-rose-400",
};

const fmtBRL = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmtDate = (d: string | null) => (d ? new Date(d).toLocaleDateString("pt-BR") : "—");
const fmtDateTime = (d: string) => new Date(d).toLocaleString("pt-BR");

function ClientProfile() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<CrmProject | null>(null);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<CrmPayment | null>(null);

  const { data: client } = useQuery({
    queryKey: ["crm", "client", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("crm_clients").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data as CrmClient | null;
    },
  });

  const { data: projects = [] } = useQuery({
    queryKey: ["crm", "projects", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("crm_projects").select("*").eq("client_id", id).order("created_at", { ascending: false });
      if (error) throw error;
      return data as CrmProject[];
    },
  });

  const { data: payments = [] } = useQuery({
    queryKey: ["crm", "payments", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("crm_payments").select("*").eq("client_id", id).order("created_at", { ascending: false });
      if (error) throw error;
      return data as CrmPayment[];
    },
  });

  const { data: activities = [] } = useQuery({
    queryKey: ["crm", "activities", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("crm_activities").select("*").eq("client_id", id).order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return data as any[];
    },
  });

  const delProject = useMutation({
    mutationFn: async (pid: string) => {
      const { error } = await supabase.from("crm_projects").delete().eq("id", pid);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["crm"] }); toast.success("Projeto excluído"); },
  });

  const delPayment = useMutation({
    mutationFn: async (pid: string) => {
      const { error } = await supabase.from("crm_payments").delete().eq("id", pid);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["crm"] }); toast.success("Pagamento excluído"); },
  });

  if (!client) {
    return (
      <PageShell title="Cliente não encontrado">
        <Button asChild variant="ghost"><Link to="/crm/clientes"><ArrowLeft className="h-4 w-4 mr-1" /> Voltar</Link></Button>
      </PageShell>
    );
  }

  const totalCombined = payments.reduce((s, p) => s + Number(p.amount_total || 0), 0);
  const totalPaid = payments.reduce((s, p) => s + Number(p.amount_paid || 0), 0);
  const totalPending = totalCombined - totalPaid;

  const initials = client.full_name.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase();

  return (
    <PageShell
      title={client.full_name}
      description={client.company ?? "Perfil do cliente"}
      actions={
        <div className="flex gap-2">
          <Button asChild variant="ghost"><Link to="/crm/clientes"><ArrowLeft className="h-4 w-4 mr-1" /> Voltar</Link></Button>
          <Button onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4 mr-1" /> Editar</Button>
        </div>
      }
    >
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-1 rounded-2xl border border-border/60 bg-card/60 p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-16 w-16 rounded-full bg-gradient-to-br from-primary/30 to-accent/20 grid place-items-center text-xl font-bold">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="font-semibold truncate">{client.full_name}</div>
              <Badge className={STATUS_TONE[client.status]}>{CLIENT_STATUS[client.status]}</Badge>
            </div>
          </div>
          <div className="space-y-2 text-sm">
            {client.company && <div className="flex items-center gap-2"><Building2 className="h-4 w-4 text-muted-foreground" />{client.company}</div>}
            {client.email && <div className="flex items-center gap-2"><Mail className="h-4 w-4 text-muted-foreground" />{client.email}</div>}
            {client.phone && <div className="flex items-center gap-2"><Phone className="h-4 w-4 text-muted-foreground" />{client.phone}</div>}
            {client.whatsapp && <div className="flex items-center gap-2"><MessageCircle className="h-4 w-4 text-muted-foreground" />{client.whatsapp}</div>}
            {client.city && <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-muted-foreground" />{client.city}</div>}
          </div>
          <div className="text-xs text-muted-foreground border-t border-border/40 pt-3">
            Cadastrado em {fmtDateTime(client.created_at)}
          </div>
          {client.notes && (
            <div className="text-sm bg-background/40 rounded-lg p-3 border border-border/40">
              {client.notes}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-border/60 bg-card/60 p-4">
              <div className="text-xs text-muted-foreground">Combinado</div>
              <div className="text-lg font-bold mt-1">{fmtBRL(totalCombined)}</div>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/60 p-4">
              <div className="text-xs text-muted-foreground">Recebido</div>
              <div className="text-lg font-bold text-emerald-400 mt-1">{fmtBRL(totalPaid)}</div>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/60 p-4">
              <div className="text-xs text-muted-foreground">Pendente</div>
              <div className="text-lg font-bold text-amber-400 mt-1">{fmtBRL(totalPending)}</div>
            </div>
          </div>

          <Tabs defaultValue="projects">
            <TabsList>
              <TabsTrigger value="projects">Projetos</TabsTrigger>
              <TabsTrigger value="payments">Financeiro</TabsTrigger>
              <TabsTrigger value="timeline">Histórico</TabsTrigger>
            </TabsList>

            <TabsContent value="projects" className="space-y-3">
              <div className="flex justify-end">
                <Button size="sm" onClick={() => { setEditingProject(null); setProjectOpen(true); }}>
                  <Plus className="h-4 w-4 mr-1" /> Novo projeto
                </Button>
              </div>
              {projects.length === 0 ? (
                <div className="rounded-xl border border-border/60 bg-card/40 p-8 text-center text-sm text-muted-foreground">
                  Nenhum projeto cadastrado.
                </div>
              ) : projects.map((p) => (
                <div key={p.id} className="rounded-xl border border-border/60 bg-card/60 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium">{p.name}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge className={PROJ_TONE[p.status]}>{PROJECT_STATUS[p.status]}</Badge>
                        {p.due_date && <span className="text-xs text-muted-foreground">Entrega: {fmtDate(p.due_date)}</span>}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-semibold">{fmtBRL(Number(p.amount))}</div>
                      <div className="flex gap-1 mt-1">
                        <Button size="icon" variant="ghost" onClick={() => { setEditingProject(p); setProjectOpen(true); }}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => { if (confirm("Excluir projeto?")) delProject.mutate(p.id); }}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                  <div className="mt-3">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-muted-foreground">Progresso</span>
                      <span>{p.progress}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-background/60 overflow-hidden">
                      <div className="h-full bg-primary transition-all" style={{ width: `${p.progress}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </TabsContent>

            <TabsContent value="payments" className="space-y-3">
              <div className="flex justify-end">
                <Button size="sm" onClick={() => { setEditingPayment(null); setPaymentOpen(true); }}>
                  <Plus className="h-4 w-4 mr-1" /> Novo pagamento
                </Button>
              </div>
              {payments.length === 0 ? (
                <div className="rounded-xl border border-border/60 bg-card/40 p-8 text-center text-sm text-muted-foreground">
                  Nenhum pagamento registrado.
                </div>
              ) : payments.map((p) => {
                const proj = projects.find((x) => x.id === p.project_id);
                return (
                  <div key={p.id} className="rounded-xl border border-border/60 bg-card/60 p-4 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge className={PAY_TONE[p.status]}>{PAYMENT_STATUS[p.status]}</Badge>
                        {proj && <span className="text-xs text-muted-foreground">{proj.name}</span>}
                      </div>
                      <div className="text-sm mt-1">
                        <span className="font-semibold">{fmtBRL(Number(p.amount_paid))}</span>
                        <span className="text-muted-foreground"> / {fmtBRL(Number(p.amount_total))}</span>
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        {p.payment_method ?? "Sem método"} · {fmtDate(p.payment_date)}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" onClick={() => { setEditingPayment(p); setPaymentOpen(true); }}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => { if (confirm("Excluir pagamento?")) delPayment.mutate(p.id); }}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </TabsContent>

            <TabsContent value="timeline">
              {activities.length === 0 ? (
                <div className="rounded-xl border border-border/60 bg-card/40 p-8 text-center text-sm text-muted-foreground">
                  Nenhuma atividade ainda.
                </div>
              ) : (
                <div className="rounded-xl border border-border/60 bg-card/40 p-4">
                  <ol className="relative border-l border-border/60 ml-3">
                    {activities.map((a) => (
                      <li key={a.id} className="ml-4 pb-4">
                        <div className="absolute -left-1.5 h-3 w-3 rounded-full bg-primary mt-1.5" />
                        <div className="text-sm font-medium">{a.title}</div>
                        {a.description && <div className="text-xs text-muted-foreground">{a.description}</div>}
                        <div className="text-[11px] text-muted-foreground/70 mt-0.5 flex items-center gap-1">
                          <Activity className="h-3 w-3" /> {fmtDateTime(a.created_at)}
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <ClientFormDialog open={editOpen} onOpenChange={setEditOpen} client={client} />
      <ProjectFormDialog open={projectOpen} onOpenChange={setProjectOpen} clientId={id} project={editingProject} />
      <PaymentFormDialog open={paymentOpen} onOpenChange={setPaymentOpen} clientId={id} projects={projects} payment={editingPayment} />
    </PageShell>
  );
}

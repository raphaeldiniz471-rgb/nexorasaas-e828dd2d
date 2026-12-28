import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import { Plus, Search, Pencil, Trash2, Eye } from "lucide-react";
import { toast } from "sonner";
import { ClientFormDialog, CLIENT_STATUS, type CrmClient } from "@/components/crm/client-form-dialog";

export const Route = createFileRoute("/_authenticated/crm/clientes")({
  head: () => ({ meta: [
    { title: "Clientes — CRM Nexora" },
    { name: "description", content: "Contatos, projetos ativos e histórico dos seus clientes." },
    { property: "og:title", content: "Clientes — CRM Nexora" },
    { property: "og:description", content: "Contatos, projetos ativos e histórico dos seus clientes." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ClientesPage,
});

const STATUS_TONE: Record<string, string> = {
  lead: "bg-muted/15 text-muted-foreground",
  negociacao: "bg-warning/15 text-warning",
  projeto_iniciado: "bg-primary/15 text-primary",
  cliente_ativo: "bg-success/15 text-success",
  finalizado: "bg-primary/15 text-primary",
};

function ClientesPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CrmClient | null>(null);

  const { data: clients = [] } = useQuery({
    queryKey: ["crm", "clients"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crm_clients")
        .select("*")
        .order("last_activity_at", { ascending: false });
      if (error) throw error;
      return data as CrmClient[];
    },
  });

  const { data: aggregates = {} } = useQuery({
    queryKey: ["crm", "client-aggregates"],
    queryFn: async () => {
      const [projects, payments] = await Promise.all([
        supabase.from("crm_projects").select("client_id,status,amount"),
        supabase.from("crm_payments").select("client_id,amount_total"),
      ]);
      const agg: Record<string, { active: number; total: number }> = {};
      for (const p of projects.data ?? []) {
        agg[p.client_id] ??= { active: 0, total: 0 };
        if (p.status === "em_andamento" || p.status === "planejamento") agg[p.client_id].active += 1;
        agg[p.client_id].total += Number(p.amount || 0);
      }
      for (const p of payments.data ?? []) {
        agg[p.client_id] ??= { active: 0, total: 0 };
        agg[p.client_id].total += Number(p.amount_total || 0);
      }
      return agg;
    },
  });

  const filtered = useMemo(() => {
    return clients.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          c.full_name.toLowerCase().includes(q) ||
          (c.company ?? "").toLowerCase().includes(q) ||
          (c.email ?? "").toLowerCase().includes(q) ||
          (c.whatsapp ?? "").includes(q) ||
          (c.phone ?? "").includes(q)
        );
      }
      return true;
    });
  }, [clients, search, statusFilter]);

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("crm_clients").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["crm"] });
      toast.success("Cliente excluído");
    },
  });

  const fmt = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const fmtDate = (d: string) => new Date(d).toLocaleDateString("pt-BR");

  return (
    <PageShell
      title="Clientes"
      description="Lista completa dos seus clientes."
      actions={
        <Button onClick={() => { setEditing(null); setOpen(true); }}>
          <Plus className="h-4 w-4 mr-1" /> Novo cliente
        </Button>
      }
    >
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome, empresa, e-mail, telefone..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os status</SelectItem>
            {Object.entries(CLIENT_STATUS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-border/60 bg-card/40 p-10 text-center">
          <h3 className="text-lg font-semibold">Nenhum cliente encontrado.</h3>
          <p className="text-muted-foreground mt-2 max-w-md mx-auto">
            Cadastre seu primeiro cliente para começar a organizar seus projetos e pagamentos.
          </p>
          <Button className="mt-4" onClick={() => { setEditing(null); setOpen(true); }}>
            Criar primeiro cliente
          </Button>
        </div>
      ) : (
        <div className="rounded-lg border border-border/60 bg-card/40 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Empresa</TableHead>
                <TableHead>WhatsApp</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Projetos ativos</TableHead>
                <TableHead>Valor total</TableHead>
                <TableHead>Última atividade</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((c) => {
                const agg = (aggregates as any)[c.id] ?? { active: 0, total: 0 };
                return (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.full_name}</TableCell>
                    <TableCell>{c.company ?? "—"}</TableCell>
                    <TableCell>{c.whatsapp ?? "—"}</TableCell>
                    <TableCell>
                      <Badge className={STATUS_TONE[c.status]}>{CLIENT_STATUS[c.status]}</Badge>
                    </TableCell>
                    <TableCell>{agg.active}</TableCell>
                    <TableCell>{fmt(agg.total)}</TableCell>
                    <TableCell className="text-muted-foreground text-xs">{fmtDate(c.last_activity_at)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button asChild size="icon" variant="ghost">
                          <Link to="/crm/$id" params={{ id: c.id }}><Eye className="h-4 w-4" /></Link>
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => { setEditing(c); setOpen(true); }}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => {
                          if (confirm(`Excluir ${c.full_name}?`)) del.mutate(c.id);
                        }}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <ClientFormDialog open={open} onOpenChange={setOpen} client={editing} />
    </PageShell>
  );
}

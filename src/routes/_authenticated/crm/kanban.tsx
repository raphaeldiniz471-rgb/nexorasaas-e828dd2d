import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/page-shell";
import { CLIENT_STATUS, type CrmClient } from "@/components/crm/client-form-dialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/crm/kanban")({
  head: () => ({ meta: [
    { title: "Kanban — CRM Nexora" },
    { name: "description", content: "Etapas de relacionamento e andamento dos seus clientes." },
    { property: "og:title", content: "Kanban — CRM Nexora" },
    { property: "og:description", content: "Etapas de relacionamento e andamento dos seus clientes." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: KanbanPage,
});

const COLUMN_TONE: Record<string, string> = {
  lead: "border-muted/30",
  negociacao: "border-warning/30",
  projeto_iniciado: "border-primary/30",
  cliente_ativo: "border-success/30",
  finalizado: "border-primary/30",
};

function KanbanPage() {
  const qc = useQueryClient();
  const [dragOver, setDragOver] = useState<string | null>(null);

  const { data: clients = [] } = useQuery({
    queryKey: ["crm", "clients"],
    queryFn: async () => {
      const { data, error } = await supabase.from("crm_clients").select("*").order("last_activity_at", { ascending: false });
      if (error) throw error;
      return data as CrmClient[];
    },
  });

  const move = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("crm_clients").update({ status: status as any }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["crm"] });
      toast.success("Status atualizado");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const onDrop = (e: React.DragEvent, status: string) => {
    e.preventDefault();
    setDragOver(null);
    const id = e.dataTransfer.getData("text/plain");
    const c = clients.find((x) => x.id === id);
    if (id && c && c.status !== status) move.mutate({ id, status });
  };

  return (
    <PageShell title="Kanban" description="Arraste os clientes entre as colunas para atualizar o status.">
      <div className="grid grid-flow-col auto-cols-[minmax(260px,1fr)] gap-3 overflow-x-auto pb-4">
        {Object.entries(CLIENT_STATUS).map(([key, label]) => {
          const col = clients.filter((c) => c.status === key);
          return (
            <div
              key={key}
              onDragOver={(e) => { e.preventDefault(); setDragOver(key); }}
              onDragLeave={() => setDragOver((p) => (p === key ? null : p))}
              onDrop={(e) => onDrop(e, key)}
              className={cn(
                "rounded-lg border bg-muted/30 p-3 min-h-[400px] transition",
                COLUMN_TONE[key],
                dragOver === key && "ring-2 ring-primary/50 bg-card/70",
              )}
            >
              <div className="flex items-center justify-between mb-3 px-1">
                <h3 className="text-sm font-semibold">{label}</h3>
                <span className="text-xs text-muted-foreground">{col.length}</span>
              </div>
              <div className="space-y-2">
                {col.map((c) => (
                  <Link
                    key={c.id}
                    to="/crm/$id"
                    params={{ id: c.id }}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData("text/plain", c.id)}
                    className="nx-suite-card block border p-4 hover:border-primary/40 transition cursor-grab active:cursor-grabbing"
                  >
                    <div className="font-medium text-sm truncate">{c.full_name}</div>
                    {c.company && <div className="text-xs text-muted-foreground truncate">{c.company}</div>}
                    {c.whatsapp && <div className="text-xs text-muted-foreground mt-1">{c.whatsapp}</div>}
                  </Link>
                ))}
                {col.length === 0 && (
                  <div className="text-xs text-muted-foreground/60 text-center py-6">Vazio</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </PageShell>
  );
}

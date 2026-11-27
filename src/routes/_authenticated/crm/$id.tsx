import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowLeft, Pencil } from "lucide-react";

export const Route = createFileRoute("/_authenticated/crm/$id")({
  head: () => ({ meta: [
    { title: "Detalhes do cliente — CRM Nexora" },
    { name: "description", content: "Contato, status e notas do cliente na Nexora." },
    { property: "og:title", content: "Detalhes do cliente — CRM Nexora" },
    { property: "og:description", content: "Contato, status e notas do cliente na Nexora." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: CrmDetailView,
});

function CrmDetailView() {
  const { id } = Route.useParams();
  
  const { data: client, isLoading, error } = useQuery({
    queryKey: ["crm", "client", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("crm_clients").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  if (isLoading) return <PageShell title="Carregando..."><div className="animate-pulse h-40 bg-card/60 rounded-2xl" /></PageShell>;
  if (error) return <PageShell title="Erro"><div className="text-destructive">Falha ao carregar cliente.</div></PageShell>;
  if (!client) return <PageShell title="Não encontrado"><div className="text-muted-foreground">Cliente não localizado.</div></PageShell>;

  return (
    <PageShell 
      title={client.full_name} 
      description={client.company ?? "Detalhes do registro"}
      actions={
        <div className="flex gap-2">
          <Button asChild variant="ghost"><Link to="/crm/clientes"><ArrowLeft className="h-4 w-4 mr-2" /> Voltar</Link></Button>
          <Button asChild><Link to="/crm/$id/editar" params={{ id: client.id }}><Pencil className="h-4 w-4 mr-2" /> Editar</Link></Button>
        </div>
      }
    >
      <Card>
        <CardContent className="p-6">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <div className="text-xs text-muted-foreground uppercase font-bold tracking-wider mb-1">Status</div>
                <Badge>{client.status}</Badge>
              </div>
              <div>
                <div className="text-xs text-muted-foreground uppercase font-bold tracking-wider mb-1">Email</div>
                <div>{client.email || "Não informado"}</div>
              </div>
            </div>
            <div className="space-y-4">
               <div>
                <div className="text-xs text-muted-foreground uppercase font-bold tracking-wider mb-1">Telefone</div>
                <div>{client.phone || "Não informado"}</div>
              </div>
              {client.notes && (
                <div>
                  <div className="text-xs text-muted-foreground uppercase font-bold tracking-wider mb-1">Notas</div>
                  <p className="text-sm">{client.notes}</p>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </PageShell>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/page-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/crm/auditoria")({
  head: () => ({ meta: [{ title: "Auditoria — CRM Nexora" }, { name: "description", content: "Histórico de alterações dos clientes." }, { property: "og:title", content: "Auditoria — CRM Nexora" }, { property: "og:description", content: "Histórico de alterações dos clientes." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: CrmAuditoriaView,
});

function CrmAuditoriaView() {
  const { data: logs, isLoading } = useQuery({
    queryKey: ["crm", "audit-logs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("*")
        .eq("entity", "crm_clients")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) return [];
      return data;
    },
  });

  return (
    <PageShell title="Auditoria CRM" description="Histórico de alterações e conformidade.">
      <Card>
        <CardHeader>
          <CardTitle>Logs de Atividade</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="animate-pulse space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-10 bg-muted rounded" />
              ))}
            </div>
          ) : !logs?.length ? (
            <div className="text-muted-foreground text-center py-8">Nenhum registro de auditoria encontrado.</div>
          ) : (
            <div className="space-y-4">
              {logs.map((log: any) => (
                <div key={log.id} className="flex justify-between items-center border-b pb-2">
                  <div>
                    <span className="font-medium">{log.action}</span>
                    <p className="text-xs text-muted-foreground">{new Date(log.created_at).toLocaleString()}</p>
                  </div>
                  <div className="text-sm font-mono">{log.user_id?.split("-")[0]}</div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </PageShell>
  );
}

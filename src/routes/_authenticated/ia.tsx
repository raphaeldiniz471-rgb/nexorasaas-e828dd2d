import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/page-shell";
import { FinanceInsights } from "@/components/finance-insights";
import type { Tx } from "@/lib/finance-ai";

export const Route = createFileRoute("/_authenticated/ia")({ component: IA });

function IA() {
  const { data: txs = [] } = useQuery({
    queryKey: ["transactions"],
    queryFn: async () => {
      const { data, error } = await supabase.from("transactions").select("*").order("occurred_at", { ascending: false });
      if (error) throw error;
      return data as Tx[];
    },
  });

  return (
    <PageShell title="IA Nexora" description="Análise inteligente do seu negócio, metas e reserva de emergência.">
      <FinanceInsights txs={txs} />
    </PageShell>
  );
}

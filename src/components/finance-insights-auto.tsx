import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { FinanceInsights } from "@/components/finance-insights";
import type { Tx } from "@/lib/finance-ai";

/** Diagnóstico de IA financeira exibido automaticamente dentro de Finanças. */
export function FinanceInsightsAuto() {
  const { data: txs = [] } = useQuery({
    queryKey: ["transactions"],
    queryFn: async () => {
      const { data, error } = await supabase.from("transactions").select("*").order("occurred_at", { ascending: false });
      if (error) throw error;
      return data as Tx[];
    },
  });
  return <FinanceInsights txs={txs} />;
}

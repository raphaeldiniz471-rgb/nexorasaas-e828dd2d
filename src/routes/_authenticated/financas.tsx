import { createFileRoute } from "@tanstack/react-router";
import { PageShell, ComingSoon } from "@/components/page-shell";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

export const Route = createFileRoute("/_authenticated/financas")({
  component: Financas,
});

function Financas() {
  return (
    <PageShell title="Finanças" description="Gestão financeira pessoal e empresarial com IA.">
      <Tabs defaultValue="dashboard">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="receitas">Receitas</TabsTrigger>
          <TabsTrigger value="gastos">Gastos</TabsTrigger>
          <TabsTrigger value="metas">Metas</TabsTrigger>
          <TabsTrigger value="reserva">Reserva</TabsTrigger>
          <TabsTrigger value="invest">Investimentos</TabsTrigger>
          <TabsTrigger value="conexoes">Conexões</TabsTrigger>
        </TabsList>
        <TabsContent value="dashboard" className="mt-4">
          <ComingSoon note="Dashboard financeiro com gráficos de receitas vs gastos, fluxo de caixa e distribuição de despesas — Fase 2." />
        </TabsContent>
        <TabsContent value="receitas" className="mt-4"><ComingSoon /></TabsContent>
        <TabsContent value="gastos" className="mt-4"><ComingSoon /></TabsContent>
        <TabsContent value="metas" className="mt-4"><ComingSoon /></TabsContent>
        <TabsContent value="reserva" className="mt-4"><ComingSoon note="Reserva de emergência: meta de 3 a 6 meses de gastos, com progresso visual." /></TabsContent>
        <TabsContent value="invest" className="mt-4"><ComingSoon /></TabsContent>
        <TabsContent value="conexoes" className="mt-4"><ComingSoon note="Integração bancária via Access Token / API Key — Fase 4." /></TabsContent>
      </Tabs>
    </PageShell>
  );
}

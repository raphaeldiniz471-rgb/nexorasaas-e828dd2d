import { createFileRoute } from "@tanstack/react-router";
import { PageShell, ComingSoon } from "@/components/page-shell";

export const Route = createFileRoute("/_authenticated/relatorios")({
  component: () => (
    <PageShell title="Relatórios" description="Crescimento financeiro, performance e estatísticas.">
      <ComingSoon />
    </PageShell>
  ),
});

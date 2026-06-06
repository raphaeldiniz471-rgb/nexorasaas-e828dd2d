import { createFileRoute } from "@tanstack/react-router";
import { PageShell, ComingSoon } from "@/components/page-shell";

export const Route = createFileRoute("/_authenticated/portfolio")({
  component: () => (
    <PageShell title="Portfólio" description="Projetos realizados e cases de sucesso.">
      <ComingSoon />
    </PageShell>
  ),
});

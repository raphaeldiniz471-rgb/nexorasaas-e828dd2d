import { createFileRoute } from "@tanstack/react-router";
import { PageShell, ComingSoon } from "@/components/page-shell";

export const Route = createFileRoute("/_authenticated/perfil")({
  component: () => (
    <PageShell title="Perfil" description="Dados pessoais e da empresa.">
      <ComingSoon />
    </PageShell>
  ),
});

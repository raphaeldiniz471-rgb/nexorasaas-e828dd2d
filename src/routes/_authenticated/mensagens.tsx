import { createFileRoute } from "@tanstack/react-router";
import { PageShell, ComingSoon } from "@/components/page-shell";

export const Route = createFileRoute("/_authenticated/mensagens")({
  component: () => (
    <PageShell title="Mensagens" description="Chat com suporte e comunicação interna.">
      <ComingSoon />
    </PageShell>
  ),
});

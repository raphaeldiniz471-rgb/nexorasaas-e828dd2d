import { createFileRoute } from "@tanstack/react-router";
import { PageShell, ComingSoon } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

export const Route = createFileRoute("/_authenticated/projetos")({
  component: () => (
    <PageShell
      title="Projetos"
      description="Gestão completa dos seus projetos, status e arquivos."
      actions={<Button><Plus className="h-4 w-4 mr-1" /> Novo projeto</Button>}
    >
      <ComingSoon note="CRUD de projetos com status, histórico, upload de arquivos e solicitação de serviços chega na Fase 3." />
    </PageShell>
  ),
});

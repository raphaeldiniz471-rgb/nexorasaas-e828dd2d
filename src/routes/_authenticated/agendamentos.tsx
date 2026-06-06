import { createFileRoute } from "@tanstack/react-router";
import { PageShell, ComingSoon } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { MessageCircle } from "lucide-react";

const WHATSAPP = "https://wa.me/5521997002538?text=" + encodeURIComponent("Olá, vim pela Nexora e quero agendar uma avaliação.");

export const Route = createFileRoute("/_authenticated/agendamentos")({
  component: () => (
    <PageShell
      title="Agendamentos"
      description="Avaliações, reuniões e consultorias."
      actions={
        <Button asChild className="bg-[#25D366] hover:bg-[#25D366]/90 text-white">
          <a href={WHATSAPP} target="_blank" rel="noopener noreferrer">
            <MessageCircle className="h-4 w-4 mr-1" /> Agendar Avaliação
          </a>
        </Button>
      }
    >
      <ComingSoon />
    </PageShell>
  ),
});

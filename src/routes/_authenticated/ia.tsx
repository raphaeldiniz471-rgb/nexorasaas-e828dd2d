import { createFileRoute } from "@tanstack/react-router";
import { PageShell, ComingSoon } from "@/components/page-shell";
import { Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/ia")({
  component: () => (
    <PageShell
      title="IA Nexora"
      description="Assistente inteligente para copy, marketing, análise de negócios e otimização."
    >
      <div className="card-premium rounded-xl p-6 flex items-start gap-3">
        <Sparkles className="h-5 w-5 text-primary mt-0.5" />
        <div>
          <h3 className="font-semibold">Em breve</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Chat com IA para gerar copy, estratégias, ideias de conteúdo e otimização de conversão.
          </p>
        </div>
      </div>
      <ComingSoon />
    </PageShell>
  ),
});

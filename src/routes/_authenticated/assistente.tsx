import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { PageShell } from "@/components/page-shell";
import { DailySummary } from "@/components/assistant/daily-summary";
import { AssistantChat } from "@/components/assistant/assistant-chat";
import { Switch } from "@/components/ui/switch";
import { Bot, Zap } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/assistente")({ component: AssistentePage });

const SUGGESTIONS = [
  "Quais tarefas tenho hoje?",
  "O que está atrasado?",
  "Quantas páginas criei este mês?",
  "Qual projeto exige mais atenção?",
  "O que devo priorizar agora?",
];

function AssistentePage() {
  const [copilot, setCopilot] = useState(false);

  useEffect(() => {
    setCopilot(localStorage.getItem("nexora_copilot_active") === "1");
  }, []);

  useEffect(() => {
    if (!copilot) return;
    const id = setInterval(() => {
      toast("Assistente Nexora", {
        description: "Revise suas prioridades do dia — você tem entregas próximas.",
        icon: <Bot className="h-4 w-4 text-violet-400" />,
      });
    }, 15 * 60 * 1000);
    return () => clearInterval(id);
  }, [copilot]);

  const toggle = (v: boolean) => {
    setCopilot(v);
    localStorage.setItem("nexora_copilot_active", v ? "1" : "0");
    toast(v ? "Modo Copiloto ativado" : "Modo Copiloto desativado");
  };

  return (
    <PageShell
      title="Assistente Nexora"
      description="Seu copiloto executivo. Análise diária, prioridades e chat inteligente sobre o seu negócio."
    >
      <div className="grid gap-4 lg:grid-cols-[1fr_440px] max-w-[1600px] mx-auto">
        <div className="space-y-4">
          <div className="rounded-2xl border border-violet-500/20 bg-gradient-to-br from-violet-500/5 to-card/60 p-4 flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-violet-500/20 text-violet-300 grid place-items-center">
              <Zap className="h-4 w-4" />
            </div>
            <div className="flex-1">
              <div className="font-semibold text-sm">Modo Copiloto Proativo</div>
              <div className="text-xs text-muted-foreground">A IA envia recomendações automaticamente enquanto você trabalha.</div>
            </div>
            <Switch checked={copilot} onCheckedChange={toggle} />
          </div>

          <DailySummary />
        </div>

        <div className="rounded-2xl border border-border/60 bg-card/60 overflow-hidden flex flex-col h-[640px] lg:sticky lg:top-20">
          <div className="px-4 py-3 border-b border-border/40 flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-violet-500 to-blue-500 grid place-items-center">
              <Bot className="h-3.5 w-3.5 text-white" />
            </div>
            <div className="font-semibold text-sm">Chat com a Nexora</div>
          </div>
          <div className="flex-1 min-h-0">
            <AssistantChat suggestions={SUGGESTIONS} />
          </div>
        </div>
      </div>
    </PageShell>
  );
}

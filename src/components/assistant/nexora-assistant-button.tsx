import { useState, lazy, Suspense } from "react";
import { Bot, X, Loader2 } from "lucide-react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Link } from "@tanstack/react-router";

const AssistantChat = lazy(() =>
  import("./assistant-chat").then((m) => ({ default: m.AssistantChat })),
);
const DailySummary = lazy(() =>
  import("./daily-summary").then((m) => ({ default: m.DailySummary })),
);

const SUGGESTIONS = [
  "Quais tarefas tenho hoje?",
  "O que está atrasado?",
  "Qual projeto exige mais atenção?",
  "O que devo priorizar agora?",
];

export function NexoraAssistantButton() {
  const [open, setOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);

  const handleOpenChange = (next: boolean) => {
    if (next && !open) setSessionKey((k) => k + 1);
    setOpen(next);
  };

  return (
    <>
      <button
        onClick={() => handleOpenChange(true)}
        aria-label="Abrir Assistente Nexora"
        className="fixed bottom-6 left-6 z-50 group inline-flex items-center gap-2 rounded-full pl-3 pr-4 py-3 bg-gradient-to-br from-violet-600 to-blue-600 text-white shadow-xl shadow-violet-900/40 hover:scale-105 transition-transform"
      >
        <span className="relative">
          <Bot className="h-5 w-5" />
          <span className="absolute inset-0 rounded-full bg-white/30 animate-ping opacity-60" />
        </span>
        <span className="text-sm font-semibold hidden sm:inline">Assistente Nexora</span>
      </button>

      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetContent
          side="left"
          className="p-0 w-full sm:w-[380px] lg:w-[420px] sm:max-w-[420px] flex flex-col gap-0 bg-gradient-to-b from-background via-background to-violet-950/20 border-r border-violet-500/20"
        >
          <header className="px-4 py-3 border-b border-border/40 flex items-center gap-2 shrink-0">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-violet-500 to-blue-500 grid place-items-center">
              <Bot className="h-4 w-4 text-white" />
            </div>
            <div className="flex-1">
              <div className="font-semibold text-sm leading-tight">Assistente Nexora</div>
              <div className="text-[10px] text-muted-foreground">Copiloto inteligente · ao vivo</div>
            </div>
            <Link
              to="/assistente"
              onClick={() => setOpen(false)}
              className="text-[11px] text-violet-300 hover:underline mr-2"
            >
              Expandir
            </Link>
            <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </header>

          <Suspense
            fallback={
              <div className="flex-1 grid place-items-center text-muted-foreground text-sm">
                <Loader2 className="h-4 w-4 animate-spin" />
              </div>
            }
          >
            <div className="px-4 py-3 border-b border-border/40 max-h-[42%] overflow-y-auto">
              {open && <DailySummary compact />}
            </div>
            <div className="flex-1 min-h-0">
              {open && <AssistantChat key={sessionKey} sessionId={sessionKey} suggestions={SUGGESTIONS} />}
            </div>
          </Suspense>
        </SheetContent>
      </Sheet>
    </>
  );
}

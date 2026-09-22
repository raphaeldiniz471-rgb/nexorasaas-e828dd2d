import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, ChevronDown, LockKeyhole } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { getAssistantLevelState, setAssistantLevel } from "@/lib/assistant-level.functions";
import { ASSISTANT_LEVEL_INFO, ASSISTANT_LEVELS, type AssistantLevel } from "@/lib/assistant/levels";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const DOT: Record<AssistantLevel, string> = {
  simple: "bg-emerald-400",
  medium: "bg-amber-400",
  plus: "bg-fuchsia-400",
};

export function AssistantLevelSelector({ compact = false }: { compact?: boolean }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const getLevel = useServerFn(getAssistantLevelState);
  const setLevel = useServerFn(setAssistantLevel);
  const levelQuery = useQuery({ queryKey: ["assistant-level"], queryFn: getLevel, staleTime: 30_000 });
  const change = useMutation({
    mutationFn: (level: AssistantLevel) => setLevel({ data: { level } }),
    onSuccess: (state) => {
      queryClient.setQueryData(["assistant-level"], state);
      toast.success(`Nível ${ASSISTANT_LEVEL_INFO[state.effective].label} ativado`);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Não foi possível alterar o nível."),
  });
  const state = levelQuery.data;
  const current = state?.effective ?? "simple";

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Selecionar nível do Assistente"
          className={cn("h-8 shrink-0 gap-1.5 border border-border/60 bg-card/40 px-2.5", compact && "px-2")}
        >
          <span className={cn("h-2 w-2 rounded-full", DOT[current])} />
          <span className="text-xs font-semibold">{ASSISTANT_LEVEL_INFO[current].label}</span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="w-[min(22rem,calc(100vw-1rem))] p-1.5">
        <div className="px-2 pb-1.5 pt-1 text-[11px] font-medium uppercase text-muted-foreground">Nível do Assistente</div>
        {ASSISTANT_LEVELS.map((level) => {
          const info = ASSISTANT_LEVEL_INFO[level];
          const allowed = state?.allowed.includes(level) ?? level === "simple";
          const selected = current === level;
          return (
            <button
              key={level}
              type="button"
              onClick={() => allowed ? change.mutate(level) : void navigate({ to: "/planos" })}
              className={cn(
                "flex min-h-16 w-full items-start gap-3 rounded-md px-3 py-2.5 text-left transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
                selected && "bg-accent/50",
              )}
            >
              <span className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", DOT[level])} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-sm font-semibold">
                  {info.label}
                  {!allowed && <LockKeyhole className="h-3.5 w-3.5 text-muted-foreground" />}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{info.description}</span>
              </span>
              {selected && <Check className="mt-1 h-4 w-4 shrink-0 text-primary" />}
              {!allowed && <span className="mt-0.5 shrink-0 text-[10px] font-medium text-primary">Upgrade</span>}
            </button>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}
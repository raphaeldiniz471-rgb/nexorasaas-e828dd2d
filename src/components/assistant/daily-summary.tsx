import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getAssistantInsights } from "@/lib/assistant.functions";
import { Loader2, AlertTriangle, Target, Lightbulb, Sparkles } from "lucide-react";

const TONE: Record<string, string> = {
  info: "border-blue-500/30 bg-blue-500/5 text-blue-200",
  success: "border-emerald-500/30 bg-emerald-500/5 text-emerald-200",
  warning: "border-amber-500/30 bg-amber-500/5 text-amber-200",
  danger: "border-rose-500/30 bg-rose-500/5 text-rose-200",
};

export function DailySummary({ compact = false }: { compact?: boolean }) {
  const fn = useServerFn(getAssistantInsights);
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["assistant-insights"],
    queryFn: () => fn(),
    staleTime: 5 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground p-6 justify-center">
        <Loader2 className="h-4 w-4 animate-spin" /> Analisando seu negócio…
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 text-sm">
        Não consegui gerar a análise agora.{" "}
        <button onClick={() => refetch()} className="underline">tentar novamente</button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-violet-500/30 bg-gradient-to-br from-violet-500/10 via-transparent to-blue-500/5 p-4">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-lg bg-violet-500/20 text-violet-300 grid place-items-center shrink-0">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="flex-1">
            <div className="font-semibold text-sm">{data.greeting}</div>
            <p className="text-sm text-muted-foreground mt-1">{data.summary}</p>
          </div>
          <button
            onClick={() => refetch()}
            className="text-[11px] text-muted-foreground hover:text-foreground"
            disabled={isFetching}
          >
            {isFetching ? "…" : "atualizar"}
          </button>
        </div>
      </div>

      {data.cards.length > 0 && (
        <div className={`grid gap-2 ${compact ? "grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
          {data.cards.map((c, i) => (
            <div key={i} className={`rounded-xl border p-3 ${TONE[c.tone] ?? TONE.info}`}>
              <div className="text-[11px] uppercase opacity-70">{c.title}</div>
              <div className="text-sm font-semibold mt-1">{c.value}</div>
            </div>
          ))}
        </div>
      )}

      {!compact && (
        <div className="grid gap-3 md:grid-cols-3">
          <Section icon={Target} title="Prioridades" items={data.priorities} accent="text-violet-300" />
          <Section icon={AlertTriangle} title="Alertas" items={data.alerts} accent="text-amber-300" />
          <Section icon={Lightbulb} title="Oportunidades" items={data.opportunities} accent="text-emerald-300" />
        </div>
      )}

      {data.suggestion && (
        <div className="rounded-xl border border-border/60 bg-card/60 p-3 text-sm">
          <span className="text-violet-300 font-medium">Sugestão da IA: </span>
          <span className="text-muted-foreground">{data.suggestion}</span>
        </div>
      )}
    </div>
  );
}

function Section({ icon: Icon, title, items, accent }: { icon: any; title: string; items: string[]; accent: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card/60 p-3">
      <div className={`flex items-center gap-2 text-xs font-semibold mb-2 ${accent}`}>
        <Icon className="h-3.5 w-3.5" /> {title}
      </div>
      {items.length === 0 ? (
        <div className="text-xs text-muted-foreground">Nada relevante.</div>
      ) : (
        <ul className="space-y-1.5">
          {items.map((it, i) => (
            <li key={i} className="text-xs text-foreground/90 leading-relaxed">• {it}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

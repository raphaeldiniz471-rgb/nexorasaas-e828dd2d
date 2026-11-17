import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { advanceSaasJob } from "@/lib/nexora-engine-v2/saas/jobs.functions";
import { Progress } from "@/components/ui/progress";

const LABEL: Record<string, string> = { plan: "Planejando", guard: "Verificando", schema: "Montando dados", migrate: "Conferindo segurança", screens: "Criando telas", done: "Pronto", failed: "Falhou" };

export function SaasJobProgress({ id, onDone }: { id: string; onDone?: (screens: string[]) => void }) {
  const advance = useServerFn(advanceSaasJob);
  const [s, setS] = useState<{ step: string; progress: number; issues: string[] }>({ step: "plan", progress: 0, issues: [] });
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      try {
        const r = await advance({ data: { id } });
        if (stop) return;
        setS(r);
        if (r.step === "done") onDone?.(r.screens);
        else if (r.step !== "failed") setTimeout(tick, 1500);
      } catch { if (!stop) setTimeout(tick, 3000); }
    };
    tick();
    return () => { stop = true; };
  }, [id]);
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-sm"><span>{LABEL[s.step] ?? s.step}</span><span>{s.progress}%</span></div>
      <Progress value={s.progress} />
      {s.step === "failed" && <ul className="text-sm text-destructive">{s.issues.map((i) => <li key={i}>{i}</li>)}</ul>}
    </div>
  );
}

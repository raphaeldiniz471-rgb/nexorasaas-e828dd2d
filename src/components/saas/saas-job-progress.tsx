import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { advanceSaasJob, saasJobHtml, polishSaasJob } from "@/lib/nexora-engine-v2/saas/jobs.functions";
import { captureSaasShot } from "./saas-visual-shot";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";

const STEPS: Array<{ keys: string[]; label: string }> = [
  { keys: ["plan", "guard"], label: "Estrutura do sistema" },
  { keys: ["schema", "migrate", "screens"], label: "Banco de dados e telas" },
  { keys: ["shell", "design"], label: "Identidade visual nativa" },
  { keys: ["deliver"], label: "Entrega final" },
];
const ORDER = ["plan", "guard", "schema", "migrate", "screens", "shell", "design", "deliver", "done"];

/**
 * Tela de construção do SaaS (falsa terminação): cobre a prévia enquanto o navegador avança a fila em
 * etapas curtas no servidor; some só quando o SaaS completo foi salvo (entrega única).
 */
export function SaasJobProgress({ id, onDone }: { id: string; onDone?: (screens: string[]) => void }) {
  const advance = useServerFn(advanceSaasJob);
  const getHtml = useServerFn(saasJobHtml);
  const polish = useServerFn(polishSaasJob);
  const [s, setS] = useState<{ step: string; progress: number; issues: string[]; label?: string }>({ step: "plan", progress: 3, issues: [] });
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    let stop = false, fails = 0;
    type V = Awaited<ReturnType<typeof advance>>;
    const finish = async (r: V) => {
        if (r.step === "done") {
          // Revisão visual: foto da tela → IA corrige; qualquer falha ou demora entrega como está.
          setS({ ...r, step: "deliver", progress: 96, label: "Conferindo a entrega" });
          await Promise.race([
            (async () => {
              const { html } = await getHtml({ data: { id } });
              const shot = html ? await captureSaasShot(html) : null;
              if (shot && !stop) await polish({ data: { id, shot } });
            })().catch(() => null),
            new Promise((ok) => setTimeout(ok, 22_000)),
          ]);
          if (!stop) done.current?.(r.screens);
        }
        else if (r.step === "failed") setTimeout(() => !stop && done.current?.([]), 2500); // entrega o que já existe
        else return false;
        return true;
    };
    // Plano B: etapas curtas por consulta (se a resposta contínua cair).
    const tick = async () => {
      try {
        const r = await advance({ data: { id } });
        if (stop) return;
        fails = 0;
        setS(r);
        if (!(await finish(r))) setTimeout(tick, 600);
      } catch {
        if (stop) return;
        if (++fails >= 5) done.current?.([]); else setTimeout(tick, 3000);
      }
    };
    // Principal: resposta contínua até o navegador; a conexão nunca fica muda.
    (async () => {
      let last: V | null = null;
      try {
        const { data: ses } = await supabase.auth.getSession();
        const res = await fetch("/api/saas-job-stream", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${ses.session?.access_token ?? ""}` }, body: JSON.stringify({ id }) });
        if (!res.ok || !res.body) throw new Error("stream");
        const rd = res.body.getReader(), dec = new TextDecoder();
        let buf = "";
        for (;;) {
          const { value, done: end } = await rd.read();
          if (end || stop) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf("\n\n")) >= 0) {
            const ev = buf.slice(0, i); buf = buf.slice(i + 2);
            const line = ev.split("\n").find((l) => l.startsWith("data: "));
            if (!line || ev.startsWith("event: error")) continue;
            try { last = JSON.parse(line.slice(6)) as V; setS(last); } catch { /* pedaço inválido */ }
          }
        }
      } catch { /* cai no plano B */ }
      if (stop) return;
      if (!last || !(await finish(last))) tick();
    })();
    return () => { stop = true; };
  }, [id, advance, getHtml, polish]);
  const at = ORDER.indexOf(s.step);
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-background/95 p-6 backdrop-blur" role="status" aria-live="polite">
      <div className="w-full max-w-sm space-y-5 text-left">
        <div className="mx-auto h-14 w-14 animate-pulse rounded-2xl border border-primary/40 bg-primary/10" />
        <div className="text-center">
          <div className="text-lg font-bold text-foreground">Construindo seu SaaS</div>
          <p className="mt-1 text-sm text-muted-foreground">{s.label ?? "Preparando"}…</p>
        </div>
        <Progress value={Math.max(3, s.progress)} />
        <ul className="space-y-2 text-sm">
          {STEPS.map((st) => {
            const last = Math.max(...st.keys.map((k) => ORDER.indexOf(k)));
            const first = Math.min(...st.keys.map((k) => ORDER.indexOf(k)));
            const state = at > last ? "ok" : at >= first ? "run" : "wait";
            return (
              <li key={st.label} className={`flex items-center gap-2 ${state === "wait" ? "text-muted-foreground" : "text-foreground"}`}>
                <span className={`grid h-5 w-5 place-items-center rounded-full border text-xs ${state === "ok" ? "border-primary bg-primary text-primary-foreground" : state === "run" ? "animate-spin border-primary border-t-transparent" : "border-border"}`}>{state === "ok" ? "✓" : ""}</span>
                {st.label}
              </li>
            );
          })}
        </ul>
        {s.step === "failed" && <p className="text-center text-sm text-destructive">A criação não foi concluída; confira os detalhes antes de usar o projeto.</p>}
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { advanceSaasJob, saasJobHtml, polishSaasJob, answerSaasQuestions, retrySaasPlanning, saasInspectionDoc, reportSaasInspection, retrySaasInspection } from "@/lib/nexora-engine-v2/saas/jobs.functions";
import { captureSaasShot } from "./saas-visual-shot";
import { inspectSaas } from "./saas-inspect";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { PlanningHold } from "@/lib/nexora-engine-v2/saas/business-contract";

const STEPS: Array<{ keys: string[]; label: string }> = [
  { keys: ["plan", "guard"], label: "Estrutura do sistema" },
  { keys: ["schema", "migrate", "screens"], label: "Banco de dados e telas" },
  { keys: ["shell", "design", "operate"], label: "Composição do painel e das telas" },
  { keys: ["repair", "inspect"], label: "Teste automático e correções" },
  { keys: ["deliver"], label: "Entrega final" },
];
const ORDER = ["plan", "guard", "schema", "migrate", "screens", "shell", "design", "operate", "repair", "inspect", "deliver", "done"];

/**
 * Tela de construção do SaaS (falsa terminação): cobre a prévia enquanto o navegador avança a fila em
 * etapas curtas no servidor; some só quando o SaaS completo foi salvo (entrega única).
 */
export function SaasJobProgress({ id, onDone, onDismiss }: { id: string; onDone?: (screens: string[]) => void; onDismiss?: () => void }) {
  const advance = useServerFn(advanceSaasJob);
  const getHtml = useServerFn(saasJobHtml);
  const polish = useServerFn(polishSaasJob);
  const answerQuestions = useServerFn(answerSaasQuestions);
  const retryPlanning = useServerFn(retrySaasPlanning);
  const inspectionDoc = useServerFn(saasInspectionDoc);
  const reportInspection = useServerFn(reportSaasInspection);
  const retryInspection = useServerFn(retrySaasInspection);
  const [s, setS] = useState<{ step: string; progress: number; issues: string[]; label?: string; hold?: PlanningHold | null; warnings?: string[]; screens?: string[] }>({ step: "plan", progress: 3, issues: [] });
  const [answer, setAnswer] = useState("");
  const [saving, setSaving] = useState(false);
  const [answerError, setAnswerError] = useState("");
  const [revision, setRevision] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    let stop = false, fails = 0;
    const controller = new AbortController();
    type V = Awaited<ReturnType<typeof advance>>;
    // Teste antes da entrega: só um relato completo pode liberar as telas; defeitos seguem à correção no servidor.
    const inspect = async () => {
      for (let round = 0; round < 4 && !stop; round++) {
        const doc = await inspectionDoc({ data: { id } });
        if (!doc.html || !doc.hash) return;
        const none = { unavailable: true, runs: [] };
        const report = await inspectSaas(doc.html).catch(() => none);
        // Relato incompleto pausa a entrega; nunca é tratado como prova de sucesso.
        const sent = await reportInspection({ data: { id, hash: doc.hash, report } }).catch(() => reportInspection({ data: { id, hash: doc.hash as string, report: none } }));
        if (!sent.ok) return;
      }
    };
    const finish = async (r: V) => {
        if (r.hold) return true;
        if (r.awaiting) { await inspect().catch(() => null); return false; }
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
          if (!stop) {
            if (r.warnings.length) setS(r);
            else done.current?.(r.screens);
          }
        }
        else if (r.step === "failed") return true;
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
        if (++fails >= 5) setS((v) => ({ ...v, step: "failed", issues: ["A conexão foi interrompida. A entrega não foi confirmada."] })); else setTimeout(tick, 3000);
      }
    };
    // Principal: resposta contínua até o navegador; a conexão nunca fica muda.
    (async () => {
      let last: V | null = null;
      try {
        const { data: ses } = await supabase.auth.getSession();
        const res = await fetch("/api/saas-job-stream", { method: "POST", signal: controller.signal, headers: { "Content-Type": "application/json", Authorization: `Bearer ${ses.session?.access_token ?? ""}` }, body: JSON.stringify({ id }) });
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
    return () => { stop = true; controller.abort(); };
  }, [id, advance, getHtml, polish, inspectionDoc, reportInspection, revision]);
  const at = ORDER.indexOf(s.step);
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-background/95 p-6 backdrop-blur" role="status" aria-live="polite">
      <div className="max-h-[85dvh] w-full max-w-sm space-y-5 overflow-y-auto text-left">
        <div className="mx-auto h-14 w-14 animate-pulse rounded-2xl border border-primary/40 bg-primary/10" />
        <div className="text-center">
          <div className="text-lg font-bold text-foreground">{s.hold ? "Construção pausada" : s.step === "done" ? "Seu SaaS está pronto com ressalvas" : "Construindo seu SaaS"}</div>
          <p className="mt-1 text-sm text-muted-foreground">{s.hold ? "A entrega ainda não foi autorizada." : s.step === "done" ? "Os recursos abaixo não foram ativados. O restante está disponível." : `${s.label ?? "Preparando"}…`}</p>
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
        {!!s.warnings?.length && <div role="alert" className="space-y-2 text-sm text-warning">
          <p className="font-semibold">Recursos não ativados</p>
          <ul className="list-inside list-disc space-y-2 break-words">{s.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
        </div>}
        {s.step === "done" && <Button onClick={() => done.current?.(s.screens ?? [])}>Abrir meu SaaS</Button>}
        {s.hold && <div className="space-y-3 text-sm">
          <ul className="list-inside list-disc space-y-2 break-words">{[...s.hold.questions, ...s.hold.reasons].map((q) => <li key={q}>{q}</li>)}</ul>
          {s.hold.kind === "needs_input" && <form className="space-y-3" onSubmit={async (event) => {
            event.preventDefault(); setSaving(true); setAnswerError("");
            try {
              await answerQuestions({ data: { id, answer } });
              setAnswer(""); setS({ step: "plan", progress: 3, issues: [] }); setRevision((n) => n + 1);
            } catch (e) { setAnswerError(e instanceof Error ? e.message : "Não foi possível salvar a resposta."); }
            finally { setSaving(false); }
          }}>
            <label htmlFor="saas-answer">Sua resposta</label>
            <Textarea id="saas-answer" value={answer} onChange={(e) => setAnswer(e.target.value)} maxLength={3000} required disabled={saving} />
            <Button type="submit" disabled={saving || !answer.trim()}>{saving ? "Salvando…" : "Responder e continuar"}</Button>
            {answerError && <p role="alert" className="text-destructive">{answerError}</p>}
          </form>}
        </div>}
        {s.hold?.kind === "invalid" && s.step === "plan" && <div className="space-y-2">
          <Button disabled={saving} onClick={async () => {
            setSaving(true); setAnswerError("");
            try { await retryPlanning({ data: { id } }); setS({ step: "plan", progress: 3, issues: [] }); setRevision((n) => n + 1); }
            catch (e) { setAnswerError(e instanceof Error ? e.message : "Não foi possível repetir a leitura."); }
            finally { setSaving(false); }
          }}>{saving ? "Repetindo…" : "Tentar a leitura novamente"}</Button>
          {answerError && <p role="alert" className="text-sm text-destructive">{answerError}</p>}
        </div>}
        {s.hold && s.step === "inspect" && <div className="space-y-2">
          <Button disabled={saving} onClick={async () => {
            setSaving(true); setAnswerError("");
            try { await retryInspection({ data: { id } }); setS(v => ({ ...v, hold: null })); setRevision(n => n + 1); }
            catch (e) { setAnswerError(e instanceof Error ? e.message : "Não foi possível repetir o teste."); }
            finally { setSaving(false); }
          }}>Tentar o teste novamente</Button>
          {answerError && <p role="alert" className="text-sm text-destructive">{answerError}</p>}
        </div>}
        {s.step === "failed" && <p className="text-center text-sm text-destructive">A criação não foi concluída; confira os detalhes antes de usar o projeto.</p>}
        {(s.hold || s.step === "failed") && onDismiss && <Button variant="outline" onClick={onDismiss}>Voltar ao projeto</Button>}
      </div>
    </div>
  );
}

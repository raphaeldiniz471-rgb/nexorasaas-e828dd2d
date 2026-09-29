import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, ExternalLink, Loader2, Scale, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { concursosAnswer, concursosFinish } from "@/lib/education/concursos.functions";
import { ORIGIN_LABEL, type Origin } from "@/lib/education/concursos";

export type PlayerQuestion = { id: string; topic: string; difficulty: number; stem: string; options: { key: string; text: string }[]; origin: Origin; banca: string | null; concurso: string | null; ano: number | null; cargo: string | null; sourceUrl: string | null; sourceNote: string | null; legal: { reference: string; version: string; checked_at: string; status: string; url: string } | null };

export function OriginBadge({ q }: { q: PlayerQuestion }) {
  return <div className="flex flex-wrap items-center gap-2 text-xs">
    <Badge variant={q.origin === "real" ? "default" : "secondary"}>{ORIGIN_LABEL[q.origin]}</Badge>
    {q.origin === "real" && <span className="text-muted-foreground">{q.banca} · {q.concurso} · {q.ano} · {q.cargo}</span>}
    {q.sourceUrl && <a href={q.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary underline">Fonte <ExternalLink className="h-3 w-3" /></a>}
    <span className="text-muted-foreground">{q.topic} · {["", "Fácil", "Média", "Difícil"][q.difficulty]}</span>
  </div>;
}

export function QuestionPlayer({ questions, courseSlug, simulationId, title, onExit }: { questions: PlayerQuestion[]; courseSlug: string; simulationId: string | null; title: string; onExit: () => void }) {
  const answerFn = useServerFn(concursosAnswer), finishFn = useServerFn(concursosFinish);
  const qc = useQueryClient();
  const [i, setI] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [res, setRes] = useState<null | { isCorrect: boolean; correct: string; explanation: string; concept: string }>(null);
  const [busy, setBusy] = useState(false);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<any>(null);
  const started = useRef(Date.now());
  const exam = !!simulationId;
  const q = questions[i];
  useEffect(() => { started.current = Date.now(); }, [i]);

  const submit = async () => {
    if (!chosen) return;
    setBusy(true);
    try {
      const r = await answerFn({ data: { questionId: q.id, chosen, timeMs: Date.now() - started.current, simulationId, courseSlug } });
      if (r.isCorrect) setScore((s) => s + 1);
      if (exam) next(); else setRes(r);
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const next = async () => {
    setChosen(null); setRes(null);
    if (i + 1 < questions.length) return setI(i + 1);
    if (simulationId) { setBusy(true); try { setResult(await finishFn({ data: { id: simulationId } })); } finally { setBusy(false); } }
    else setResult({ correct: score + (res?.isCorrect ? 0 : 0), total: questions.length });
    qc.invalidateQueries({ queryKey: ["concursos"] });
  };

  if (result) return <section className="space-y-4 rounded-xl border bg-card p-5">
    <p className="text-xs uppercase tracking-widest text-muted-foreground">{title} · resultado</p>
    <p className="text-4xl font-semibold">{result.accuracy ?? Math.round((score / questions.length) * 100)}%</p>
    <p className="text-sm text-muted-foreground">{result.correct ?? score} acertos de {result.total ?? questions.length}{result.durationS ? ` · ${Math.floor(result.durationS / 60)} min ${result.durationS % 60}s` : ""}</p>
    {result.topics?.length > 0 && <ul className="divide-y rounded-lg border text-sm">{result.topics.map((t: any) => <li key={t.key} className="flex justify-between p-3"><span>{t.topic}</span><strong>{t.correct}/{t.total}</strong></li>)}</ul>}
    {result.history?.length > 1 && <p className="text-xs text-muted-foreground">Evolução nos simulados: {result.history.map((h: any) => `${Math.round((h.correct / Math.max(1, h.total)) * 100)}%`).join(" → ")}</p>}
    <Button onClick={onExit}>Voltar ao curso</Button>
  </section>;

  return <section className="space-y-5 rounded-xl border bg-card p-4 sm:p-6" aria-live="polite">
    <div className="flex items-center justify-between gap-3 text-sm"><strong>QUESTÃO {String(i + 1).padStart(2, "0")}/{String(questions.length).padStart(2, "0")}</strong><Button variant="ghost" size="sm" onClick={onExit}>Encerrar sessão</Button></div>
    <Progress value={(i / questions.length) * 100} />
    <OriginBadge q={q} />
    {q.legal && <p className="flex items-start gap-2 rounded-md bg-muted/50 p-2 text-xs text-muted-foreground"><Scale className="mt-0.5 h-3.5 w-3.5 shrink-0" />Base legal: <a className="underline" href={q.legal.url} target="_blank" rel="noreferrer">{q.legal.reference}</a> · {q.legal.version} · conferido em {new Date(q.legal.checked_at + "T12:00:00").toLocaleDateString("pt-BR")}{q.legal.status !== "vigente" && " · confira alterações recentes na fonte oficial"}</p>}
    <p className="whitespace-pre-line text-base leading-relaxed">{q.stem}</p>
    <div role="radiogroup" className="space-y-2">{q.options.map((o) => {
      const state = res ? (o.key === res.correct ? "ok" : o.key === chosen ? "bad" : "") : "";
      return <button key={o.key} role="radio" aria-checked={chosen === o.key} disabled={!!res || busy} onClick={() => setChosen(o.key)}
        className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left text-sm transition ${chosen === o.key && !res ? "border-primary bg-primary/10" : ""} ${state === "ok" ? "border-primary bg-primary/15" : ""} ${state === "bad" ? "border-destructive bg-destructive/10" : ""}`}>
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border text-xs font-semibold">{o.key}</span><span>{o.text}</span>
      </button>;
    })}</div>
    {!res ? <Button className="w-full sm:w-auto" disabled={!chosen || busy} onClick={submit}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : exam ? "Responder e avançar" : "Responder"}</Button> :
      <div className="space-y-3 rounded-lg border p-4">
        <p className={`flex items-center gap-2 font-semibold ${res.isCorrect ? "text-primary" : "text-destructive"}`}>{res.isCorrect ? <CheckCircle2 className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}{res.isCorrect ? "Você acertou" : `Resposta correta: ${res.correct}`}</p>
        <p className="text-sm leading-relaxed"><strong>Por quê: </strong>{res.explanation}</p>
        <p className="text-sm leading-relaxed text-muted-foreground"><strong>Conceito: </strong>{res.concept}</p>
        <Button onClick={next}>{i + 1 < questions.length ? "Próxima questão" : "Ver resultado"}</Button>
      </div>}
  </section>;
}

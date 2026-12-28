import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, CheckCircle2, Loader2, Play, XCircle } from "lucide-react";
import { isRestCommand, splitCommands } from "@/lib/jarvis/multi-intent";
import { resolveNav, type TalkRoute } from "@/lib/jarvis/nav";
import { findMusic } from "@/lib/jarvis/music.functions";
import { sendAssistantMessage } from "@/lib/assistant-workspace.functions";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/jarvis_/testes")({
  ssr: false,
  component: TalkLab,
  head: () => ({ meta: [
    { title: "Ambiente de testes — Nexora Talk" },
    { name: "description", content: "Teste cada ferramenta do Nexora Talk isoladamente e veja o tempo real de resposta em milissegundos." },
    { property: "og:title", content: "Ambiente de testes — Nexora Talk" },
    { property: "og:description", content: "Bancada para medir comandos, voz, cálculo e respostas do Nexora Talk." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
});

type Outcome = { ok: boolean; ms: number; detail: string };
type Run = { status: "running" } | ({ status: "done" } & Outcome);
type Entry = Outcome & { title: string; at: string };
const SAMPLE = "vai para o ambiente de testes e toca uma música";
const fmt = (ms: number) => `${ms < 10 ? ms.toFixed(2).replace(".", ",") : Math.round(ms).toLocaleString("pt-BR")} ms`;

function TalkLab() {
  const music = useServerFn(findMusic);
  const send = useServerFn(sendAssistantMessage);
  const [runs, setRuns] = useState<Record<string, Run>>({});
  const [log, setLog] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);
  const [cmd, setCmd] = useState("");
  const [parts, setParts] = useState<{ text: string; nav: TalkRoute | null; rest: boolean }[] | null>(null);
  const [cmdMs, setCmdMs] = useState(0);

  const tests: { id: string; title: string; about: string; run: () => Promise<Outcome> }[] = [
    { id: "comando", title: "Entender o comando", about: "Separa pedidos encadeados e decide o destino no aparelho, sem IA.", run: async () => {
      const t0 = performance.now(); let dest: string | undefined, n = 0;
      for (let i = 0; i < 200; i++) { const p = splitCommands(SAMPLE); n = p.length; dest = resolveNav(p[0] ?? "")?.to; }
      return { ok: n === 2 && dest === "/jarvis/testes", ms: (performance.now() - t0) / 200, detail: `“${SAMPLE}” → ${n} tarefas, destino ${dest ?? "não reconhecido"}` };
    } },
    { id: "calculo", title: "Cálculo exato", about: "Roda uma conta no ambiente isolado e confere o resultado esperado.", run: async () => {
      const { executeSandbox } = await import("@/lib/assistant/sandbox/executor");
      const t0 = performance.now();
      const r = await executeSandbox("const l = input.bruto - input.taxas; return { liquido: Math.round(l * 100) / 100, margem: Math.round((l / input.bruto) * 10000) / 100 };", { bruto: 28850, taxas: 832.93 });
      const ms = performance.now() - t0;
      if (r.status !== "success") return { ok: false, ms, detail: `Ambiente isolado respondeu: ${r.error}` };
      const ok = r.data["liquido"] === 28017.07 && r.data["margem"] === 97.11;
      return { ok, ms, detail: `Líquido ${String(r.data["liquido"])} · margem ${String(r.data["margem"])}% · conta em ${fmt(r.executionTimeMs)}` };
    } },
    { id: "voz", title: "Voz — primeiro som", about: "Pede uma frase falada e mede quando o primeiro trecho de áudio chega.", run: async () => {
      const { data } = await supabase.auth.getSession();
      const t0 = performance.now();
      const res = await fetch("/api/talk-tts", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` }, body: JSON.stringify({ text: "Teste de voz do Nexora Talk concluído." }) });
      if (!res.ok || !res.body) return { ok: false, ms: performance.now() - t0, detail: `Serviço de voz respondeu ${res.status}` };
      const reader = res.body.getReader(); const chunks: BlobPart[] = []; let first = 0, bytes = 0;
      for (;;) { const { value, done } = await reader.read(); if (done) break; if (!first) first = performance.now() - t0; bytes += value.length; chunks.push(value); }
      const total = performance.now() - t0;
      if (!bytes) return { ok: false, ms: total, detail: "Nenhum áudio recebido" };
      void new Audio(URL.createObjectURL(new Blob(chunks, { type: "audio/mpeg" }))).play().catch(() => {});
      return { ok: true, ms: first, detail: `Áudio completo em ${fmt(total)} · ${Math.round(bytes / 1024)} KB` };
    } },
    { id: "microfone", title: "Microfone", about: "Pede acesso ao microfone e confere o reconhecimento de voz do navegador.", run: async () => {
      const t0 = performance.now();
      const sr = !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
      try {
        const ms = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        ms.getTracks().forEach((t) => t.stop());
        return { ok: sr, ms: performance.now() - t0, detail: sr ? "Microfone liberado · reconhecimento de voz disponível" : "Microfone liberado, mas este navegador não reconhece voz" };
      } catch { return { ok: false, ms: performance.now() - t0, detail: "Microfone bloqueado ou ausente" }; }
    } },
    { id: "musica", title: "Busca de música", about: "Procura uma faixa pelo nome, sem tocar.", run: async () => {
      const t0 = performance.now();
      const r = await music({ data: { q: "lofi para foco" } });
      return { ok: !!r.id, ms: performance.now() - t0, detail: r.id ? `Encontrada: ${r.title}` : "Nenhuma faixa encontrada" };
    } },
    { id: "assistente", title: "Resposta do Assistente", about: "Envia uma pergunta curta à IA. Fica registrada na conversa do Nexora Talk.", run: async () => {
      let conv: string | null = null; try { conv = sessionStorage.getItem("nx-talk-conv"); } catch {}
      const t0 = performance.now();
      const r: any = await send({ data: { conversationId: conv, message: "Teste de bancada: responda apenas “teste concluído”.", voiceMode: true } });
      try { sessionStorage.setItem("nx-talk-conv", r.conversationId); } catch {}
      const reply = String(r.message?.content ?? "").trim();
      return { ok: !!reply, ms: performance.now() - t0, detail: reply ? `Resposta: ${reply.slice(0, 90)}` : "Sem resposta" };
    } },
  ];

  const exec = async (t: (typeof tests)[number]) => {
    setRuns((r) => ({ ...r, [t.id]: { status: "running" } }));
    const started = performance.now();
    let out: Outcome;
    try { out = await t.run(); } catch { out = { ok: false, ms: performance.now() - started, detail: "A ferramenta não respondeu" }; }
    setRuns((r) => ({ ...r, [t.id]: { status: "done", ...out } }));
    setLog((l) => [{ ...out, title: t.title, at: new Date().toLocaleTimeString("pt-BR") }, ...l].slice(0, 30));
  };
  const one = async (t: (typeof tests)[number]) => { if (busy) return; setBusy(true); await exec(t); setBusy(false); };
  const all = async () => { if (busy) return; setBusy(true); for (const t of tests) await exec(t); setBusy(false); };
  const analyze = () => {
    if (!cmd.trim()) return;
    const t0 = performance.now();
    const out = splitCommands(cmd).map((text) => ({ text, nav: resolveNav(text), rest: isRestCommand(text) }));
    setCmdMs(performance.now() - t0); setParts(out);
  };

  return (
    <div className="nx-hud nx-talk min-h-dvh">
      <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-8">
        <header className="space-y-3">
          <Link to="/jarvis" className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Nexora Talk</Link>
          <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <p className="nx-talk-kicker">Bancada</p>
              <h1 className="font-display text-2xl font-semibold md:text-3xl">Ambiente de testes</h1>
              <p className="mt-1 text-sm text-muted-foreground">Cada ferramenta roda sozinha e mostra o tempo real medido neste aparelho.</p>
            </div>
            <button type="button" onClick={all} disabled={busy} className="nx-talk-chip flex items-center gap-2 justify-self-start text-foreground disabled:opacity-50">{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />} Rodar todos</button>
          </div>
        </header>

        <section className="nx-talk-panel p-4" aria-labelledby="sim">
          <h2 id="sim" className="nx-talk-kicker">Simular comando de voz</h2>
          <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); analyze(); }}>
            <input value={cmd} onChange={(e) => setCmd(e.target.value)} aria-label="Comando" placeholder="Ex.: abre o financeiro e toca uma música" autoComplete="off" className="min-w-0 flex-1 rounded-lg border border-border bg-transparent px-3 py-2 text-sm outline-hidden placeholder:text-muted-foreground focus-visible:border-primary" />
            <button type="submit" disabled={!cmd.trim()} className="shrink-0 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">Analisar</button>
          </form>
          {parts && (
            <div className="mt-3 space-y-2" aria-live="polite">
              <p className="text-xs text-muted-foreground">Interpretado em <span className="nx-talk-value text-foreground">{fmt(cmdMs)}</span> · {parts.length} tarefa{parts.length === 1 ? "" : "s"}</p>
              <ol className="space-y-1.5">
                {parts.map((p, i) => (
                  <li key={`${i}-${p.text}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-border px-3 py-2 text-sm">
                    <span className="min-w-0"><span className="block truncate">{i + 1}. {p.text}</span><span className="block text-xs text-muted-foreground">{p.nav ? `Troca de tela imediata → ${p.nav.label}` : p.rest ? "Encerra a escuta" : "Segue para o Nexora Talk (ação da sala ou IA)"}</span></span>
                    {p.nav && <Link to={p.nav.to} className="shrink-0 rounded-md border border-border px-2.5 py-1 text-xs hover:border-primary">Ir</Link>}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>

        <section aria-labelledby="tools">
          <h2 id="tools" className="nx-talk-kicker mb-3">Ferramentas</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {tests.map((t) => {
              const r = runs[t.id];
              return (
                <li key={t.id} className="nx-talk-panel flex flex-col gap-3 p-4">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                    <div className="min-w-0"><h3 className="truncate text-sm font-semibold">{t.title}</h3><p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{t.about}</p></div>
                    <button type="button" onClick={() => one(t)} disabled={busy} aria-label={`Testar ${t.title}`} className="shrink-0 rounded-md border border-border px-2.5 py-1 text-xs hover:border-primary disabled:opacity-50">Testar</button>
                  </div>
                  <div className="mt-auto min-h-12 border-t border-border pt-3" aria-live="polite">
                    {!r ? <p className="text-xs text-muted-foreground">Ainda não testado.</p>
                      : r.status === "running" ? <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Medindo…</p>
                      : (
                        <>
                          <p className="flex items-center gap-2">{r.ok ? <CheckCircle2 className="h-4 w-4 shrink-0 text-success" /> : <XCircle className="h-4 w-4 shrink-0 text-destructive" />}<span className="nx-talk-value text-lg font-semibold">{fmt(r.ms)}</span><span className={`text-xs ${r.ok ? "text-success" : "text-destructive"}`}>{r.ok ? "Aprovado" : "Falhou"}</span></p>
                          <p className="mt-1 break-words text-xs text-muted-foreground">{r.detail}</p>
                        </>
                      )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="nx-talk-panel p-4" aria-labelledby="hist">
          <h2 id="hist" className="nx-talk-kicker">Histórico desta sessão</h2>
          {log.length === 0 ? <p className="mt-3 text-xs text-muted-foreground">Os testes que você rodar aparecem aqui, do mais recente ao mais antigo.</p> : (
            <ul className="mt-3 divide-y divide-border">
              {log.map((e, i) => (
                <li key={`${e.at}-${i}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2 text-xs">
                  <span className="text-muted-foreground">{e.at}</span>
                  <span className="flex min-w-0 items-center gap-1.5">{e.ok ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" /> : <XCircle className="h-3.5 w-3.5 shrink-0 text-destructive" />}<span className="truncate">{e.title}</span></span>
                  <span className="nx-talk-value">{fmt(e.ms)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

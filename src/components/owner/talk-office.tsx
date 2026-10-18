import { useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Mic, Send, X, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { getTalkMonitor } from "@/lib/talk-core/monitor.functions";
import { answerOwner, buildOffice, platformStatus, type Avatar } from "@/lib/talk-core/office";

const STATE_LABEL: Record<Avatar["state"], string> = { trabalhando: "Trabalhando", investigando: "Investigando falhas", vigilante: "Vigilante", indisponível: "Fonte indisponível", planejado: "Planejado" };

/** Mesma voz da Talk convencional (/api/talk-tts), sessão e histórico próprios só nesta aba. */
async function speak(text: string, ref: React.MutableRefObject<HTMLAudioElement | null>) {
  try {
    const { data } = await supabase.auth.getSession();
    const res = await fetch("/api/talk-tts", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` }, body: JSON.stringify({ text }) });
    if (!res.ok) throw new Error();
    ref.current?.pause();
    const a = new Audio(URL.createObjectURL(await res.blob())); ref.current = a; await a.play();
  } catch { try { speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(text), { lang: "pt-BR" })); } catch { /* só texto */ } }
}

function Figure({ a, selected, onClick }: { a: Avatar; selected: boolean; onClick: () => void }) {
  const active = a.state === "trabalhando" || a.state === "investigando";
  const dim = a.state === "planejado" || a.state === "indisponível";
  return <button onClick={onClick} aria-pressed={selected} aria-label={`${a.name}, ${a.area}: ${STATE_LABEL[a.state]}`}
    className={`group relative flex flex-col items-center rounded-xl border p-3 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selected ? "border-primary bg-primary/10" : "border-border bg-card/60 hover:bg-card"} ${dim ? "opacity-50" : ""}`}>
    <span className="text-[10px] uppercase tracking-widest text-muted-foreground">{a.area}</span>
    <svg viewBox="0 0 60 70" className={`my-1 h-16 w-14 ${active ? "motion-safe:animate-pulse" : ""}`} aria-hidden>
      <rect x="6" y="52" width="48" height="6" rx="2" fill="currentColor" className="text-muted" />
      <rect x="18" y="36" width="24" height="16" rx="2" fill={a.hue} opacity=".35" />
      <circle cx="30" cy="16" r="9" fill={a.hue} />
      <path d="M16 46 Q30 22 44 46Z" fill={a.hue} opacity=".8" />
      {a.state === "investigando" && <circle cx="48" cy="10" r="5" fill="var(--destructive)" />}
    </svg>
    <span className="font-semibold text-foreground">{a.name}</span>
    <span className={`text-[11px] ${a.state === "investigando" ? "text-destructive" : "text-muted-foreground"}`}>{STATE_LABEL[a.state]}</span>
  </button>;
}

export function TalkOffice({ onExit }: { onExit?: () => void }) {
  const query = useQuery({ queryKey: ["owner-talk-office"], queryFn: useServerFn(getTalkMonitor), refetchInterval: 15000 });
  const avatars = useMemo(() => query.data ? buildOffice(query.data.modules, query.data.executions) : [], [query.data]);
  const [sel, setSel] = useState<string | null>(null);
  const [tech, setTech] = useState(false);
  const [text, setText] = useState("");
  const [log, setLog] = useState<{ who: "você" | "Nexora"; text: string }[]>([]);
  const [listening, setListening] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const selected = avatars.find((a) => a.id === sel);
  const status = platformStatus(avatars);

  const ask = (q: string) => {
    if (!q.trim() || !avatars.length) return;
    const reply = answerOwner(q, avatars);
    setLog((l) => [...l, { who: "você", text: q }, { who: "Nexora", text: reply }]); setText("");
    void speak(reply, audio);
  };
  const listen = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { setLog((l) => [...l, { who: "Nexora", text: "Reconhecimento de voz indisponível neste navegador. Digite sua pergunta." }]); return; }
    const r = new SR(); r.lang = "pt-BR"; r.interimResults = false;
    r.onresult = (e: any) => ask(e.results[0][0].transcript);
    r.onend = () => setListening(false); setListening(true); r.start();
  };

  return <section className="space-y-4 text-foreground" aria-label="Nexora Talk do Proprietário">
    <header className="flex flex-wrap items-center gap-3">
      <div><h2 className="text-lg font-semibold">Nexora Talk · Escritório do Proprietário</h2>
        <p className="text-xs text-muted-foreground">Estado: <b>{query.data ? status : "carregando"}</b>{query.data && ` · atualizado ${new Date(query.data.updatedAt).toLocaleTimeString("pt-BR")}`}{query.isError && " · conexão falhou"}</p></div>
      <div className="ml-auto flex gap-2">
        <Button size="sm" variant="outline" onClick={() => setTech((t) => !t)}>{tech ? "Visão do escritório" : "Visão técnica"}</Button>
        {onExit && <Button size="sm" variant="ghost" onClick={onExit}>Voltar ao painel</Button>}
      </div>
    </header>
    {query.isPending && <p role="status">Abrindo o escritório…</p>}
    {query.isError && <p role="alert" className="text-destructive">Não foi possível ler a telemetria. Nada é exibido como sucesso.</p>}

    {!!avatars.length && (tech ? <div className="overflow-x-auto rounded-xl border border-border"><table className="w-full text-sm">
      <thead className="text-left text-muted-foreground"><tr><th className="p-2">Especialista</th><th>Estado</th><th>Registros 24h</th><th>Falhas</th><th>Em andamento</th><th>Média</th></tr></thead>
      <tbody>{avatars.map((a) => <tr key={a.id} className="border-t border-border cursor-pointer" onClick={() => setSel(a.id)}><td className="p-2">{a.name} · {a.area}</td><td>{STATE_LABEL[a.state]}</td><td>{a.state === "planejado" ? "—" : a.total}</td><td>{a.failures}</td><td>{a.running}</td><td>{a.avgMs !== null ? `${a.avgMs} ms` : "—"}</td></tr>)}</tbody>
    </table></div> : <div className="rounded-2xl border border-border bg-gradient-to-b from-card to-background p-4">
      <div className="mx-auto mb-4 max-w-xs rounded-xl border border-primary/40 bg-primary/5 p-3 text-center">
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Cérebro central</p>
        <p className="font-semibold">{query.data?.executions.length ?? 0} execuções supervisionadas (24h)</p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{avatars.map((a) => <Figure key={a.id} a={a} selected={sel === a.id} onClick={() => setSel(a.id)} />)}</div>
    </div>)}

    {selected && <aside className="rounded-xl border border-border bg-card p-4 text-card-foreground" aria-label={`Detalhes de ${selected.name}`}>
      <div className="flex items-start justify-between"><div><h3 className="font-semibold">{selected.name} — {selected.role}</h3>
        <p className="text-xs text-muted-foreground">Fonte: {selected.source ?? "nenhuma conectada"} · {STATE_LABEL[selected.state]}</p></div>
        <Button size="icon" variant="ghost" aria-label="Fechar" onClick={() => setSel(null)}><X className="size-4" /></Button></div>
      <p className="mt-2 text-sm">{selected.state === "planejado" ? "Função planejada: sem atividade real para mostrar." : `${selected.total} registros, ${selected.failures} falhas, ${selected.running} em andamento nas últimas 24h.`}</p>
      {!!selected.collaborators.length && <p className="text-sm">Colaborando com: {selected.collaborators.join(", ")} (incidentes registrados no mesmo período).</p>}
      <ul className="mt-2 space-y-1 text-xs">{selected.recent.map((r) => <li key={r.id} className="flex justify-between border-t border-border pt-1"><span>{r.status}</span><span>{r.ms !== null ? `${r.ms} ms` : "—"}</span><time>{r.at ? new Date(r.at).toLocaleString("pt-BR") : "—"}</time></li>)}</ul>
      <p className="mt-2 text-xs text-muted-foreground">Benefício: apenas o observado nos registros acima; ganhos não medidos não são exibidos.</p>
      <Button size="sm" className="mt-2" onClick={() => ask(`O que ${selected.name} está fazendo?`)}><Volume2 className="mr-2 size-4" />Perguntar sobre {selected.name}</Button>
    </aside>}

    <div className="rounded-xl border border-border bg-card p-3">
      <div className="max-h-48 space-y-1 overflow-y-auto text-sm" aria-live="polite">
        {!log.length && <p className="text-muted-foreground">Pergunte sobre o estado da Nexora, falhas ou um especialista. As respostas vêm só dos registros reais.</p>}
        {log.map((m, i) => <p key={i}><b>{m.who}:</b> {m.text}</p>)}
      </div>
      <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ex.: há algum problema agora?" aria-label="Pergunta" />
        <Button type="button" variant={listening ? "default" : "outline"} size="icon" aria-label="Falar" onClick={listen}><Mic className="size-4" /></Button>
        <Button type="submit" size="icon" aria-label="Enviar"><Send className="size-4" /></Button>
      </form>
      <p className="mt-2 text-[11px] text-muted-foreground">Recuperação automática: somente observação (nível 1). Nenhuma ação é executada sem ferramenta aprovada.</p>
    </div>
  </section>;
}

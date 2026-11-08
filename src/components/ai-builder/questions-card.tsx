import { useState } from "react";
import { Eye, EyeOff, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Step = { q: string; options: string[]; keys?: boolean };

const GATEWAYS = /mercado\s*pago|stripe|asaas|pagseguro|pagar\.?me|celcoin|stark|efi|gerencianet|paypal/i;

/** Monta as perguntas a partir do texto do assistente (linhas "- ...?" ou pergunta + "Opções:"). */
export function parseQuestions(text: string): Step[] {
  const opt = text.match(/Opções:\s*([^\n]+?)\.?\s*$/m)?.[1].split(/,\s*/).filter(Boolean) ?? [];
  const bullets = [...text.matchAll(/^\s*-\s+(.+\?.*)$/gm)].map((m) => m[1].trim());
  const keys = /Cole a chave|chave de API|token de acesso|Envie: /i.test(text);
  const list = bullets.length ? bullets : (text.match(/[^.\n]*\?/)?.[0].trim() ? [text.match(/[^.\n]*\?/)![0].trim()] : []);
  const steps: Step[] = list.map((q) => ({
    q,
    options: /pagamento|cobran|gateway|banco/i.test(q) ? (opt.length ? opt : ["Mercado Pago", "Stripe", "Asaas"]) : /whatsapp|telefone|e-?mail|endere/i.test(q) ? [] : opt,
  }));
  if (keys) steps.push({ q: "Cole as chaves do serviço", options: [], keys: true });
  return steps;
}

/** Quadro único: perguntas uma após a outra, escolhas + campo livre, adapta (gateway → chaves) e envia tudo junto. */
export function QuestionsCard({ steps: initial, onSubmit }: { steps: Step[]; onSubmit: (text: string) => void }) {
  const [steps, setSteps] = useState(initial);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const [picked, setPicked] = useState("");
  const [text, setText] = useState("");
  const [pub, setPub] = useState("");
  const [sec, setSec] = useState("");
  const [show, setShow] = useState(false);
  const [done, setDone] = useState(false);
  if (done) return <p className="mt-3 text-xs text-primary">Respostas enviadas. Estou atualizando o projeto.</p>;
  const s = steps[i];
  if (!s) return null;
  const value = s.keys ? (sec.trim() ? `Chave pública: ${pub.trim()}\nChave secreta: ${sec.trim()}` : "") : [picked, text.trim()].filter(Boolean).join(" — ");
  const advance = (entry: string | null) => {
    const all = entry ? [...answers, entry] : answers;
    let list = steps;
    if (entry && !s.keys && GATEWAYS.test(value) && !steps.some((x) => x.keys)) {
      list = [...steps.slice(0, i + 1), { q: `Cole as chaves do ${value.match(GATEWAYS)![0]}`, options: [], keys: true }, ...steps.slice(i + 1)];
      setSteps(list);
    }
    setPicked(""); setText(""); setPub(""); setSec("");
    if (i + 1 >= list.length) { setDone(true); onSubmit(all.length ? all.join("\n\n") : "Pode seguir com o que já tem."); return; }
    setAnswers(all); setI(i + 1);
  };
  const next = () => { if (value) advance(s.keys ? value : `${s.q}\n${value}`); };
  const last = i + 1 >= steps.length;
  const pct = Math.round(((i + 1) / steps.length) * 100);
  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg backdrop-blur-md whitespace-normal animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="space-y-1 px-4 pt-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-foreground"><Sparkles className="h-4 w-4 text-primary" /> Seu projeto já está pronto!</p>
        <p className="text-xs leading-relaxed text-muted-foreground">Para deixá-lo 100% funcional, precisamos só de alguns detalhes rápidos. É opcional — você pode responder quando quiser.</p>
      </div>
      <div key={i} className="space-y-3 p-4 animate-in fade-in slide-in-from-right-2 duration-300">
        <div className="flex items-center gap-2">
          <div className="h-0.5 flex-1 overflow-hidden rounded-full bg-muted/60">
            <div className="h-full rounded-full bg-primary transition-all duration-500 ease-out" style={{ width: `${pct}%` }} />
          </div>
          <span className="rounded-full bg-muted/50 px-2 py-0.5 text-[10px] text-muted-foreground">{i + 1} de {steps.length}</span>
        </div>
        <p className="text-sm text-foreground">{s.q}</p>
        {s.keys ? (
          <>
            <Input placeholder="Chave pública / ID (opcional)" value={pub} onChange={(e) => setPub(e.target.value)} />
            <div className="relative">
              <Input type={show ? "text" : "password"} placeholder="Chave secreta / token de acesso" value={sec} onChange={(e) => setSec(e.target.value)} className="pr-9" />
              <button type="button" aria-label={show ? "Ocultar" : "Mostrar"} onClick={() => setShow(!show)} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground">
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </>
        ) : (
          <>
            {s.options.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {s.options.map((o) => (
                  <button key={o} type="button" onClick={() => setPicked(picked === o ? "" : o)} className={`rounded-full border px-3.5 py-1.5 text-xs transition-all duration-200 ${picked === o ? "border-primary/40 bg-primary/15 text-primary" : "border-border/50 bg-background/30 text-foreground hover:border-primary/30 hover:bg-primary/5"}`}>{o}</button>
                ))}
              </div>
            )}
            <textarea
              rows={1}
              className="w-full resize-none rounded-full border border-border/50 bg-background/40 px-4 py-2.5 text-sm text-foreground outline-none transition-colors focus:border-primary/40"
              placeholder={s.options.length ? "Ou escreva sua própria resposta..." : "Escreva sua resposta..."}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </>
        )}
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="ghost" className="h-9 rounded-full text-xs text-muted-foreground" onClick={() => advance(null)}>Agora não</Button>
          <Button type="button" size="sm" className="h-9 flex-1 rounded-full text-xs" disabled={!value} onClick={next}>
            <Send className="mr-1 h-3.5 w-3.5" /> {last ? "Aplicar ao projeto" : "Continuar"}
          </Button>
        </div>
      </div>
    </div>
  );
}

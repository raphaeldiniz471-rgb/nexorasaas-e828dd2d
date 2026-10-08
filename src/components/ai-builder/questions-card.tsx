import { useState } from "react";
import { Eye, EyeOff, Send } from "lucide-react";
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
    options: /pagamento|cobran|gateway|banco/i.test(q) ? (opt.length ? opt : ["Mercado Pago", "Stripe", "Asaas"]) : /whatsapp|telefone|e-?mail/i.test(q) ? ["WhatsApp", "E-mail", "Telefone"] : opt,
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
  const next = () => {
    if (!value) return;
    const all = [...answers, s.keys ? value : `${s.q}\n${value}`];
    let list = steps;
    if (!s.keys && GATEWAYS.test(value) && !steps.some((x) => x.keys)) {
      list = [...steps.slice(0, i + 1), { q: `Cole as chaves do ${value.match(GATEWAYS)![0]}`, options: [], keys: true }, ...steps.slice(i + 1)];
      setSteps(list);
    }
    setPicked(""); setText(""); setPub(""); setSec("");
    if (i + 1 >= list.length) { setDone(true); onSubmit(all.join("\n\n")); return; }
    setAnswers(all); setI(i + 1);
  };
  return (
    <div className="mt-3 space-y-3 rounded-lg border border-border bg-background/60 p-3 whitespace-normal">
      <div className="text-[11px] text-muted-foreground">Pergunta {i + 1} de {steps.length}</div>
      <p className="text-sm font-medium text-foreground">{s.q}</p>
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
                <Button key={o} type="button" size="sm" variant={picked === o ? "default" : "outline"} onClick={() => setPicked(picked === o ? "" : o)}>{o}</Button>
              ))}
            </div>
          )}
          <textarea
            className="min-h-[70px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
            placeholder={s.options.length ? "Escreva aqui se sua opção não estiver acima (ou complete a resposta)..." : "Escreva sua resposta..."}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </>
      )}
      <Button type="button" size="sm" className="w-full" disabled={!value} onClick={next}>
        <Send className="mr-1 h-4 w-4" /> {i + 1 >= steps.length ? "Enviar respostas" : "Próxima"}
      </Button>
    </div>
  );
}

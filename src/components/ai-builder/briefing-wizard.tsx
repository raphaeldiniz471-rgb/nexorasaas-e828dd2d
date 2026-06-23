import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2 } from "lucide-react";

type Option = { label: string; value: string };
type Step = {
  id: string;
  question: string;
  options?: Option[];
  freeText?: { placeholder: string };
  allowOtherColor?: boolean;
  /** Se retornar true para o prompt atual, a pergunta é pulada automaticamente. */
  skipIf?: (prompt: string) => boolean;
};

const has = (p: string, ...words: string[]) =>
  words.some((w) => p.toLowerCase().includes(w));

const STEPS: Step[] = [
  {
    id: "estilo",
    question: "Como você deseja o estilo visual do site?",
    options: [
      "Luxuoso", "Premium", "Moderno", "Minimalista", "Corporativo", "Criativo", "Elegante",
    ].map((l) => ({ label: l, value: l })),
    skipIf: (p) => has(p, "luxuoso", "premium", "minimalista", "moderno", "corporativo", "criativo", "elegante"),
  },
  {
    id: "qualidade",
    question: "Qual nível de qualidade visual você deseja?",
    options: ["Simples", "Profissional", "Premium", "Nível Agência", "Máxima Qualidade Possível"].map((l) => ({ label: l, value: l })),
  },
  {
    id: "paleta",
    question: "Qual paleta de cores você deseja?",
    options: [
      "Preto e Dourado", "Preto e Vermelho", "Azul e Branco", "Azul Escuro Premium",
      "Verde e Branco", "Roxo Moderno", "Vermelho Premium", "Preto e Branco", "Outra Cor",
    ].map((l) => ({ label: l, value: l })),
    allowOtherColor: true,
    skipIf: (p) => has(p, "cor ", "cores ", "paleta", "#"),
  },
  {
    id: "objetivo",
    question: "Qual o principal objetivo do site?",
    options: [
      "Receber mensagens no WhatsApp", "Agendamentos", "Captar Leads",
      "Vender Produtos", "Solicitar Orçamentos", "Portfólio",
    ].map((l) => ({ label: l, value: l })),
    skipIf: (p) => has(p, "whatsapp", "agendamento", "agendar", "lead", "vender", "vendas", "orçamento", "orcamento", "portfólio", "portfolio"),
  },
  {
    id: "destaque",
    question: "O que você deseja destacar no site?",
    options: ["Qualidade", "Preço", "Rapidez", "Atendimento", "Experiência", "Exclusividade", "Confiança"].map((l) => ({ label: l, value: l })),
  },
  {
    id: "secao",
    question: "Qual seção deve receber mais destaque?",
    options: ["Serviços", "Produtos", "Galeria", "Depoimentos", "Sobre Nós", "Contato", "Equipe"].map((l) => ({ label: l, value: l })),
  },
  {
    id: "complexidade",
    question: "Deseja um site mais:",
    options: ["Simples", "Profissional", "Muito Elaborado", "Nível Agência Premium"].map((l) => ({ label: l, value: l })),
  },
  {
    id: "logo",
    question: "Possui logotipo?",
    options: ["Sim", "Não", "Vou enviar depois"].map((l) => ({ label: l, value: l })),
  },
  {
    id: "fotos",
    question: "Possui fotos próprias?",
    options: ["Sim", "Não"].map((l) => ({ label: l, value: l })),
  },
  {
    id: "imagensAuto",
    question: "Deseja utilizar imagens relacionadas ao nicho automaticamente?",
    options: ["Sim", "Não"].map((l) => ({ label: l, value: l })),
  },
  {
    id: "referencia",
    question: "Possui algum site de referência?",
    freeText: { placeholder: "Cole a URL (opcional)" },
  },
  {
    id: "diferencialVisual",
    question: "Qual diferencial visual você prefere?",
    options: [
      "Animações Modernas", "Visual Luxuoso", "Visual Premium",
      "Visual Corporativo", "Visual Criativo", "Visual Minimalista",
    ].map((l) => ({ label: l, value: l })),
  },
];

export function buildBriefing(answers: Record<string, string>) {
  const labels: Record<string, string> = {
    estilo: "Estilo visual",
    qualidade: "Nível de qualidade visual",
    paleta: "Paleta de cores",
    objetivo: "Objetivo principal",
    destaque: "Destaque principal",
    secao: "Seção em destaque",
    complexidade: "Complexidade desejada",
    logo: "Logotipo",
    fotos: "Fotos próprias",
    imagensAuto: "Usar imagens automáticas do nicho",
    referencia: "Site de referência",
    diferencialVisual: "Diferencial visual",
  };
  const lines = Object.entries(answers)
    .filter(([, v]) => v && v.trim())
    .map(([k, v]) => `- ${labels[k] ?? k}: ${v}`);
  if (lines.length === 0) return "";
  return [
    "",
    "",
    "═══ BRIEFING DO CLIENTE (preferências de criação) ═══",
    ...lines,
    "Use estas preferências como contexto principal para design, layout, copy, imagens e CTAs.",
  ].join("\n");
}

interface Props {
  open: boolean;
  prompt: string;
  loading?: boolean;
  onClose: () => void;
  onFinish: (briefing: string) => void;
}

export function BriefingWizard({ open, prompt, loading, onClose, onFinish }: Props) {
  const visibleSteps = useMemo(
    () => STEPS.filter((s) => !s.skipIf || !s.skipIf(prompt)),
    [prompt],
  );
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [otherColor, setOtherColor] = useState("");
  const [freeValue, setFreeValue] = useState("");

  const step = visibleSteps[idx];
  const isLast = idx >= visibleSteps.length - 1;

  const advance = (value?: string) => {
    if (value !== undefined && step) {
      setAnswers((a) => ({ ...a, [step.id]: value }));
    }
    setFreeValue("");
    setOtherColor("");
    if (isLast) {
      const finalAnswers = value !== undefined && step ? { ...answers, [step.id]: value } : answers;
      onFinish(buildBriefing(finalAnswers));
    } else {
      setIdx((i) => i + 1);
    }
  };

  const skipAll = () => onFinish(buildBriefing(answers));

  if (!step) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !loading) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Vamos personalizar seu site</DialogTitle>
          <DialogDescription>
            Pergunta {idx + 1} de {visibleSteps.length} — responda ou pule à vontade.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-base font-medium">{step.question}</p>

          {step.options && (
            <div className="flex flex-wrap gap-2">
              {step.options.map((opt) => (
                <Button
                  key={opt.value}
                  variant="outline"
                  size="sm"
                  disabled={loading}
                  onClick={() => {
                    if (step.allowOtherColor && opt.value === "Outra Cor") return;
                    advance(opt.value);
                  }}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          )}

          {step.allowOtherColor && (
            <div className="flex gap-2">
              <Input
                placeholder="Digite as cores desejadas"
                value={otherColor}
                onChange={(e) => setOtherColor(e.target.value)}
              />
              <Button
                size="sm"
                disabled={!otherColor.trim() || loading}
                onClick={() => advance(`Outra cor: ${otherColor.trim()}`)}
              >
                Usar
              </Button>
            </div>
          )}

          {step.freeText && (
            <div className="flex gap-2">
              <Input
                placeholder={step.freeText.placeholder}
                value={freeValue}
                onChange={(e) => setFreeValue(e.target.value)}
              />
              <Button
                size="sm"
                disabled={loading}
                onClick={() => advance(freeValue.trim() || undefined)}
              >
                {freeValue.trim() ? "Usar" : "Pular"}
              </Button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2">
          <Button variant="ghost" size="sm" disabled={loading} onClick={() => advance(undefined)}>
            Pular
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" disabled={loading} onClick={skipAll}>
              Pular tudo e gerar
            </Button>
            {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

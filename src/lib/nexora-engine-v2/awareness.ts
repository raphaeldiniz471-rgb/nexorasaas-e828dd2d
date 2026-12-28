/**
 * Consciência de Produto (puro): responde às 3 perguntas — dor real, o que os melhores apps
 * do nicho têm, quais ferramentas tornam o app útil — e devolve ferramentas que o núcleo sabe executar.
 * Só adiciona: nunca remove o que o usuário pediu, nunca inventa dados.
 */
export const TOOL_IDS = ["timer", "pomodoro", "checklist", "counter", "scaler", "streak", "budget", "quicknote"] as const;
export type ToolId = (typeof TOOL_IDS)[number];
/** Função inédita: o núcleo sintetiza o cartão (entradas → operação → medidor SVG) na hora. */
export type CustomOp = "sum" | "mul" | "div" | "diff" | "pct" | "avg";
export type AppTool = { id: ToolId | "custom"; label: string; min?: number; inputs?: string[]; op?: CustomOp; unit?: string };
const OPS: CustomOp[] = ["sum", "mul", "div", "diff", "pct", "avg"];

type Need = { rx: RegExp; pain: string; tools: AppTool[] };
const NEEDS: Need[] = [
  { rx: /\b(receitas?|culin[aá]ria|cozinha\w*|card[aá]pio caseiro)\b/i, pain: "cozinhar sem perder o ponto", tools: [{ id: "timer", label: "Timer de forno", min: 10 }, { id: "scaler", label: "Porções" }, { id: "checklist", label: "Lista de compras" }] },
  { rx: /\b(treinos?|muscula[cç][aã]o|academia|exerc[ií]cios?|hiit|crossfit)\b/i, pain: "evoluir carga com constância", tools: [{ id: "timer", label: "Descanso", min: 1.5 }, { id: "streak", label: "Sequência de treinos" }, { id: "counter", label: "Copos de água" }] },
  { rx: /\b(estud\w*|concursos?|provas?|vestibular|enem|faculdade)\b/i, pain: "foco e revisão", tools: [{ id: "pomodoro", label: "Pomodoro", min: 25 }, { id: "streak", label: "Dias estudando" }, { id: "checklist", label: "Revisões" }] },
  { rx: /\b(gastos?|despesas?|finan[cç]\w*|or[cç]amento|saldo|receitas? e despesas)\b/i, pain: "saber quanto ainda pode gastar", tools: [{ id: "budget", label: "Limite do mês" }, { id: "quicknote", label: "Anotar compra" }] },
  { rx: /\b(h[aá]bitos?|rotina|medita\w*|const[aâ]ncia)\b/i, pain: "não quebrar a sequência", tools: [{ id: "streak", label: "Sequência" }, { id: "timer", label: "Meditação", min: 5 }, { id: "counter", label: "Repetições do dia" }] },
  { rx: /\b(livros?|leituras?)\b/i, pain: "ler todo dia", tools: [{ id: "timer", label: "Sessão de leitura", min: 20 }, { id: "counter", label: "Páginas hoje" }, { id: "streak", label: "Dias lendo" }] },
  { rx: /\b(tarefas?|to-?do|afazeres|produtividade)\b/i, pain: "terminar o que importa", tools: [{ id: "pomodoro", label: "Foco", min: 25 }, { id: "checklist", label: "Top 3 do dia" }] },
  { rx: /\b(compras|mercado|supermercado)\b/i, pain: "não esquecer nada", tools: [{ id: "checklist", label: "No carrinho" }, { id: "budget", label: "Limite da compra" }] },
  { rx: /\b(viagens?|roteiros?)\b/i, pain: "viajar organizado", tools: [{ id: "checklist", label: "Mala" }, { id: "budget", label: "Orçamento da viagem" }] },
  { rx: /\b(notas?|anota[cç]\w*|ideias?|di[aá]rio)\b/i, pain: "capturar antes de esquecer", tools: [{ id: "quicknote", label: "Nota rápida" }, { id: "streak", label: "Dias escrevendo" }] },
];

/** Ferramentas deduzidas pelo próprio núcleo (rede de segurança quando a IA não responde). */
export function inferTools(prompt: string): AppTool[] {
  const p = String(prompt ?? "");
  const out: AppTool[] = [];
  for (const n of NEEDS) if (n.rx.test(p)) for (const t of n.tools) if (!out.some((o) => o.id === t.id)) out.push(t);
  return out.slice(0, 4);
}

/** IA primeiro (soberana), núcleo completa; só ids executáveis, sem duplicar, máx. 4. */
export function mergeTools(ai: Array<{ id?: string; label?: string; min?: number; inputs?: unknown; op?: string; unit?: string }> | undefined, native: AppTool[]): AppTool[] {
  const out: AppTool[] = [];
  for (const t of [...(ai ?? []), ...native]) {
    const id = t?.id as ToolId;
    const label = String(t?.label ?? "").trim().slice(0, 28) || id;
    if (!(TOOL_IDS as readonly string[]).includes(id)) {
      // Função fora do catálogo: nunca descartada — vira cartão sintetizado.
      if (!label || out.some((o) => o.id === "custom" && o.label === label)) continue;
      const ins = (Array.isArray(t.inputs) ? t.inputs : []).map((x) => String(x ?? "").trim().slice(0, 24)).filter(Boolean).slice(0, 3);
      const t2 = t as { op?: string; unit?: string };
      const op = OPS.includes(t2.op as CustomOp) ? (t2.op as CustomOp) : ins.length > 1 ? "sum" : undefined;
      out.push({ id: "custom", label, inputs: ins.length ? ins : ["Valor"], ...(op ? { op } : {}), ...(t2.unit ? { unit: String(t2.unit).slice(0, 8) } : {}) });
      continue;
    }
    if (out.some((o) => o.id === id)) continue;
    const min = typeof t.min === "number" && t.min > 0 && t.min <= 180 ? t.min : undefined;
    out.push({ id, label, ...(min ? { min } : {}) });
  }
  return out.slice(0, 4);
}

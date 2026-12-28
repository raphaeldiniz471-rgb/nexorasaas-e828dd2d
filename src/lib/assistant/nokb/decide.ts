/**
 * NOKB — Decision Engine: pedido → capacidade operacional.
 *
 * Determinístico e testável. Usa as regras de decisão do NOKB (intenção +
 * contexto), não apenas palavras isoladas: referências como "isso" exigem
 * histórico, e a ordem de prioridade impede que um termo genérico vença um
 * pedido específico.
 */
import { ASSISTANT_LEVEL_RANK, type AssistantLevel } from "../levels";
import { NOKB_CAPABILITY_BY_SLUG, NOKB_CAPABILITIES } from "./catalog";
import { NOKB_DECISION_RULES } from "./library";
import type { NokbCapability } from "./types";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export type NokbDecision = {
  capability: NokbCapability;
  intent: string;
  matchedPattern: string;
  /** Capacidades das quais esta depende, na ordem declarada. */
  dependencies: NokbCapability[];
};

export function resolveCapability(message: string, opts: { hasHistory?: boolean } = {}): NokbDecision | null {
  const q = norm(message);
  const rules = [...NOKB_DECISION_RULES].sort((a, b) => a.priority - b.priority);
  for (const rule of rules) {
    if (rule.requiresContext && !opts.hasHistory) continue;
    if (!new RegExp(rule.pattern, "i").test(q)) continue;
    const capability = NOKB_CAPABILITY_BY_SLUG.get(rule.capability);
    if (!capability) continue;
    return {
      capability,
      intent: rule.intent,
      matchedPattern: rule.pattern,
      dependencies: capability.dependsOn
        .map((slug) => NOKB_CAPABILITY_BY_SLUG.get(slug))
        .filter((c): c is NokbCapability => Boolean(c)),
    };
  }
  return null;
}

/** A capacidade é permitida no nível efetivo do usuário? */
export function capabilityAllowedAtLevel(capability: NokbCapability, level: AssistantLevel): boolean {
  const min = ASSISTANT_LEVEL_RANK[capability.minLevel];
  const max = ASSISTANT_LEVEL_RANK[capability.maxLevel ?? "plus"];
  const current = ASSISTANT_LEVEL_RANK[level];
  return current >= min && current <= max;
}

/** MATRIZ DE CAPACIDADES consultada em execução. */
export type NokbMatrixRow = {
  capability: string;
  minimumLevel: AssistantLevel;
  maximumLevel: AssistantLevel;
  tools: string[];
  requiresPermission: boolean;
  dependencies: string[];
  supportsAutomation: boolean;
  supportsBackground: boolean;
  supportsMultistep: boolean;
};

export function capabilityMatrix(): NokbMatrixRow[] {
  return NOKB_CAPABILITIES.map((c) => ({
    capability: c.slug,
    minimumLevel: c.minLevel,
    maximumLevel: c.maxLevel ?? "plus",
    tools: c.tools.map((t) => t.slug),
    requiresPermission: Boolean(c.requiresPermission),
    dependencies: c.dependsOn,
    supportsAutomation: Boolean(c.supportsAutomation),
    supportsBackground: Boolean(c.supportsBackground),
    supportsMultistep: Boolean(c.supportsMultistep),
  }));
}

export function matrixRow(slug: string): NokbMatrixRow | null {
  return capabilityMatrix().find((r) => r.capability === slug) ?? null;
}

/**
 * Bloco operacional injetado no prompt: só o playbook da capacidade
 * identificada (recuperação contextual, nunca o banco inteiro).
 */
export function playbookPromptBlock(capability: NokbCapability, level: AssistantLevel): string {
  const steps = capability.steps
    .map(
      (s, i) =>
        `${i + 1}. ${s.name} — objetivo: ${s.objective} | instrução: ${s.instruction} | entrada: ${s.input} | saída: ${s.output}` +
        `${s.tool ? ` | ferramenta: ${s.tool}` : ""}${s.condition ? ` | condição: ${s.condition}` : ""} | validação: ${s.validation} | se falhar: ${s.recovery}`,
    )
    .join("\n");
  const inputs = capability.inputs.map((i) => `${i.name}${i.required ? " (obrigatório)" : ""}`).join(", ");
  return `PLAYBOOK OPERACIONAL — ${capability.name.toUpperCase()} (${capability.slug})
O QUE É: ${capability.description}
OBJETIVO: ${capability.objective}
QUANDO USAR: ${capability.whenToUse}
QUANDO NÃO USAR: ${capability.whenNotToUse}
PRÉ-CONDIÇÕES: ${capability.preconditions}
ENTRADAS: ${inputs || "nenhuma"}
SAÍDA ESPERADA: ${capability.outputs.map((o) => `${o.name} (${o.kind}) — ${o.description}`).join("; ")}
FERRAMENTAS: ${capability.tools.map((t) => `${t.slug} (${t.purpose})`).join("; ") || "nenhuma"}
DEPENDÊNCIAS: ${capability.dependsOn.join(", ") || "nenhuma"}
NÍVEL MÍNIMO: ${capability.minLevel} (nível efetivo do usuário: ${level})
ETAPAS OBRIGATÓRIAS:
${steps}
REGRAS:
${capability.rules.map((r) => `- [${r.type}] ${r.statement}`).join("\n")}
VALIDAÇÕES ANTES DE ENTREGAR:
${capability.validations.map((v) => `- ${v.code}: ${v.question} (${v.method})`).join("\n")}
CONTRAEXEMPLOS (nunca entregar assim):
${capability.counterexamples.map((c) => `- pedido "${c.input}" → resposta inválida "${c.wrong}" (${c.reason})`).join("\n")}
ESTADOS PERMITIDOS: PLANEJADO, EM_EXECUCAO, CONCLUIDO, FALHOU, BLOQUEADO, AGUARDANDO_DADOS. Nunca afirme conclusão sem execução real validada.`;
}

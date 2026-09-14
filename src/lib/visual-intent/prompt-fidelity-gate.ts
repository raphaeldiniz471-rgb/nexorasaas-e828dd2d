/**
 * NEXORA — QUALITY GATE DE FIDELIDADE (PROMPT → RENDER).
 *
 * Valida o HTML gerado contra o PLANO de intenção. Reprovação NÃO pede
 * confirmação: gera diretiva de correção e o gate existente reexecuta a
 * geração automaticamente.
 */
import type { QualityIssue, QualityReport } from "../quality-gate.server";
import { auditConstraintViolations } from "./constraint-priority";
import { requirementGraph } from "../nexora-engine/requirement-graph";
import type { VisualGenerationPlan } from "./types";

const strip = (html: string) =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");

function countSections(html: string): number {
  return (html.match(/<section\b/gi) ?? []).length;
}

function hasDarkSurface(html: string): boolean {
  return /background(?:-color)?\s*:\s*(#0|#1|rgb\(\s*(?:[0-2]?\d)\b|black)/i.test(html) || /class="[^"]*bg-(?:black|neutral-9|zinc-9|slate-9)/i.test(html);
}

/** Auditoria de fidelidade: 0..100 + issues acionáveis. */
export function auditPromptFidelity(html: string, plan: VisualGenerationPlan): QualityReport {
  const issues: QualityIssue[] = [];
  if (!html) return { score: 0, passed: false, issues: [{ code: "no_html", message: "HTML ausente", weight: 100 }] };

  const lower = html.toLowerCase();
  const text = strip(html).toLowerCase();
  const { interpretation: intent, direction, architecture } = plan;

  // 1) Cor pedida precisa existir no CSS final (explícito = FAIL).
  const missingColors = intent.colors.requested.filter((c) => !lower.includes(c.toLowerCase()));
  if (missingColors.length) {
    issues.push({
      code: "color_intent_lost",
      message: `Paleta pedida ausente (${missingColors.join(", ")}) — aplique como cor real do site`,
      weight: 32,
    });
  }

  // 2) Modo de fundo explícito.
  if (intent.colors.explicitBackground === "dark" && !hasDarkSurface(html))
    issues.push({ code: "background_mode_lost", message: "Usuário pediu fundo escuro e o site saiu claro", weight: 20 });
  if (intent.colors.explicitBackground === "light" && hasDarkSurface(html))
    issues.push({ code: "background_mode_lost", message: "Usuário pediu fundo claro e o site saiu escuro", weight: 20 });

  // 3) Constraints explícitos.
  const cardsRendered = /class="[^"]*\bcard\b|data-card|border-radius\s*:\s*1[0-9]px/i.test(html);
  const violations = auditConstraintViolations(intent, {
    cards: cardsRendered,
    motion: /transition|@keyframes|animate/i.test(html) ? "expressive" : "none",
    mode: hasDarkSurface(html) ? "dark" : "light",
    images: /<img\b/i.test(html),
    accent: /linear-gradient/i.test(html) ? "gradient" : "solid",
    pricing: /(pre[çc]o|plano|pricing|r\$)/i.test(text),
  });
  for (const v of violations) issues.push({ code: "constraint_violation", message: `Pedido explícito desrespeitado: ${v}`, weight: 25 });

  // 4) Seções EXPLÍCITAS do cliente = FAIL. Contagem planejada interna = WARNING.
  const graph = requirementGraph();
  if (graph) {
    const missingSections = graph.requestedSections.filter((kind) => !new RegExp(kind.replace(/_/g, "[ -]?"), "i").test(text));
    if (missingSections.length)
      issues.push({
        code: "requested_section_missing",
        message: `Seções pedidas pelo cliente ausentes: ${missingSections.join(", ")}`,
        weight: Math.min(45, 15 * missingSections.length),
      });
  }
  const rendered = countSections(html);
  const planned = architecture.sectionCount;
  if (rendered < Math.max(3, Math.ceil(planned * 0.6)))
    issues.push({
      code: "structure_underdelivered",
      message: `Estrutura planejada tinha ${planned} blocos e o HTML entregou ${rendered}`,
      weight: 8,
    });
  if (intent.density === "ultra-low" && rendered > planned + 3)
    issues.push({ code: "density_violation", message: "Usuário pediu respiro/minimalismo e o site ficou denso", weight: 12 });

  // 5) Funcionalidades declaradas devem aparecer.
  const FEATURE_MARK: Record<string, RegExp> = {
    agendamento: /(agend|hor[áa]rio|booking)/i,
    reserva: /(reserv)/i,
    catalogo: /(cat[áa]logo|produto|card[áa]pio|menu)/i,
    checkout: /(comprar|checkout|assinar)/i,
    galeria: /(galeria|portf[óo]lio|<img)/i,
    formulario: /(<form|contato|or[çc]amento)/i,
    whatsapp: /(whatsapp|wa\.me)/i,
    blog: /(blog|artigo)/i,
    depoimentos: /(depoimento|blockquote|avalia)/i,
    precos: /(pre[çc]o|plano|r\$)/i,
    faq: /(faq|d[úu]vida|pergunta)/i,
    equipe: /(equipe|time|quem somos)/i,
    mapa: /(mapa|endere[çc]o|localiza)/i,
    video: /(<video|youtube|iframe)/i,
  };
  const lostFeatures = intent.features.filter((f) => FEATURE_MARK[f] && !FEATURE_MARK[f].test(html));
  if (lostFeatures.length)
    issues.push({
      code: "feature_intent_lost",
      message: `Funcionalidades pedidas ausentes: ${lostFeatures.join(", ")}`,
      weight: Math.min(30, 10 * lostFeatures.length),
    });

  // 6) Motion.
  if (direction.motion === "none" && /@keyframes|animation\s*:/i.test(html))
    issues.push({ code: "motion_violation", message: "Usuário recusou animações e o HTML tem animação", weight: 15 });

  // 7) Tipografia pedida.
  if (intent.typography.requested && !lower.includes(intent.typography.requested.toLowerCase().slice(0, 6)))
    issues.push({ code: "typography_intent_lost", message: `Fonte pedida (${intent.typography.requested}) não aplicada`, weight: 25 });

  const score = Math.max(0, 100 - issues.reduce((a, i) => a + i.weight, 0));
  return { score, passed: score >= 70, issues };
}

/** Combina fidelidade com um relatório técnico já existente. */
export function mergeReports(a: QualityReport, b: QualityReport): QualityReport {
  const issues = [...a.issues, ...b.issues];
  const score = Math.min(a.score, b.score);
  return { score, passed: score >= 70, issues };
}

/** Diretiva autônoma de correção (sem confirmação do usuário). */
export function fidelityRepairDirective(report: QualityReport, plan: VisualGenerationPlan): string {
  if (report.passed) return "";
  return [
    "CORREÇÃO OBRIGATÓRIA DE FIDELIDADE AO PROMPT (a entrega anterior traiu o pedido):",
    ...report.issues.map((i) => `- ${i.message}`),
    `Reafirme: linguagem visual "${plan.direction.visualLanguage}", abertura "${plan.architecture.opening}", modo de cor "${plan.direction.colors.mode}", cards=${plan.architecture.cardsAllowed}, motion=${plan.direction.motion}.`,
  ].join("\n");
}

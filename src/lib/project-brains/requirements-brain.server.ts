/**
 * NEXORA — REQUIREMENTS BRAIN (bloco 3) e REQUIREMENTS SYSTEM (bloco 19).
 *
 * Reutiliza o motor determinístico já existente (`requirement-extraction.server`)
 * e o transforma em requisitos persistidos + tarefas estruturadas.
 */
import { extractRequirements } from "../requirement-extraction.server";
import { report, type BrainReport, type Db, type Finding, type TaskLayer } from "./types";

export type StructuredRequirement = {
  title: string;
  objective: string;
  features: string[];
  rules: string[];
  dependencies: string[];
  acceptanceCriteria: string[];
  risks: string[];
};

const RISK_HINTS: { re: RegExp; risk: string }[] = [
  { re: /\b(pagamento|checkout|stripe|cobran|assinatura)\b/i, risk: "Fluxo financeiro: exige validação de segurança e idempotência." },
  { re: /\b(login|auth|senha|conta|usuári)\b/i, risk: "Autenticação: alterações podem afetar sessões existentes." },
  { re: /\b(banco|tabela|migration|schema|dados)\b/i, risk: "Mudança de dados: risco de migração destrutiva." },
  { re: /\b(integra|webhook|api externa)\b/i, risk: "Dependência externa: exige teste de conectividade e retry." },
];

/** REQUIREMENTS BRAIN — transforma um pedido livre em requisito estruturado. */
export function structureRequirement(prompt: string): BrainReport<StructuredRequirement> {
  const clean = prompt.trim();
  const findings: Finding[] = [];
  if (clean.length < 8) {
    findings.push({ level: "warning", code: "PROMPT_TOO_SHORT", message: "Pedido curto demais para inferir requisitos completos." });
  }

  const extraction = extractRequirements(clean) as any;
  const list: any[] = Array.isArray(extraction?.requirements) ? extraction.requirements : [];

  const features = list
    .filter((r) => r.polarity !== "negative")
    .map((r) => String(r.description ?? r.text ?? r.value ?? "").trim())
    .filter(Boolean);

  const rules = list
    .filter((r) => r.polarity === "negative")
    .map((r) => `NÃO: ${String(r.description ?? r.text ?? r.value ?? "").trim()}`)
    .filter((s) => s !== "NÃO: ");

  const risks = RISK_HINTS.filter((h) => h.re.test(clean)).map((h) => h.risk);

  const acceptanceCriteria = features.length
    ? features.map((f) => `Entregue e verificável: ${f}`)
    : ["O pedido do usuário está atendido e verificável no preview."];

  const dependencies = inferLayers(clean).map((l) => `camada:${l}`);

  const structured: StructuredRequirement = {
    title: clean.slice(0, 120),
    objective: (extraction?.objective as string) || clean,
    features,
    rules,
    dependencies,
    acceptanceCriteria,
    risks,
  };

  if (!features.length) {
    findings.push({ level: "warning", code: "NO_EXPLICIT_FEATURES", message: "Nenhuma funcionalidade explícita detectada no pedido." });
  }

  return report("requirements", structured, findings, features.length ? [] : ["features"]);
}

/** Detecta camadas realmente tocadas pelo pedido (base do grafo de dependências). */
export function inferLayers(prompt: string): TaskLayer[] {
  const p = prompt.toLowerCase();
  const layers = new Set<TaskLayer>();
  if (/\b(tabela|banco|dados|schema|migration|rls|coluna)\b/.test(p)) layers.add("database");
  if (/\b(api|endpoint|webhook|servi[çc]o|regra de neg[óo]cio|valida[çc][ãa]o|backend)\b/.test(p)) layers.add("backend");
  if (/\b(p[áa]gina|tela|bot[ãa]o|cor|layout|componente|formul[áa]rio|texto|se[çc][ãa]o|frontend|design)\b/.test(p)) layers.add("frontend");
  if (/\b(publicar|deploy|dom[íi]nio|produ[çc][ãa]o)\b/.test(p)) layers.add("deploy");
  if (!layers.size) layers.add("frontend");
  layers.add("testing");
  return [...layers];
}

/** REQUIREMENTS SYSTEM — persiste o requisito e devolve o registro real. */
export async function persistRequirement(
  db: Db,
  userId: string,
  input: { projectId: string; prompt: string },
) {
  const structured = structureRequirement(input.prompt);
  const { data, error } = await db
    .from("project_requirements")
    .insert({
      project_id: input.projectId,
      user_id: userId,
      title: structured.data.title,
      objective: structured.data.objective,
      features: structured.data.features,
      rules: structured.data.rules,
      dependencies: structured.data.dependencies,
      acceptance_criteria: structured.data.acceptanceCriteria,
      risks: structured.data.risks,
      source_prompt: input.prompt,
      status: "ready",
    })
    .select()
    .single();
  if (error) throw error;
  return { requirement: data, analysis: structured };
}

export const RequirementsBrain = { structureRequirement, inferLayers, persistRequirement };

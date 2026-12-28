/**
 * Auditoria do NOKB: confere tabelas, dados, relações, níveis, políticas e
 * cobertura de playbooks. Sai com código 1 quando encontra lacuna.
 *
 *   bun run scripts/nokb-audit.ts
 */
import { createClient } from "@supabase/supabase-js";
import { NOKB_CAPABILITIES } from "../src/lib/assistant/nokb/catalog";
import { NOKB_DECISION_RULES, NOKB_ERRORS, NOKB_POLICIES, NOKB_TOOLS } from "../src/lib/assistant/nokb/library";

const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

const problems: string[] = [];
const ok: string[] = [];

async function count(table: string): Promise<number> {
  const { count: n, error } = await db.from(table).select("*", { count: "exact", head: true });
  if (error) {
    problems.push(`tabela ${table} inacessível: ${error.message}`);
    return -1;
  }
  return n ?? 0;
}

async function main() {
  const TABLES = [
    "knowledge_domains", "capabilities", "capability_versions", "capability_steps", "capability_inputs",
    "capability_outputs", "capability_rules", "capability_validations", "capability_errors", "capability_recovery",
    "capability_dependencies", "capability_tools", "capability_examples", "capability_counterexamples",
    "capability_test_cases", "capability_level_access", "workflow_templates", "workflow_steps",
    "workflow_conditions", "tool_playbooks", "decision_rules", "execution_policies", "knowledge_relations",
    "knowledge_tags", "knowledge_sources", "knowledge_change_log", "capability_executions",
  ];
  const counts: Record<string, number> = {};
  for (const t of TABLES) counts[t] = await count(t);

  for (const [t, n] of Object.entries(counts)) {
    if (n === 0 && t !== "capability_executions") problems.push(`tabela ${t} está vazia`);
  }

  if (counts.capabilities !== NOKB_CAPABILITIES.length) problems.push(`capacidades: banco ${counts.capabilities} x catálogo ${NOKB_CAPABILITIES.length}`);
  else ok.push(`capacidades cadastradas: ${counts.capabilities}`);
  if (counts.capability_errors !== NOKB_ERRORS.length) problems.push(`erros: banco ${counts.capability_errors} x catálogo ${NOKB_ERRORS.length}`);
  if (counts.tool_playbooks !== NOKB_TOOLS.length) problems.push(`ferramentas: banco ${counts.tool_playbooks} x catálogo ${NOKB_TOOLS.length}`);
  if (counts.decision_rules !== NOKB_DECISION_RULES.length) problems.push(`regras de decisão: banco ${counts.decision_rules} x catálogo ${NOKB_DECISION_RULES.length}`);
  if (counts.execution_policies !== NOKB_POLICIES.length) problems.push(`políticas: banco ${counts.execution_policies} x catálogo ${NOKB_POLICIES.length}`);

  // Cobertura por capacidade.
  const { data: slugs } = await db.from("capabilities").select("slug");
  const dbSlugs = new Set((slugs ?? []).map((r: any) => r.slug));
  for (const c of NOKB_CAPABILITIES) if (!dbSlugs.has(c.slug)) problems.push(`capacidade ausente no banco: ${c.slug}`);

  for (const table of ["capability_steps", "capability_rules", "capability_validations", "capability_level_access", "capability_test_cases", "capability_counterexamples"]) {
    const { data } = await db.from(table).select("capability_slug");
    const covered = new Set((data ?? []).map((r: any) => r.capability_slug));
    const missing = NOKB_CAPABILITIES.filter((c) => !covered.has(c.slug)).map((c) => c.slug);
    if (missing.length) problems.push(`${table} sem registros para: ${missing.join(", ")}`);
    else ok.push(`${table} cobre todas as capacidades`);
  }

  // Dependências apontam para capacidades existentes.
  const { data: depRows } = await db.from("capability_dependencies").select("capability_slug,depends_on_slug");
  const orphans = (depRows ?? []).filter((d: any) => !dbSlugs.has(d.depends_on_slug));
  if (orphans.length) problems.push(`dependências órfãs: ${orphans.map((d: any) => `${d.capability_slug}→${d.depends_on_slug}`).join(", ")}`);
  else ok.push("todas as dependências resolvem para capacidades reais");

  // Ferramentas referenciadas existem como playbook.
  const { data: toolRows } = await db.from("capability_tools").select("tool_slug");
  const toolSlugs = new Set(NOKB_TOOLS.map((t) => t.slug));
  const unknownTools = [...new Set((toolRows ?? []).map((t: any) => t.tool_slug))].filter((s) => !toolSlugs.has(s as string));
  if (unknownTools.length) problems.push(`ferramentas sem playbook: ${unknownTools.join(", ")}`);
  else ok.push("todas as ferramentas referenciadas têm playbook");

  // Erros referenciados nas etapas existem na biblioteca.
  const { data: stepRows } = await db.from("capability_steps").select("capability_slug,error_code");
  const errorCodes = new Set(NOKB_ERRORS.map((e) => e.code));
  const unknownErrors = [...new Set((stepRows ?? []).map((s: any) => s.error_code))].filter((c) => c && !errorCodes.has(c as string));
  if (unknownErrors.length) problems.push(`erros sem definição: ${unknownErrors.join(", ")}`);
  else ok.push("todos os erros das etapas têm definição e recuperação");

  // Níveis: médio e plus precisam cobrir o que a especificação exige.
  const { data: access } = await db.from("capability_level_access").select("capability_slug,level,allowed");
  const allowedAt = (level: string) => new Set((access ?? []).filter((a: any) => a.level === level && a.allowed).map((a: any) => a.capability_slug));
  const medium = allowedAt("medium");
  const plus = allowedAt("plus");
  for (const slug of ["criar_apostila", "criar_pdf", "criar_documento", "criar_plano_estudos", "criar_aula", "criar_exercicios", "analisar_arquivo", "criar_tarefa", "criar_automacao_simples"]) {
    if (!medium.has(slug)) problems.push(`nível médio sem acesso a ${slug}`);
  }
  for (const slug of ["criar_automacao_complexa", "criar_workflow", "agente_autonomo", "executar_workflow", "utilizar_api", "utilizar_webhook", "monitorar_workflow", "recuperar_automacao"]) {
    if (!plus.has(slug)) problems.push(`nível plus sem acesso a ${slug}`);
  }
  if (!problems.some((p) => p.startsWith("nível"))) ok.push("matriz de níveis (médio e plus) completa");

  console.log("=== NOKB AUDIT ===");
  console.log(JSON.stringify(counts, null, 2));
  ok.forEach((o) => console.log(`OK  ${o}`));
  problems.forEach((p) => console.log(`FALTA  ${p}`));
  console.log(problems.length === 0 ? "AUDITORIA APROVADA" : `AUDITORIA REPROVADA (${problems.length} itens)`);
  if (problems.length) process.exit(1);
}

main().catch((err) => {
  console.error("AUDITORIA FALHOU:", err.message);
  process.exit(1);
});

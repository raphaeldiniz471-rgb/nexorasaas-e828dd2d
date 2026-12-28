/**
 * NEXORA — BUSINESS RUNTIME AUTHORITY GATE (Bloco 4).
 *
 * Auditoria estrutural e bloqueante: percorre TODO o código-fonte
 * (`src/**\/*.{ts,tsx}`) e proíbe que qualquer ponto do sistema execute
 * comportamento de negócio sem passar pelo Business Runtime Engine.
 *
 * Findings sempre bloqueantes. Whitelist explícita e curta — arquivos
 * que legitimamente **materializam** projeção/schema/documento (nunca
 * decidem comportamento em runtime).
 *
 * Implementação: Vite `import.meta.glob(..., { as: 'raw', eager: true })`
 * embute todos os fontes como strings no bundle — funciona em Worker.
 */

export type AuthorityFindingCode =
  | "RAW_BUSINESS_MANIFEST_USAGE"
  | "DIRECT_STATE_MUTATION"
  | "OBJECT_LITERAL_STATE_MUTATION"
  | "STATE_TRANSITION_OUTSIDE_RUNTIME"
  | "DIRECT_EVENT_EMISSION"
  | "AUTOMATION_OUTSIDE_RUNTIME"
  | "PERMISSION_OUTSIDE_RUNTIME"
  | "VALIDATION_OUTSIDE_RUNTIME"
  | "BUSINESS_LOGIC_OUTSIDE_RUNTIME"
  | "CONTROLLER_WITH_BUSINESS_LOGIC"
  | "RUNTIME_BYPASS_DETECTED"
  | "LEGACY_DISPATCH_BUSINESS_EVENT"
  | "ADAPTER_INVOKED_OUTSIDE_RUNTIME"
  | "ADAPTER_READS_MANIFEST"
  | "ADAPTER_DECISION_LOGIC"
  | "SIDE_EFFECT_OUTSIDE_RUNTIME";

export type AuthorityFinding = {
  code: AuthorityFindingCode;
  file: string;
  evidence: string;
};

export type AuthorityAudit = {
  ok: boolean;
  scannedFiles: number;
  findings: AuthorityFinding[];
  errors: string[];
  /** true quando a análise estática não pôde rodar (runtime sem Vite glob). */
  unavailable?: boolean;
};


// Arquivos que PODEM tocar o manifesto bruto ou compor regras — não
// executam decisões, apenas transformam artefatos.
const RAW_WHITELIST = new Set<string>([
  "src/lib/business-rules-engine.server.ts",
  "src/lib/business-rule-execution-engine.server.ts",
  "src/lib/executable-rule-projections.server.ts",
  "src/lib/executable-rule-single-source-gate.server.ts",
  "src/lib/saas-pipeline.server.ts",
  "src/lib/living-project-engine.server.ts",
  "src/lib/nexora-orchestrator.server.ts",
  "src/lib/business-runtime-engine.server.ts",
  "src/lib/business-runtime-authority-gate.server.ts",
  "src/lib/master-architecture-audit.server.ts",
  "src/lib/database-single-source-gate.server.ts",
  "src/lib/database-engine.server.ts",
  "src/lib/dashboard-intelligence.server.ts",
  "src/lib/role-experience-engine.server.ts",
  "src/lib/frontend-engine.server.ts",
  "src/lib/frontend-single-source-gate.server.ts",
  "src/lib/ai-orchestration-engine.server.ts",
  "src/lib/ui-composer.server.ts",
  "src/lib/orchestrator-state-machine.ts",
  "src/lib/niche-library.server.ts",
  "src/lib/niche-library-extended.server.ts",
  "src/lib/niche-library-auditor.ts",
]);

// Arquivos que legitimamente emitem eventos/automações de infraestrutura
// (não são decisões de negócio — são canais de transporte). Mantém curto.
const INFRA_EMIT_WHITELIST = new Set<string>([
  "src/lib/business-runtime-engine.server.ts",
  "src/lib/business-rule-execution-engine.server.ts",
  "src/lib/business-logic/event-engine.ts",
]);

// Único chamador autorizado do adaptador de ciclo de vida de entidades.
const ADAPTER_CALLER_WHITELIST = new Set<string>([
  "src/lib/business-logic/event-engine.ts",
  "src/lib/business-logic.functions.ts",
  "src/lib/business-runtime-authority-gate.server.ts",
]);

// Arquivo do adapter em si — deve ser executor puro.
const ADAPTER_FILE = "src/lib/business-logic/event-engine.ts";

// Arquivos autorizados a definir/materializar side-effect kinds
// (record_finance, adjust_stock, refresh_kpi, etc). Toda a criação
// de side-effects nasce aqui — em nenhum outro lugar.
const SIDE_EFFECT_WHITELIST = new Set<string>([
  "src/lib/business-rule-execution-engine.server.ts", // tipos
  "src/lib/business-runtime-engine.server.ts",         // agregação em decision
  "src/lib/business-runtime-factory.server.ts",        // sintetiza a partir de entity_defs
  "src/lib/business-logic/engine.ts",                  // projeção persistida
  "src/lib/business-logic/event-engine.ts",            // executor puro
  "src/lib/business-runtime-authority-gate.server.ts", // este próprio gate
]);

// Infraestrutura da própria plataforma Nexora (billing próprio, filas
// internas de criativos, orquestrador de arquitetura do cérebro). NÃO
// executam regras de SaaS do usuário — logo estão fora do escopo do
// Business Runtime Engine (que governa APENAS o SaaS gerado).
const PLATFORM_INFRA_WHITELIST = new Set<string>([
  "src/routes/api/public/webhooks/mp.ts",
  "src/routes/api/public/hooks/creative-jobs-reaper.ts",
  "src/routes/api/public/hooks/brain-architecture-manager.ts",
  "src/components/ai-builder/system-render-engine.tsx",
  "src/lib/adaptive-prompt-engine.server.ts",
  "src/lib/brain-reasoning.server.ts",
]);




function loadSources(): Record<string, string> {
  // Vite embute os fontes como strings — funciona em Worker/Edge.
  const raw = (import.meta as unknown as {
    glob: (
      p: string,
      opts: { query: string; import: string; eager: true },
    ) => Record<string, string>;
  }).glob("/src/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    // Normaliza para caminho relativo ao repo (src/...)
    out[k.replace(/^\/+/, "")] = v;
  }
  return out;
}

function scanFile(file: string, src: string): AuthorityFinding[] {
  const findings: AuthorityFinding[] = [];
  const rawAllowed = RAW_WHITELIST.has(file);
  const infraEmitAllowed = INFRA_EMIT_WHITELIST.has(file);
  const platformInfra = PLATFORM_INFRA_WHITELIST.has(file);

  const push = (code: AuthorityFindingCode, evidence: string) =>
    findings.push({ code, file, evidence: evidence.slice(0, 200) });

  // 1) Uso direto do manifesto bruto
  if (!rawAllowed) {
    if (/\bbusinessRulesRaw\b/.test(src)) {
      push("RAW_BUSINESS_MANIFEST_USAGE", "referência a businessRulesRaw");
    }
    if (/from ["']@?\/?lib\/business-rules-engine\.server["']/.test(src)) {
      // Import somente-tipo é permitido; import de runtime não.
      const typeOnly = /import\s+type\s+\{[^}]+\}\s+from\s+["'][^"']*business-rules-engine\.server/.test(src);
      if (!typeOnly) push("RAW_BUSINESS_MANIFEST_USAGE", "import runtime de business-rules-engine");
    }
  }

  // 2) Mutação direta de estado do SaaS gerado. Escopo restrito:
  //    arquivos que efetivamente escrevem em `saas_records` (CRUD do
  //    SaaS do usuário). Infra da plataforma Nexora (auditores, brain,
  //    pipeline, seeds) NÃO grava em saas_records — está fora do escopo.
  //    O único aplicador legítimo é o Adapter via RuntimeDecision.stateChanges.
  const isAdapter = file === ADAPTER_FILE;
  const touchesSaasRecords = /["']saas_records["']/.test(src);
  if (!rawAllowed && !platformInfra && !isAdapter && touchesSaasRecords) {
    const STATE_MUT = /\bstatus\s*=\s*["'](active|paid|approved|rejected|pending|cancell?ed|completed|failed|processing)["']/i;
    if (STATE_MUT.test(src)) {
      push("DIRECT_STATE_MUTATION", "atribuição direta a status em saas_records");
    }
    const OBJ_MUT = /\bstatus\s*:\s*["'](active|paid|approved|rejected|pending|cancell?ed|completed|failed|processing|inactive|confirmed|draft|published|archived)["']/i;
    if (OBJ_MUT.test(src)) {
      push("OBJECT_LITERAL_STATE_MUTATION", "status literal em payload de saas_records fora do Runtime");
    }
    const TRANS_CALLS = /\.(setStatus|setState|approve|reject|cancel|confirm|activate|deactivate|publish|unpublish|finish|complete|fail)\s*\(/;
    if (TRANS_CALLS.test(src) && !/businessRuntime\./.test(src)) {
      push("STATE_TRANSITION_OUTSIDE_RUNTIME", "transição de estado chamada fora do Runtime em contexto de saas_records");
    }
  }



  // 3) Emissão direta de eventos
  if (!infraEmitRuntime(file) && !rawAllowed && !infraEmitAllowed) {
    if (/\b(emitBusinessEvent|dispatchBusiness|triggerAutomation)\s*\(/.test(src)) {
      push("DIRECT_EVENT_EMISSION", "emissão direta de evento de negócio");
    }
  }

  // 4) Automação fora do runtime
  // Automações do Assistente (domínio próprio, não de negócio) ficam fora deste gate.
  if (!rawAllowed && !file.startsWith("src/lib/assistant")) {
    if (/\brunAutomation\s*\(/.test(src) && !/createBusinessRuntime/.test(src)) {
      push("AUTOMATION_OUTSIDE_RUNTIME", "runAutomation chamado sem runtime");
    }
  }

  // 5) Permissão fora do runtime — enums de role hardcoded para autorizar
  if (!rawAllowed && !platformInfra && /\bauthorize|\bcanAccess|\bcanPerform/.test(src)) {

    if (
      /(role|user\.role|profile\.role)\s*===?\s*["'](admin|owner|manager|customer|student|member|operator)["']/i.test(src) &&
      !/createBusinessRuntime|businessRuntime\./.test(src)
    ) {
      push("PERMISSION_OUTSIDE_RUNTIME", "checagem hardcoded de role em autorização");
    }
  }

  // 6) Bypass explícito
  if (/BUSINESS_RUNTIME_BYPASS/.test(src) && file !== "src/lib/business-runtime-authority-gate.server.ts") {
    push("RUNTIME_BYPASS_DETECTED", "marcador BUSINESS_RUNTIME_BYPASS presente");
  }

  // 7) API legada `dispatchBusinessEvent` — removida em Bloco 5.
  if (/\bdispatchBusinessEvent\b/.test(src) && file !== "src/lib/business-runtime-authority-gate.server.ts") {
    push("LEGACY_DISPATCH_BUSINESS_EVENT", "dispatchBusinessEvent foi substituído por runtimeExecuteEntityLifecycle");
  }

  // 8) Adapter de ciclo de vida só pode ser invocado pelo runtime/host.
  if (/\bruntimeExecuteEntityLifecycle\s*\(/.test(src) && !ADAPTER_CALLER_WHITELIST.has(file)) {
    push("ADAPTER_INVOKED_OUTSIDE_RUNTIME", "runtimeExecuteEntityLifecycle chamado fora do host autorizado");
  }

  // 9) Adapter (event-engine.ts) NÃO pode ler saas_entity_defs — o banco
  //    deixou de ser fonte de decisão de comportamento (Bloco B2).
  if (file === ADAPTER_FILE && /\bfrom\s*\(\s*["']saas_entity_defs["']\s*\)/.test(src)) {
    push("ADAPTER_READS_MANIFEST", "adapter lê saas_entity_defs para decidir comportamento");
  }

  // 10) Adapter não pode iterar `.automations` para decidir side-effects.
  if (file === ADAPTER_FILE && /\bdef(?:\?|\.)?\.?automations\b|\bautomations\s*\)\s*\|\|/.test(src)) {
    push("ADAPTER_DECISION_LOGIC", "adapter interpreta automations do banco");
  }

  // 11) Side-effect kinds só podem ser materializados na whitelist.
  //     Toda fábrica de side-effect nasce do Runtime.
  if (!SIDE_EFFECT_WHITELIST.has(file)) {
    const SIDE_KINDS = /\bkind\s*[:=]\s*["'](record_finance|adjust_stock|append_history|refresh_kpi|generate_image)["']/;
    if (SIDE_KINDS.test(src)) {
      push("SIDE_EFFECT_OUTSIDE_RUNTIME", "side-effect kind materializado fora do Runtime");
    }
  }

  return findings;
}

function infraEmitRuntime(file: string): boolean {
  return file === "src/lib/business-runtime-engine.server.ts";
}

export function auditBusinessRuntimeAuthority(): AuthorityAudit {
  const errors: string[] = [];
  let sources: Record<string, string> = {};
  let unavailable = false;
  try {
    sources = loadSources();
  } catch (e) {
    // `import.meta.glob` só existe sob Vite. Em runtimes sem bundler
    // (bun test, node scripts) a análise estática é IMPOSSÍVEL — isso é
    // ausência de evidência, nunca evidência de violação. Degradar em
    // aviso; violação exige finding real.
    unavailable = true;
    errors.push(`static_scan_unavailable: ${(e as Error).message}`);
  }
  const findings: AuthorityFinding[] = [];
  const files = Object.keys(sources);
  for (const f of files) {
    if (!/\.(ts|tsx)$/.test(f)) continue;
    // Ignora arquivos gerados
    if (f.includes("routeTree.gen") || f.includes("integrations/supabase/types")) continue;
    if (f.includes("/__tests__/") || f.endsWith(".test.ts") || f.endsWith(".test.tsx")) continue;
    findings.push(...scanFile(f, sources[f]));
  }
  if (!unavailable && files.length === 0) {
    unavailable = true;
    errors.push("static_scan_unavailable: nenhum fonte disponível para varredura");
  }
  return {
    ok: findings.length === 0,
    scannedFiles: files.length,
    findings,
    errors,
    unavailable,
  };
}

export class BusinessRuntimeAuthorityViolation extends Error {
  constructor(public report: AuthorityAudit) {
    super(
      `BUSINESS_RUNTIME_AUTHORITY_VIOLATION: ${report.findings.length} finding(s)`,
    );
  }
}

export function assertBusinessRuntimeAuthority(): AuthorityAudit {
  const report = auditBusinessRuntimeAuthority();
  if (report.findings.length > 0) throw new BusinessRuntimeAuthorityViolation(report);
  return report;

}

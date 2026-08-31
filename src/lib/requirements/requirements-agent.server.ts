/**
 * NEXORA — REQUIREMENTS AGENT V1.
 *
 * PROMPT → INTENT → REQUIREMENTS AGENT → APPLICATION SPEC → CONTRACT → ...
 *
 * O LLM é usado onde raciocínio semântico agrega valor (descoberta de conceitos,
 * atores e fluxos). A saída do modelo NUNCA é autoridade final: passa por
 * schema validation, normalização, sanitização e validadores determinísticos.
 * Falha do LLM cai para o analisador determinístico — nunca quebra o pipeline.
 */
import { analyzePrompt, normalizeText } from "./requirements-analyzer";
import { normalizeRequirementsContract } from "./requirements-normalizer.server";
import { validateRequirementsContract, type ValidationReport } from "./requirements-validator.server";
import { applyConfidenceEngine } from "./requirements-confidence.server";
import { recordRequirementsMetrics } from "./requirements-metrics.server";
import type { Confidence, RequirementsContract } from "./contract";

export type RequirementsAgentOptions = {
  traceId?: string;
  useLlm?: boolean;
  model?: string;
  timeoutMs?: number;
  /** Contrato anterior para regeneração incremental. */
  previous?: RequirementsContract | null;
};

export type RequirementsAgentResult = {
  contract: RequirementsContract;
  validation: ValidationReport;
  engine: RequirementsContract["metadata"]["engine"];
  llmError?: string;
};

const MODEL = "google/gemini-3.7-flash";

type LlmDraft = {
  productName?: string;
  businessDomain?: string;
  primaryGoal?: string;
  entities?: { name?: string; description?: string; fields?: { name?: string; type?: string; required?: boolean }[]; lifecycle?: string[] }[];
  roles?: string[];
  workflows?: { name?: string; actor?: string; steps?: string[] }[];
  businessRules?: { description?: string; enforcementLayer?: string; severity?: string }[];
  integrations?: string[];
  excluded?: string[];
};

/** Sanitiza qualquer texto vindo do modelo/usuário: dados, nunca código. */
function sanitize(value: unknown, max = 300): string {
  return String(value ?? "")
    .replace(/[`$;]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function safeIdent(value: unknown): string | null {
  const s = normalizeText(String(value ?? "")).replace(/[\s-]+/g, "_").replace(/[^a-z0-9_]/g, "");
  return /^[a-z][a-z0-9_]{1,40}$/.test(s) ? s : null;
}

async function callLlm(prompt: string, model: string, timeoutMs: number): Promise<LlmDraft> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("LOVABLE_API_KEY ausente");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content:
              "Você é um analista de requisitos de software. Responda APENAS JSON válido com o formato " +
              '{"productName":string,"businessDomain":string,"primaryGoal":string,"entities":[{"name":snake_case_plural,"description":string,"fields":[{"name":snake_case,"type":"text|integer|numeric|boolean|date|timestamptz|ref:tabela","required":boolean}],"lifecycle":[string]}],"roles":[string],"workflows":[{"name":string,"actor":string,"steps":[string]}],"businessRules":[{"description":string,"severity":"CRITICAL|HIGH|MEDIUM|LOW","enforcementLayer":"DATABASE|BACKEND|FRONTEND|DATABASE_AND_BACKEND"}],"integrations":[string],"excluded":[string]}. ' +
              "Descubra o produto pelo que foi pedido; não use templates por nicho. Nunca invente integrações ou features negadas pelo usuário. Sem SQL, sem código.",
          },
          { role: "user", content: prompt.slice(0, 4000) },
        ],
      }),
    });
    if (!res.ok) throw new Error(`gateway ${res.status}`);
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = json.choices?.[0]?.message?.content ?? "";
    const start = content.indexOf("{");
    const end = content.lastIndexOf("}");
    if (start < 0 || end <= start) throw new Error("resposta sem JSON");
    return JSON.parse(content.slice(start, end + 1)) as LlmDraft;
  } finally {
    clearTimeout(timer);
  }
}

/** Funde a leitura semântica do LLM no contrato determinístico (base confiável). */
export function mergeLlmDraft(base: RequirementsContract, draft: LlmDraft, prompt: string): RequirementsContract {
  const contract: RequirementsContract = structuredClone(base);
  const known = new Set(contract.entities.map((e) => e.name));
  let seq = contract.requirements.length;
  const newReq = (kind: Parameters<typeof Object>[0] extends never ? never : RequirementsContract["requirements"][number]["kind"], statement: string, confidence: Confidence) => {
    const id = `REQ-${String(++seq).padStart(3, "0")}`;
    contract.requirements.push({ id, kind, statement, confidence, sourceTrace: { source: "llm_inference", evidence: prompt.slice(0, 160), extractionType: "inferred" } });
    return id;
  };

  if (draft.productName) contract.product.productName = sanitize(draft.productName, 60);
  if (draft.businessDomain) contract.product.businessDomain = sanitize(draft.businessDomain, 60);
  if (draft.primaryGoal) contract.product.primaryGoal = sanitize(draft.primaryGoal, 200);

  const excluded = new Set([...contract.excluded, ...(draft.excluded ?? []).map((x) => normalizeText(sanitize(x, 60)))]);
  contract.excluded = [...excluded];

  for (const e of draft.entities ?? []) {
    const name = safeIdent(e.name);
    if (!name || known.has(name)) continue;
    if ([...excluded].some((x) => x && name.includes(normalizeText(x).slice(0, 6)))) continue;
    const reqId = newReq("entity", `Entidade ${name} identificada pela análise semântica do pedido.`, "MEDIUM");
    const fields = (e.fields ?? [])
      .map((f) => ({ name: safeIdent(f.name), type: sanitize(f.type ?? "text", 30), required: Boolean(f.required) }))
      .filter((f): f is { name: string; type: string; required: boolean } => Boolean(f.name))
      .map((f) => ({
        name: f.name,
        type: /^(text|integer|numeric|boolean|date|timestamptz)$/.test(f.type) || (f.type.startsWith("ref:") && known.has(f.type.slice(4))) ? f.type : "text",
        required: f.required,
        unique: false,
        justification: reqId,
      }));
    if (!fields.length) continue;
    contract.entities.push({
      name,
      description: sanitize(e.description ?? `Entidade ${name}`, 160),
      fields,
      requiredFields: fields.filter((f) => f.required).map((f) => f.name),
      optionalFields: fields.filter((f) => !f.required).map((f) => f.name),
      uniqueFields: [],
      relationships: fields.filter((f) => f.type.startsWith("ref:")).map((f) => f.type.slice(4)),
      constraints: [],
      lifecycle: (e.lifecycle ?? []).map((s) => safeIdent(s)).filter((s): s is string => Boolean(s)),
      confidence: "MEDIUM",
      requirementId: reqId,
      sourceTrace: { source: "llm_inference", evidence: prompt.slice(0, 160), extractionType: "inferred" },
    });
    known.add(name);
  }

  for (const r of draft.businessRules ?? []) {
    const description = sanitize(r.description, 240);
    if (!description || contract.businessRules.some((x) => x.description === description)) continue;
    type Layer = RequirementsContract["businessRules"][number]["enforcementLayer"];
    type Severity = RequirementsContract["businessRules"][number]["severity"];
    const layer: Layer = (["DATABASE", "BACKEND", "FRONTEND", "DATABASE_AND_BACKEND"] as string[]).includes(String(r.enforcementLayer)) ? (r.enforcementLayer as Layer) : "BACKEND";
    const severity: Severity = (["CRITICAL", "HIGH", "MEDIUM", "LOW"] as string[]).includes(String(r.severity)) ? (r.severity as Severity) : "MEDIUM";
    contract.businessRules.push({
      ruleId: `RULE-${contract.businessRules.length + 1}`,
      description,
      trigger: "operação relacionada",
      conditions: [],
      action: "aplicar regra no servidor",
      // Regra crítica nunca fica só no frontend.
      severity,
      enforcementLayer: severity === "CRITICAL" && layer === "FRONTEND" ? "DATABASE_AND_BACKEND" : layer,
      entities: contract.entities.filter((e) => description.toLowerCase().includes(e.name.slice(0, 5))).map((e) => e.name),
      requirementId: newReq("rule", description, "MEDIUM"),
    });
  }

  for (const w of draft.workflows ?? []) {
    const name = sanitize(w.name, 60).replace(/\s+/g, "");
    if (!name || contract.workflows.some((x) => x.name === name)) continue;
    contract.workflows.push({
      id: `WF-${contract.workflows.length + 1}`,
      name,
      trigger: "solicitado no pedido do usuário",
      actor: safeIdent(w.actor) ?? contract.users[0] ?? "admin",
      steps: (w.steps ?? []).map((s) => sanitize(s, 160)).filter(Boolean).slice(0, 12),
      conditions: [],
      actions: [],
      result: "fluxo concluído",
      failureStates: ["validação falhou", "permissão negada"],
      entities: contract.entities.filter((e) => name.toLowerCase().includes(e.name.slice(0, 4))).map((e) => e.name),
      confidence: "MEDIUM",
      requirementId: newReq("workflow", `Fluxo ${name}.`, "MEDIUM"),
    });
  }

  for (const provider of draft.integrations ?? []) {
    const p = safeIdent(provider);
    if (!p || contract.integrations.some((i) => i.provider === p)) continue;
    if (!normalizeText(prompt).includes(p.slice(0, 5))) continue; // nunca inventar integração
    contract.integrations.push({
      provider: p,
      purpose: "solicitada no pedido",
      required: "required",
      credentials: ["unresolved"],
      events: [],
      inputs: [],
      outputs: [],
      failureBehavior: "registrar falha sem bloquear a operação",
      requirementId: newReq("integration", `Integração ${p}.`, "MEDIUM"),
    });
  }

  contract.metadata.engine = "llm+deterministic";
  return contract;
}

/** Ponto de entrada do Requirements Agent. Nunca lança: sempre devolve contrato. */
export async function runRequirementsAgent(prompt: string, options: RequirementsAgentOptions = {}): Promise<RequirementsAgentResult> {
  const started = Date.now();
  const traceId = options.traceId ?? `req_${Date.now().toString(36)}`;
  const base = analyzePrompt(prompt, { traceId, startedAt: started });
  let contract = base;
  let llmError: string | undefined;

  const useLlm = options.useLlm ?? Boolean(process.env["LOVABLE_API_KEY"]);
  if (useLlm) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const draft = await callLlm(prompt, options.model ?? MODEL, options.timeoutMs ?? 25_000);
        const merged = mergeLlmDraft(base, draft, prompt);
        const check = validateRequirementsContract(normalizeRequirementsContract(merged));
        if (check.ok) {
          contract = merged;
          contract.metadata.model = options.model ?? MODEL;
          break;
        }
        llmError = `saída do modelo inválida: ${check.errors.slice(0, 3).join(" | ")}`;
      } catch (e) {
        llmError = (e as Error).message;
      }
    }
  }

  contract = normalizeRequirementsContract(contract);
  const withConfidence = applyConfidenceEngine(contract);
  contract = withConfidence.contract;
  contract.metadata.durationMs = Date.now() - started;

  const validation = validateRequirementsContract(contract);
  void recordRequirementsMetrics({ contract, validation, durationMs: contract.metadata.durationMs });

  return { contract, validation, engine: contract.metadata.engine, ...(llmError ? { llmError } : {}) };
}

/** Versão síncrona determinística (usada por specs, testes e caminhos sem rede). */
export function runRequirementsAgentSync(prompt: string, traceId = "req_sync"): RequirementsAgentResult {
  const base = normalizeRequirementsContract(analyzePrompt(prompt, { traceId }));
  const { contract } = applyConfidenceEngine(base);
  return { contract, validation: validateRequirementsContract(contract), engine: "deterministic" };
}

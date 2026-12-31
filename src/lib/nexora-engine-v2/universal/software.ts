/** Deterministic React source package compiled only from the validated contract; never executes model-generated arbitrary code. */
import { compileEntitySchema } from "../structure";
import type { Entity } from "../structure";
import { businessBindings, guardViolation } from "../saas/business-execution";
import { semanticSchema, validateSemantic, type SemanticPlan } from "../saas/semantic-contract";
import { guardRequirements, guardSchemaSql } from "../saas/contract-guard";
import type { GenerativeArtifacts } from "./generative-compiler";

const q = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c");
const model = (e: Entity) => `export type RecordData = { id: string; created_at?: string;\n${e.fields.map(f => `  ${q(f.name)}${f.required ? "" : "?"}: ${["number", "money", "calc"].includes(f.type) ? "number" : f.options?.length ? f.options.map(q).join(" | ") : "string"} | null;`).join("\n")}\n};\n`;

export function softwareManifest(plan: SemanticPlan) {
  return { version: "nexora.software.v1" as const, execution: "isolated_react" as const,
    modules: plan.requirements.entities.map(e => ({ id: e.slug, label: e.label, model: `modules/${e.slug}/model.ts`, repository: `modules/${e.slug}/repository.ts`, view: `modules/${e.slug}/View.tsx`, fields: e.fields.length })),
    screens: plan.semantic.screens.map(s => ({ id: s.id, module: s.entity, access: s.access, audience: s.audience ?? "client" })),
    limitations: ["Modules run only inside the isolated React frame; the app session token stays in the parent host.", "Account isolation and business enforcement remain in the existing verified app API.", "The list API returns at most 1000 records; this package never claims complete totals."] };
}

export function compileSoftwarePackage(plan: SemanticPlan, prompt: string, brand: string, projectId?: string, generative?: GenerativeArtifacts): Record<string, string> {
  if (!guardRequirements(plan.requirements).ok) throw new Error("INVALID_SOFTWARE_RULE");
  const parsed = semanticSchema.safeParse(plan.semantic);
  if (!parsed.success || validateSemantic(parsed.data, plan.requirements, prompt).length) throw new Error("INVALID_SOFTWARE_CONTRACT");
  // Names used as paths or SQL must remain canonical, regardless of owner labels.
  for (const e of plan.requirements.entities) if (!/^[a-z][a-z0-9_]{0,39}$/.test(e.slug) || new Set(e.fields.map(f => f.name)).size !== e.fields.length) throw new Error("INVALID_SOFTWARE_MODULE");
  if (projectId && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(projectId)) throw new Error("INVALID_PROJECT");
  const sql = compileEntitySchema(projectId ? `v2${projectId.replace(/-/g, "").slice(0, 10)}` : "source", plan.requirements.entities);
  if (!guardSchemaSql(sql).ok) throw new Error("INVALID_SOFTWARE_SCHEMA");
  const bindings = businessBindings(parsed.data.business, plan.requirements);
  const manifest = softwareManifest(plan);
  if (generative) {
    const allowedPaths = ["ui/AppShell.tsx", "ui/MainInterface.tsx", "ui/PublicShowcase.tsx", "ui/BentoDashboard.tsx", "ui/OperationsDrawer.tsx", "styles/generative.css"];
    const artifactFiles = Object.fromEntries(Object.entries(generative));
    if (Object.keys(artifactFiles).some(path => !allowedPaths.includes(path)) || allowedPaths.some(path => typeof artifactFiles[path] !== "string") || JSON.stringify(generative).length > 250_000) {
      throw new Error("INVALID_GENERATIVE_INTERFACE");
    }
    if (manifest.modules.some(module => module.id === "nexora_universal")) throw new Error("DUPLICATE_GENERATIVE_MODULE");
    manifest.modules.push({ id: "nexora_universal", label: "Painel do aplicativo", model: "modules/nexora_universal/model.ts", repository: "modules/nexora_universal/repository.ts", view: "modules/nexora_universal/View.tsx", fields: 0 });
    manifest.screens.push({ id: "nexora_universal", module: "nexora_universal", access: "authenticated", audience: "owner" });
  }
  const files: Record<string, string> = {
    "manifest.json": JSON.stringify(manifest, null, 2),
    ...(generative ?? {}),
    ...(generative ? {
      "modules/nexora_universal/View.tsx": `import type { Client, RecordData } from "../../data/client";
import { MainInterface } from "../../ui/MainInterface";
const allowedEntities = ${q(plan.requirements.entities.map(entity => entity.slug))};
export function View({ client }: { client: Client }) {
  const onAction = async (action: string, payload?: Record<string, unknown>) => {
    const entity = payload?.entity;
    if (typeof entity !== "string" || !allowedEntities.includes(entity)) throw new Error("Cadastro não autorizado.");
    if (action === "records.list") return client.list(entity);
    if (action === "records.put") {
      const id = payload?.id;
      const row = payload?.row;
      if (typeof id !== "string" || !row || typeof row !== "object" || Array.isArray(row)) throw new Error("Dados do registro inválidos.");
      return client.put(entity, { ...(row as Record<string, unknown>), id } as RecordData);
    }
    if (action === "records.delete") {
      const id = payload?.id;
      if (typeof id !== "string") throw new Error("Identificador do registro inválido.");
      return client.remove(entity, id);
    }
    throw new Error("Ação não disponível neste módulo.");
  };
  return <MainInterface brand={${q(brand)}} onAction={onAction} />;
}
`,
    } : {}),
    "data/schema.sql": sql,
    "rules/bindings.json": JSON.stringify(bindings, null, 2),
    "rules/check.js": `// UI-only preflight; the database is authoritative.\nexport const guards = ${q(bindings.guards)};\nconst violates = ${guardViolation.toString()};\nexport function check(entity, operation, next, previous) { return guards.filter(g => g.entity === entity && violates(g, operation, next, previous)).map(g => g.message); }\n`,
    "data/client.ts": `/** Call only the app origin with an explicit verified app-account session. No embedded tokens, browser role or user_id. */
export type RecordData = Record<string, unknown> & { id: string };
export type Session = { token: string; project: string };
export type Client = ReturnType<typeof createClient>;
export function createClient(origin: string, session: () => Session) {
  const base = new URL(origin);
  if (base.protocol !== "https:" && !(base.protocol === "http:" && base.hostname === "localhost")) throw new Error("Invalid app origin");
  async function request(body: Record<string, unknown>) {
    const s = session();
    if (!s.token || !s.project) throw new Error("Entre na conta do aplicativo.");
    const response = await fetch(new URL("/api/public/app-records", base), { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + s.token }, body: JSON.stringify({ ...body, p: s.project }), redirect: "error", cache: "no-store" });
    const result = await response.json() as { error?: string; rows?: Record<string, RecordData[]> };
    if (!response.ok || result.error) throw new Error(result.error || "Não foi possível salvar.");
    return result;
  }
  return {
    async list(entity: string) { const result = await request({ a: "list", e: [entity] }); return { rows: result.rows?.[entity] ?? [], complete: false as const }; },
    async put(entity: string, row: RecordData) { const { id, user_id: _owner, created_at: _created, ...values } = row; return request({ a: "put", e: entity, id, row: values }); },
    async remove(entity: string, id: string) { return request({ a: "del", e: entity, id }); }
  };
}
`,
    "ui/Records.tsx": `import { useState } from "react";
import type { Client, RecordData } from "../data/client";
export type Field = { name: string; label: string; type: string; required: boolean; options?: string[] };
/** Native source view for development, not a replacement of the accepted Universal composition. */
export function Records({ client, entity, title, fields }: { client: Client; entity: string; title: string; fields: Field[] }) {
  const [rows, setRows] = useState<RecordData[]>([]), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  async function run(action: () => Promise<unknown>) { if (busy) return; setBusy(true); setError(""); try { await action(); const page = await client.list(entity); setRows(page.rows); } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar."); } finally { setBusy(false); } }
  return <section><h1>{title}</h1><p>Lista limitada a 1.000 registros. Indicadores completos não disponíveis nesta versão modular.</p><button disabled={busy} onClick={() => void run(async () => {})}>Carregar registros</button>{error && <p role="alert">{error}</p>}
    <form onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget), row: RecordData = { id: crypto.randomUUID() }; for (const f of fields) { if (f.type === "calc") continue; const raw = String(data.get(f.name) ?? "").trim(); row[f.name] = raw === "" ? null : ["number", "money"].includes(f.type) ? Number(raw) : raw; } void run(() => client.put(entity, row)); }}>
      {fields.filter(f => f.type !== "calc").map(f => <label key={f.name}>{f.label}{f.options?.length ? <select name={f.name} required={f.required}><option value="">Selecione</option>{f.options.map(v => <option key={v}>{v}</option>)}</select> : <input name={f.name} required={f.required} type={["number", "money"].includes(f.type) ? "number" : f.type === "date" ? "date" : f.type === "datetime" ? "datetime-local" : f.type === "email" ? "email" : "text"} step={f.type === "number" ? "1" : "any"} />}</label>)}<button disabled={busy}>Cadastrar</button>
    </form><table><thead><tr>{fields.map(f => <th key={f.name}>{f.label}</th>)}<th>Ações</th></tr></thead><tbody>{rows.map(r => <tr key={r.id}>{fields.map(f => <td key={f.name}>{String(r[f.name] ?? "—")}</td>)}<td><button disabled={busy} onClick={() => void run(() => client.remove(entity, r.id))}>Excluir</button></td></tr>)}</tbody></table>
  </section>;
}
`,
    "README.md": `# ${brand.replace(/[\r\n]/g, " ")} — aplicativo modular

Pacote compilado a partir do contrato validado. A URL publicada executa as Views React em um iframe isolado; o host controla login e operações de dados.

- modules/: modelos tipados, repositórios e componentes React por cadastro.
- data/: esquema SQL auditado e cliente da API existente com sessão da conta do aplicativo.
- rules/: regras resolvidas e verificação prévia; o banco continua sendo a autoridade.
- manifest.json: módulos, telas, permissões e limites.

O token de sessão nunca entra no iframe. O host só encaminha operações para módulos permitidos, e a API aplica isolamento por conta e regras do banco. As Views geradas oferecem cadastros e listas básicos; composições e fluxos mais especializados podem continuar no motor Universal. A lista é limitada a 1.000 registros e não promete totais completos. Não execute schema.sql diretamente no banco da Nexora: alterações passam pelo executor autorizado. Não contém contas, registros, credenciais nem tokens.
`

  };
  for (const e of plan.requirements.entities) {
    files[`modules/${e.slug}/model.ts`] = model(e);
    files[`modules/${e.slug}/repository.ts`] = `import type { Client } from "../../data/client";\nimport type { RecordData } from "./model";\nexport const repository = (client: Client) => ({\n  list: () => client.list(${q(e.slug)}),\n  put: (row: RecordData) => client.put(${q(e.slug)}, row),\n  remove: (id: string) => client.remove(${q(e.slug)}, id)\n});\n`;
    files[`modules/${e.slug}/View.tsx`] = `import type { Client } from "../../data/client";\nimport { Records } from "../../ui/Records";\nconst fields = ${q(e.fields)};\nexport function View({ client }: { client: Client }) { return <Records client={client} entity=${q(e.slug)} title=${q(e.label)} fields={fields} />; }\n`;
  }
  if (JSON.stringify(files).length > 1_000_000) throw new Error("SOFTWARE_PACKAGE_TOO_LARGE");
  return files;
}

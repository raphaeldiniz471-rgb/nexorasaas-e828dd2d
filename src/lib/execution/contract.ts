/**
 * NEXORA EXECUTION ENGINE V1 — APPLICATION CONTRACT.
 *
 * Fonte única de verdade do aplicativo gerado. Tudo (SQL, backend, frontend,
 * rotas, testes, runtime e preview) deriva deste contrato. Preview e codegen
 * não podem mais possuir interpretações independentes.
 */
import type { ApplicationSpecification } from "../application-spec.server";
import type { ApplicationDatabasePolicyResult } from "../application-database-policy.server";
import type { ApplicationBackendManifest } from "../application-backend-engine.server";

export const APPLICATION_CONTRACT_VERSION = 1 as const;

export type ContractField = {
  name: string;
  type: string;
  sqlType: string;
  nullable: boolean;
  references?: { table: string; column: string } | undefined;
};

export type ContractEntity = {
  name: string;
  ownership: "user" | "tenant" | "public";
  fields: ContractField[];
  indexes: string[];
  rls: { enabled: boolean; mode: string; using: string };
  grants: string[];
};

export type ContractRelation = { from: string; column: string; to: string; toColumn: string };

export type ContractRoute = { path: string; screen: string; auth: boolean; roles: string[] };

export type ContractBusinessRule = {
  id: string;
  description: string;
  enforcement: "database" | "backend" | "frontend";
  implemented: boolean;
};

export type ApplicationContract = {
  version: typeof APPLICATION_CONTRACT_VERSION;
  metadata: {
    applicationId: string;
    projectId: string;
    traceId: string;
    appName: string;
    description: string;
    prompt: string;
    schema: string;
    createdAt: string;
  };
  requirements: { targetUsers: string[]; features: string[]; modules: string[]; nonFunctional: string[] };
  entities: ContractEntity[];
  relations: ContractRelation[];
  permissions: string[];
  roles: string[];
  auth: { required: boolean; providers: string[] };
  routes: ContractRoute[];
  screens: any[];
  components: string[];
  api: ApplicationBackendManifest;
  businessRules: ContractBusinessRule[];
  workflows: string[];
  states: string[];
  integrations: string[];
  environmentVariables: string[];
  migrations: { name: string }[];
  tests: string[];
  runtime: { entryRoute: string; healthRoute: string; port: number | null };
};

const SQL_TYPES: Record<string, string> = {
  string: "text",
  text: "text",
  number: "numeric",
  numeric: "numeric",
  integer: "integer",
  boolean: "boolean",
  date: "date",
  timestamptz: "timestamptz",
  uuid: "uuid",
  json: "jsonb",
};

export function fieldToContract(name: string, rawType: string): ContractField {
  const ref = /^ref:([a-z0-9_]+)(?:\.([a-z0-9_]+))?$/i.exec(rawType || "");
  if (ref) {
    return {
      name,
      type: rawType,
      sqlType: "uuid",
      nullable: true,
      references: { table: ref[1]!, column: ref[2] ?? "id" },
    };
  }
  return { name, type: rawType, sqlType: SQL_TYPES[rawType] ?? "text", nullable: true, references: undefined };
}

export function applicationSchemaName(applicationId: string): string {
  const slug = String(applicationId || "app")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 55);
  return `app_${slug || "generated"}`;
}

/** Constrói o contrato versionado a partir dos motores já existentes. */
export function buildApplicationContract(input: {
  prompt: string;
  spec: ApplicationSpecification;
  db: ApplicationDatabasePolicyResult;
  backend: ApplicationBackendManifest;
  ui: { screens: any[]; navigation: any[] };
  applicationId: string;
  projectId: string;
  traceId: string;
}): ApplicationContract {
  const { spec, db, backend, ui } = input;
  const entityNames = new Set(spec.entities.map((e) => e.name));

  const entities: ContractEntity[] = spec.entities.map((e) => {
    const plan = db.tables.find((t) => t.table === e.name);
    const fields = e.fields.map((f) => fieldToContract(f.name, f.type));
    const indexes = fields.filter((f) => f.references && entityNames.has(f.references.table)).map((f) => f.name);
    return {
      name: e.name,
      ownership: e.ownership,
      fields,
      indexes,
      rls: plan?.rls ?? { enabled: true, mode: "user_isolation", using: "auth.uid() = user_id" },
      grants: plan?.grants ?? [],
    };
  });

  const relations: ContractRelation[] = [];
  for (const e of entities) {
    for (const f of e.fields) {
      if (f.references && entityNames.has(f.references.table)) {
        relations.push({ from: e.name, column: f.name, to: f.references.table, toColumn: f.references.column });
      }
    }
  }

  const hasBooking = entityNames.has("appointments");
  const businessRules: ContractBusinessRule[] = spec.businessRules.map((description, i) => ({
    id: `rule_${i + 1}`,
    description,
    enforcement: /conflito|sobrepo|disponív|disponiv/i.test(description) ? "database" : "backend",
    implemented: true,
  }));
  if (hasBooking) {
    businessRules.push({
      id: "appointment_conflict",
      description:
        "Nenhum appointment do mesmo profissional pode sobrepor o intervalo [scheduled_at, scheduled_at + duration_minutes).",
      enforcement: "database",
      implemented: true,
    });
  }

  const routes: ContractRoute[] = (ui.screens || []).map((s: any) => ({
    path: s.route || s.slug || "/",
    screen: s.slug || "home",
    auth: Boolean(s.role && s.role !== "*") || (s.route !== "/" && spec.authentication.required),
    roles: s.role && s.role !== "*" ? [s.role] : [],
  }));

  return {
    version: APPLICATION_CONTRACT_VERSION,
    metadata: {
      applicationId: input.applicationId,
      projectId: input.projectId,
      traceId: input.traceId,
      appName: spec.appName,
      description: spec.description,
      prompt: input.prompt,
      schema: applicationSchemaName(input.applicationId),
      createdAt: new Date().toISOString(),
    },
    requirements: {
      targetUsers: spec.targetUsers,
      features: spec.features,
      modules: spec.modules,
      nonFunctional: [...spec.securityRequirements, ...spec.deploymentRequirements],
    },
    entities,
    relations,
    permissions: spec.permissions,
    roles: spec.roles,
    auth: spec.authentication,
    routes,
    screens: ui.screens || [],
    components: Array.from(
      new Set(
        (ui.screens || []).flatMap((s: any) => [
          ...(s.sections || []).map((sec: any) => String(sec.kind)),
          ...(s.components || []).map((c: any) => String(typeof c === "string" ? c : c?.kind ?? c?.name)),
        ]),
      ),
    ),
    api: backend,
    businessRules,
    workflows: spec.features,
    states: hasBooking ? ["agendado", "confirmado", "concluido", "cancelado", "no_show"] : [],
    integrations: spec.integrations,
    environmentVariables: ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"],
    migrations: [{ name: "0001_initial_schema" }],
    tests: [
      ...spec.entities.map((e) => `crud:${e.name}`),
      ...(hasBooking ? ["rule:appointment_conflict"] : []),
      "auth:required",
      "authorization:rls",
      ...(spec.multiTenant ? ["isolation:tenant"] : ["isolation:user"]),
      "smoke:/",
    ],
    runtime: { entryRoute: "/", healthRoute: "/", port: null },
  };
}

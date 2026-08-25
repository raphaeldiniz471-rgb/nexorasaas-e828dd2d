/**
 * NEXORA — RUNTIME EMITIDO (arquivos base do projeto gerado).
 *
 * Estes arquivos são código real: tipos, cliente de dados (queries/mutations),
 * sessão/auth, guards de permissão, máquina de estados (flows) e relações.
 * Os blocos gerados importam daqui — nada é placeholder.
 */
import type { GeneratedFile } from "./file-types";
import type { SemanticSystem } from "./semantic-contract";

export function emitTypes(): GeneratedFile {
  return {
    path: "src/lib/types.ts",
    language: "ts",
    content: `import type { ReactElement } from "react";

export type FieldType = "string" | "text" | "number" | "boolean" | "date" | "image" | "url" | "json" | "ref";

export type FieldSpec = {
  name: string;
  type: FieldType;
  label: string;
  required: boolean;
  ref?: string;
};

export type EntityRecord = {
  id: string;
  entity: string;
  state: string | null;
  data: Record<string, unknown>;
};

export type ActionType =
  | "create" | "update" | "delete" | "submit" | "navigate" | "open"
  | "close" | "refresh" | "transition" | "signIn" | "signOut" | "custom";

export type ActionSpec = {
  id: string;
  type: ActionType;
  label: string;
  entity?: string;
  to?: string;
  trigger?: string;
};

export type QuerySpec = {
  entity: string;
  orderBy?: string;
  limit?: number;
  params: Record<string, string>;
};

export type FormSpec = {
  entity?: string;
  fields: FieldSpec[];
  submitLabel: string;
};

export type FiltersSpec = {
  fields: string[];
  search: boolean;
};

export type SectionSpec = {
  index: number;
  kind: string;
  role: string;
  title?: string;
  entity?: string;
  items: string[];
  props: Record<string, unknown>;
  actions: ActionSpec[];
  states: string[];
  form?: FormSpec;
  query?: QuerySpec;
  filters?: FiltersSpec;
  roles: string[];
};

export type PageSpec = {
  slug: string;
  title: string;
  route: string;
  type?: string;
  module?: string;
  entity?: string;
  protected: boolean;
  roles: string[];
  sections: SectionSpec[];
};

export type BlockProps = {
  section: SectionSpec;
  page: PageSpec;
};

export type BlockComponent = (props: BlockProps) => ReactElement | null;

export function findAction(section: SectionSpec, type: ActionType): ActionSpec | undefined {
  return section.actions.find((a) => a.type === type);
}
`,
  };
}

export function emitDataClient(): GeneratedFile {
  return {
    path: "src/lib/data-client.ts",
    language: "ts",
    content: `import { useCallback, useEffect, useMemo, useState } from "react";
import type { EntityRecord, QuerySpec } from "./types";

/** Base da API de dados do sistema gerado (sobrescrevível em runtime). */
export const API_BASE: string =
  (globalThis as { NEXORA_API_BASE?: string }).NEXORA_API_BASE ?? "/api";

/** Token da sessão local — o backend exige Authorization: Bearer. */
function authHeaders(): Record<string, string> {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem("nexora.session");
    const token = raw ? (JSON.parse(raw) as { accessToken?: string }).accessToken : null;
    return token ? { authorization: "Bearer " + token } : {};
  } catch {
    return {};
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(API_BASE + path, {
    ...init,
    headers: { "content-type": "application/json", ...authHeaders(), ...(init?.headers ?? {}) },
  });
  if (!res.ok) throw new Error("REQUEST_FAILED_" + String(res.status));
  return (await res.json()) as T;
}

export function queryToSearch(query: QuerySpec, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams();
  params.set("entity", query.entity);
  if (query.orderBy) params.set("orderBy", query.orderBy);
  if (typeof query.limit === "number") params.set("limit", String(query.limit));
  for (const [k, v] of Object.entries({ ...query.params, ...extra })) {
    if (v !== "") params.set(k, v);
  }
  return "?" + params.toString();
}

export function listRecords(query: QuerySpec, extra: Record<string, string> = {}): Promise<EntityRecord[]> {
  return request<EntityRecord[]>("/records" + queryToSearch(query, extra));
}

export function createRecord(entity: string, data: Record<string, unknown>): Promise<EntityRecord> {
  return request<EntityRecord>("/records", { method: "POST", body: JSON.stringify({ entity, data }) });
}

export function updateRecord(id: string, data: Record<string, unknown>): Promise<EntityRecord> {
  return request<EntityRecord>("/records/" + id, { method: "PATCH", body: JSON.stringify({ data }) });
}

export function deleteRecord(id: string): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>("/records/" + id, { method: "DELETE" });
}

export function transitionRecord(id: string, trigger: string): Promise<EntityRecord> {
  return request<EntityRecord>("/records/" + id + "/transition", {
    method: "POST",
    body: JSON.stringify({ trigger }),
  });
}

export type QueryResult = {
  records: EntityRecord[];
  loading: boolean;
  error: string | null;
  empty: boolean;
  refresh: () => void;
};

/** Query real com loading, erro, vazio e refresh. */
export function useRecords(query: QuerySpec | undefined, extra: Record<string, string> = {}): QueryResult {
  const [records, setRecords] = useState<EntityRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(Boolean(query));
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const extraKey = useMemo(() => JSON.stringify(extra), [extra]);

  useEffect(() => {
    if (!query) {
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    setError(null);
    listRecords(query, JSON.parse(extraKey) as Record<string, string>)
      .then((rows) => {
        if (!alive) return;
        setRecords(rows);
        setLoading(false);
      })
      .catch((e: unknown) => {
        if (!alive) return;
        setError(e instanceof Error ? e.message : "ERRO_DESCONHECIDO");
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [query, extraKey, tick]);

  const refresh = useCallback(() => setTick((t) => t + 1), []);
  return { records, loading, error, empty: !loading && !error && records.length === 0, refresh };
}

export type MutationState = {
  saving: boolean;
  error: string | null;
  success: boolean;
};

export function useMutation(): MutationState & {
  run: <T>(fn: () => Promise<T>) => Promise<T | null>;
  reset: () => void;
} {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | null> => {
    setSaving(true);
    setError(null);
    setSuccess(false);
    try {
      const out = await fn();
      setSuccess(true);
      return out;
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "ERRO_DESCONHECIDO");
      return null;
    } finally {
      setSaving(false);
    }
  }, []);

  const reset = useCallback(() => {
    setError(null);
    setSuccess(false);
  }, []);

  return { saving, error, success, run, reset };
}
`,
  };
}

export function emitAuth(system: SemanticSystem): GeneratedFile {
  return {
    path: "src/lib/auth.ts",
    language: "ts",
    content: `import { useCallback, useEffect, useState } from "react";
import { API_BASE } from "./data-client";

export const AUTH_ENABLED = ${system.auth.enabled ? "true" : "false"};
export const AUTH_ROLES: readonly string[] = ${JSON.stringify(system.auth.roles)};

export type Session = { userId: string; email: string; role: string; accessToken?: string };

const STORAGE_KEY = "nexora.session";

export function readSession(): Session | null {
  if (typeof localStorage === "undefined") return null;
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<Session>;
    if (!parsed.userId || !parsed.email) return null;
    return { userId: parsed.userId, email: parsed.email, role: parsed.role ?? "user", accessToken: parsed.accessToken };
  } catch {
    return null;
  }
}

function writeSession(session: Session | null): void {
  if (typeof localStorage === "undefined") return;
  if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  else localStorage.removeItem(STORAGE_KEY);
}

export async function signIn(email: string, password: string): Promise<Session> {
  const res = await fetch(API_BASE + "/auth/sign-in", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error("SIGN_IN_FAILED");
  const session = (await res.json()) as Session;
  writeSession(session);
  notify();
  return session;
}

export async function signOut(): Promise<void> {
  await fetch(API_BASE + "/auth/sign-out", { method: "POST" }).catch(() => undefined);
  writeSession(null);
  notify();
}

const listeners = new Set<() => void>();
function notify(): void {
  for (const l of listeners) l();
}

export function useSession(): { session: Session | null; loading: boolean } {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const sync = () => setSession(readSession());
    sync();
    setLoading(false);
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);

  return { session, loading };
}

/** Proteção de rota real: retorna o destino de redirecionamento quando aplicável. */
export function useRouteGuard(isProtected: boolean, allowedRoles: readonly string[]): {
  status: "loading" | "allowed" | "unauthenticated" | "forbidden";
  redirectTo: string | null;
  session: ReturnType<typeof readSession>;
} {
  const { session, loading } = useSession();
  const [now, setNow] = useState<"loading" | "ready">("loading");
  useEffect(() => setNow("ready"), []);

  if (!isProtected || !AUTH_ENABLED) return { status: "allowed", redirectTo: null, session };
  if (loading || now === "loading") return { status: "loading", redirectTo: null, session };
  if (!session) return { status: "unauthenticated", redirectTo: "${system.pages.find((p) => p.sections.some((s) => s.role === "auth"))?.route ?? "/login"}", session };
  if (allowedRoles.length > 0 && !allowedRoles.includes(session.role)) {
    return { status: "forbidden", redirectTo: null, session };
  }
  return { status: "allowed", redirectTo: null, session };
}

export function useSignIn(): {
  submit: (email: string, password: string) => Promise<boolean>;
  loading: boolean;
  error: string | null;
} {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = useCallback(async (email: string, password: string) => {
    setLoading(true);
    setError(null);
    try {
      await signIn(email, password);
      return true;
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "SIGN_IN_FAILED");
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  return { submit, loading, error };
}
`,
  };
}

export function emitPermissions(system: SemanticSystem): GeneratedFile {
  const matrix = system.permissions.map((p) => ({
    role: p.role,
    entity: p.entity,
    view: p.view,
    create: p.create,
    update: p.update,
    delete: p.delete,
    transition: p.transition,
  }));
  return {
    path: "src/lib/permissions.ts",
    language: "ts",
    content: `import type { ReactElement, ReactNode } from "react";
import { createElement } from "react";
import { useSession } from "./auth";

export type PermissionAction = "view" | "create" | "update" | "delete" | "transition";

export type PermissionRow = {
  role: string;
  entity: string;
  view: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
  transition: boolean;
};

export const PERMISSIONS: readonly PermissionRow[] = ${JSON.stringify(matrix, null, 2)};

/** Guard real: sem matriz declarada, tudo é permitido; com matriz, nega por padrão. */
export function can(role: string | null, entity: string | undefined, action: PermissionAction): boolean {
  if (PERMISSIONS.length === 0) return true;
  if (!role) return false;
  const rows = PERMISSIONS.filter((p) => p.role === role && (p.entity === entity || p.entity === "*"));
  if (rows.length === 0) return false;
  return rows.some((p) => p[action]);
}

export function useCan(entity: string | undefined, action: PermissionAction): boolean {
  const { session } = useSession();
  return can(session?.role ?? null, entity, action);
}

export function Guard(props: {
  entity?: string;
  action: PermissionAction;
  children: ReactNode;
  fallback?: ReactNode;
}): ReactElement | null {
  const allowed = useCan(props.entity, props.action);
  if (!allowed) return props.fallback ? createElement("div", { className: "nx-denied" }, props.fallback) : null;
  return createElement("div", { className: "nx-guard" }, props.children);
}
`,
  };
}

export function emitFlows(system: SemanticSystem): GeneratedFile {
  return {
    path: "src/lib/flows.ts",
    language: "ts",
    content: `export type FlowSpec = { entity: string; from: string; to: string; trigger: string };

export const FLOWS: readonly FlowSpec[] = ${JSON.stringify(system.flows, null, 2)};

export function transitionsFor(entity: string, state: string | null): FlowSpec[] {
  return FLOWS.filter((f) => f.entity === entity && (state === null ? true : f.from === state));
}

export function initialState(entity: string): string | null {
  const first = FLOWS.find((f) => f.entity === entity);
  return first ? first.from : null;
}
`,
  };
}

export function emitRelations(system: SemanticSystem): GeneratedFile {
  return {
    path: "src/lib/relations.ts",
    language: "ts",
    content: `export type RelationSpec = { from: string; field: string; to: string };

export const RELATIONS: readonly RelationSpec[] = ${JSON.stringify(system.relations, null, 2)};

export function relationsOf(entity: string): RelationSpec[] {
  return RELATIONS.filter((r) => r.from === entity);
}

export function referencedBy(entity: string): RelationSpec[] {
  return RELATIONS.filter((r) => r.to === entity);
}

/** Rota canônica da entidade relacionada (navegação entre entidades). */
export function relationRoute(entity: string): string {
  return "/" + entity;
}
`,
  };
}

export function emitEntities(system: SemanticSystem): GeneratedFile {
  const typeBlocks = system.entities.map((e) => {
    const name = e.name
      .replace(/[^a-zA-Z0-9]+/g, " ")
      .trim()
      .split(" ")
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join("") || "Entity";
    const lines = e.fields
      .map((f) => {
        const ts =
          f.type === "number" ? "number" : f.type === "boolean" ? "boolean" : f.type === "json" ? "Record<string, unknown>" : "string";
        return `  ${JSON.stringify(f.name)}${f.required ? "" : "?"}: ${ts};`;
      })
      .join("\n");
    return `/** ${e.label} */\nexport type ${name} = {\n  id: string;\n${lines || "  // sem campos declarados"}\n};`;
  });

  return {
    path: "src/lib/entities.ts",
    language: "ts",
    content: `import type { FieldSpec } from "./types";

${typeBlocks.join("\n\n") || "// nenhuma entidade declarada no contrato"}

export type EntityMeta = { name: string; label: string; fields: FieldSpec[]; states: string[] };

export const ENTITIES: readonly EntityMeta[] = ${JSON.stringify(system.entities, null, 2)};

export function entityMeta(name: string | undefined): EntityMeta | undefined {
  if (!name) return undefined;
  return ENTITIES.find((e) => e.name === name);
}

export function displayValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}
`,
  };
}

export function emitTheme(tokens: Record<string, string>): GeneratedFile {
  const vars = Object.entries(tokens)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `  --color-${k}: ${v};`)
    .join("\n");
  return {
    path: "src/theme.css",
    language: "css",
    content: `:root {
${vars}
  --radius: 14px;
}

* { box-sizing: border-box; }

body {
  margin: 0;
  background: var(--color-background);
  color: var(--color-foreground);
  font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
}

.nx-page { max-width: 1160px; margin: 0 auto; padding: 32px 20px 64px; display: flex; flex-direction: column; gap: 24px; }
.nx-nav { display: flex; gap: 16px; flex-wrap: wrap; padding: 14px 20px; border-bottom: 1px solid rgba(255,255,255,.1); }
.nx-nav a { color: inherit; opacity: .8; text-decoration: none; font-size: 14px; }
.nx-nav a:hover { opacity: 1; }
.nx-card { border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.02); border-radius: var(--radius); padding: 20px; }
.nx-grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
.nx-btn { cursor: pointer; border-radius: 10px; border: 1px solid rgba(255,255,255,.14); background: var(--color-primary); color: #fff; padding: 8px 14px; font-size: 14px; }
.nx-btn[data-variant="ghost"] { background: transparent; color: inherit; }
.nx-btn:disabled { opacity: .55; cursor: progress; }
.nx-input { width: 100%; padding: 9px 12px; border-radius: 10px; border: 1px solid rgba(255,255,255,.14); background: rgba(255,255,255,.03); color: inherit; }
.nx-table { width: 100%; border-collapse: collapse; font-size: 14px; }
.nx-table th, .nx-table td { text-align: left; padding: 10px 12px; border-bottom: 1px solid rgba(255,255,255,.08); }
.nx-muted { color: var(--color-muted); font-size: 13px; }
.nx-error { color: #ff6b6b; font-size: 13px; }
.nx-success { color: #4ade80; font-size: 13px; }
.nx-row { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.nx-col { display: flex; flex-direction: column; gap: 8px; }
.nx-modal { position: fixed; inset: 0; background: rgba(0,0,0,.6); display: flex; align-items: center; justify-content: center; padding: 20px; }
.nx-modal-body { background: var(--color-background); border: 1px solid rgba(255,255,255,.14); border-radius: var(--radius); padding: 20px; max-width: 520px; width: 100%; }
.nx-denied { color: var(--color-muted); font-size: 13px; }
`,
  };
}

export function emitPackageJson(system: SemanticSystem): GeneratedFile {
  return {
    path: "package.json",
    language: "json",
    content: `${JSON.stringify(
      {
        name: system.projectName
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-zA-Z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .toLowerCase() || "nexora-app",
        private: true,
        version: "0.1.0",
        type: "module",
        scripts: {
          dev: "vite",
          build: "tsc --noEmit && vite build",
          typecheck: "tsc --noEmit",
          preview: "vite preview",
        },
        dependencies: { react: "^19.0.0", "react-dom": "^19.0.0" },
        devDependencies: {
          "@types/react": "^19.0.0",
          "@types/react-dom": "^19.0.0",
          "@vitejs/plugin-react": "^4.3.4",
          typescript: "^5.7.0",
          vite: "^7.0.0",
        },
      },
      null,
      2,
    )}\n`,
  };
}

export function emitTsConfig(): GeneratedFile {
  return {
    path: "tsconfig.json",
    language: "json",
    content: `${JSON.stringify(
      {
        compilerOptions: {
          target: "ES2022",
          lib: ["ES2022", "DOM", "DOM.Iterable"],
          module: "ESNext",
          moduleResolution: "bundler",
          jsx: "react-jsx",
          strict: true,
          noUncheckedIndexedAccess: true,
          noUnusedLocals: true,
          noUnusedParameters: true,
          exactOptionalPropertyTypes: true,
          skipLibCheck: true,
          noEmit: true,
          paths: { "@/*": ["./src/*"] },
        },
        include: ["src"],
      },
      null,
      2,
    )}\n`,
  };
}

export function emitViteConfig(): GeneratedFile {
  return {
    path: "vite.config.ts",
    language: "ts",
    content: `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
`,
  };
}

export function emitIndexHtml(system: SemanticSystem): GeneratedFile {
  const title = system.projectName.replace(/[<>&]/g, "");
  return {
    path: "index.html",
    language: "md",
    content: `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`,
  };
}

export function emitCssTypes(): GeneratedFile {
  return {
    path: "src/css.d.ts",
    language: "ts",
    content: `declare module "*.css" {
  const content: string;
  export default content;
}
`,
  };
}

export function emitMain(): GeneratedFile {
  return {
    path: "src/main.tsx",
    language: "tsx",
    content: `import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "@/App";
import "@/theme.css";

const container = document.getElementById("root");
if (!container) throw new Error("ROOT_NOT_FOUND");

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
`,
  };
}

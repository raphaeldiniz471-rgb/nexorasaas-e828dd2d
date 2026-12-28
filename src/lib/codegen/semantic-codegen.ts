/**
 * NEXORA — CODEGEN SEMÂNTICO (compilador real, client-safe e puro).
 *
 * Entrada: contrato semântico normalizado (`SemanticSystem`) — a MESMA fonte
 * usada pelo Preview (builder_pages/page_components + manifest).
 * Saída: projeto executável (runtime, blocos com comportamento, páginas com
 * guards, rotas, tema, configuração e documentação).
 *
 * Regras invioláveis:
 *  - papel sem compilador → CodegenError("KIND_WITHOUT_COMPILER")
 *  - arquivo vazio/duplicado → CodegenError("INVALID_FILE")
 *  - saída incompleta (sem runtime/páginas/rotas) → CodegenError("CODEGEN_INCOMPLETE")
 *  - determinismo: mesma entrada ⇒ bytes idênticos.
 */
import type { CodegenResult, CodegenStats, GeneratedFile } from "./file-types";
import {
  CodegenError,
  pascalCase,
  type SemanticPage,
  type SemanticSection,
  type SemanticSystem,
  type SemanticRole,
} from "./semantic-contract";
import { blockComponentName, emitBlock, emitSharedBlockUtils, hasCompiler } from "./block-emitters";
import {
  emitAuth,
  emitCssTypes,
  emitDataClient,
  emitEntities,
  emitFlows,
  emitIndexHtml,
  emitMain,
  emitPackageJson,
  emitPermissions,
  emitRelations,
  emitTheme,
  emitTsConfig,
  emitTypes,
  emitViteConfig,
} from "./runtime-files";
import { emitBackendFiles, CLIENT_REQUIRED_ROUTES } from "./backend-emitters";

export const CODEGEN_VERSION = "nexora-semantic-codegen-v2";

const REQUIRED_PATHS = [
  "src/lib/types.ts",
  "src/lib/data-client.ts",
  "src/lib/auth.ts",
  "src/lib/permissions.ts",
  "src/lib/flows.ts",
  "src/lib/relations.ts",
  "src/lib/entities.ts",
  "src/components/blocks/shared.tsx",
  "src/routes.ts",
  "src/App.tsx",
  "src/main.tsx",
  "src/css.d.ts",
  "src/theme.css",
  "package.json",
  "tsconfig.json",
  "vite.config.ts",
  "index.html",
  "server/schema.sql",
  "server/policy.ts",
  "server/db.ts",
  "server/validation.ts",
  "server/audit.ts",
  "server/api.ts",
  "server/index.ts",
  "server/api.test.ts",
  ".env.example",
];

const FORBIDDEN_MARKERS = ["TODO", "FIXME", "placeholder gerado", "not implemented"];

function pageComponentName(page: SemanticPage): string {
  return `${pascalCase(page.slug)}Page`;
}

function renderedSections(page: SemanticPage): SemanticSection[] {
  return page.sections.filter((s) => s.role !== "noop");
}

function emitPageFile(page: SemanticPage): GeneratedFile {
  const sections = renderedSections(page);
  const roles = Array.from(new Set(sections.map((s) => s.role))).sort();
  const imports = roles
    .map((r) => `import { ${blockComponentName(r)} } from "@/components/blocks/${blockComponentName(r)}";`)
    .join("\n");

  const body = sections
    .map((s) => {
      const idx = page.sections.indexOf(s);
      return `      <${blockComponentName(s.role)} section={spec.sections[${idx}] as SectionSpec} page={spec} />`;
    })
    .join("\n");

  return {
    path: `src/pages/${page.slug}.tsx`,
    language: "tsx",
    content: `import type { ReactElement } from "react";
import type { PageSpec, SectionSpec } from "@/lib/types";
import { useRouteGuard } from "@/lib/auth";
${imports}

export const spec: PageSpec = ${JSON.stringify(page, null, 2)};

/** Página "${page.title}" (${page.type ?? "page"}) — compilada do contrato semântico. */
export default function ${pageComponentName(page)}(): ReactElement {
  const guard = useRouteGuard(spec.protected, spec.roles);

  if (guard.status === "loading") return <p className="nx-muted" data-state="loading">Carregando…</p>;
  if (guard.status === "unauthenticated") {
    if (typeof window !== "undefined" && guard.redirectTo) window.location.assign(guard.redirectTo);
    return <p className="nx-muted" data-state="redirect">Redirecionando para a autenticação…</p>;
  }
  if (guard.status === "forbidden") return <p className="nx-denied" data-state="forbidden">Acesso restrito ao seu perfil.</p>;

  return (
    <main className="nx-page" data-page={spec.slug}>
${body || '      <p className="nx-muted">Página sem seções renderizáveis.</p>'}
    </main>
  );
}
`,
  };
}

function emitRegistry(roles: SemanticRole[], kindToRole: Array<[string, SemanticRole]>): GeneratedFile {
  const imports = roles
    .map((r) => `import { ${blockComponentName(r)} } from "@/components/blocks/${blockComponentName(r)}";`)
    .join("\n");
  const entries = kindToRole
    .map(([kind, role]) => `  ${JSON.stringify(kind)}: ${blockComponentName(role)},`)
    .join("\n");
  return {
    path: "src/components/blocks/registry.ts",
    language: "ts",
    content: `import type { BlockComponent } from "@/lib/types";
${imports}

/** kind (contrato do Preview) → bloco compilado (mesmo papel semântico). */
export const BLOCK_REGISTRY: Record<string, BlockComponent> = {
${entries}
};

export function resolveBlock(kind: string): BlockComponent | undefined {
  return BLOCK_REGISTRY[kind];
}
`,
  };
}

function emitRoutes(pages: SemanticPage[]): GeneratedFile {
  const imports = pages.map((p) => `import ${pageComponentName(p)} from "@/pages/${p.slug}";`).join("\n");
  const entries = pages
    .map(
      (p) =>
        `  { path: ${JSON.stringify(p.route)}, slug: ${JSON.stringify(p.slug)}, title: ${JSON.stringify(
          p.title,
        )}, protected: ${p.protected ? "true" : "false"}, landing: ${
          p.route === "/" && String(p.type ?? "").toLowerCase() === "landing" ? "true" : "false"
        }, roles: ${JSON.stringify(p.roles)}, Component: ${pageComponentName(p)} },`,
    )
    .join("\n");
  return {
    path: "src/routes.ts",
    language: "ts",
    content: `import type { ReactElement } from "react";
${imports}

export type AppRoute = {
  path: string;
  slug: string;
  title: string;
  protected: boolean;
  landing: boolean;
  roles: string[];
  Component: () => ReactElement;
};

export const routes: AppRoute[] = [
${entries}
];

export function matchRoute(pathname: string): AppRoute | undefined {
  return routes.find((r) => r.path === pathname) ?? routes.find((r) => r.path === "/");
}
`,
  };
}

function emitApp(system: SemanticSystem): GeneratedFile {
  return {
    path: "src/App.tsx",
    language: "tsx",
    content: `import { useEffect, useState } from "react";
import type { ReactElement } from "react";
import { matchRoute, routes } from "@/routes";
import { useSession } from "@/lib/auth";

export const PROJECT_NAME = ${JSON.stringify(system.projectName)};

/** Shell com roteamento real por History API (sem dependências externas). */
export default function App(): ReactElement {
  const [pathname, setPathname] = useState<string>(typeof window === "undefined" ? "/" : window.location.pathname);
  const { session } = useSession();

  useEffect(() => {
    const sync = () => setPathname(window.location.pathname);
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  function go(path: string): void {
    window.history.pushState({}, "", path);
    setPathname(path);
  }

  const route = matchRoute(pathname);
  const visible = routes.filter((r) => r.roles.length === 0 || (session ? r.roles.includes(session.role) : false));
  // Abas do aplicativo (mobile): 3 a 5 destinos reais, sem landing nem auth.
  const tabs = visible.filter((r) => !r.landing && !/login|signup|recover|senha|auth/i.test(r.slug)).slice(0, 5);


  if (route && route.landing) {
    const links = visible.filter((r) => !r.landing && !r.protected);
    const entry = routes.find((r) => /login|entrar|auth|conta/i.test(r.slug + r.title));
    return (
      <div className="nx-site">
        <header className="nx-site-header">
          <a
            className="nx-brand"
            href="/"
            onClick={(e) => {
              e.preventDefault();
              go("/");
            }}
          >
            <span className="nx-brand-mark">{PROJECT_NAME.slice(0, 1).toUpperCase()}</span>
            <span>{PROJECT_NAME}</span>
          </a>
          <nav className="nx-site-nav">
            {links.slice(0, 5).map((r) => (
              <a
                key={r.path}
                href={r.path}
                onClick={(e) => {
                  e.preventDefault();
                  go(r.path);
                }}
              >
                {r.title}
              </a>
            ))}
          </nav>
          <button className="nx-btn" type="button" onClick={() => go(entry ? entry.path : "/login")}>
            {session ? "Acessar painel" : "Entrar"}
          </button>
        </header>
        <route.Component />
        <footer className="nx-site-footer">
          <span>
            © {new Date().getFullYear()} {PROJECT_NAME}
          </span>
          <nav>
            {links.slice(0, 4).map((r) => (
              <a
                key={r.path}
                href={r.path}
                onClick={(e) => {
                  e.preventDefault();
                  go(r.path);
                }}
              >
                {r.title}
              </a>
            ))}
          </nav>
        </footer>
      </div>
    );
  }

  return (
    <div className="nx-shell">
      <aside className="nx-side">
        <div className="nx-brand">
          <span className="nx-brand-mark">{PROJECT_NAME.slice(0, 1).toUpperCase()}</span>
          <span>{PROJECT_NAME}</span>
        </div>
        <nav className="nx-nav">
          {visible.map((r) => (
            <a
              key={r.path}
              href={r.path}
              data-selected={r.path === pathname}
              onClick={(e) => {
                e.preventDefault();
                go(r.path);
              }}
            >
              {r.title}
            </a>
          ))}
        </nav>
      </aside>
      <div>
        <header className="nx-topbar">
          <h1>{route ? route.title : "Página"}</h1>
          <span className="nx-badge">{session ? session.role : "visitante"}</span>
        </header>
        {route ? <route.Component /> : <main className="nx-page">Rota não encontrada.</main>}
      </div>
      <nav className="nx-tabbar" aria-label="Navegação principal">
        {tabs.map((r) => (
          <a
            key={r.path}
            href={r.path}
            data-selected={r.path === pathname}
            onClick={(e) => {
              e.preventDefault();
              go(r.path);
            }}
          >
            <span data-mark="">{r.title.slice(0, 1).toUpperCase()}</span>
            {r.title}
          </a>
        ))}
      </nav>
    </div>

  );

}
`,
  };
}

function emitContractSnapshot(system: SemanticSystem, stats: CodegenStats): GeneratedFile {
  return {
    path: "nexora.contract.json",
    language: "json",
    content: `${JSON.stringify(
      {
        generator: CODEGEN_VERSION,
        source: system.source,
        specVersion: system.specVersion,
        systemType: system.systemType,
        auth: system.auth,
        pages: system.pages.map((p) => ({
          slug: p.slug,
          route: p.route,
          protected: p.protected,
          sections: p.sections.map((s) => ({ kind: s.kind, role: s.role, entity: s.entity ?? null, actions: s.actions.map((a) => a.type) })),
        })),
        entities: system.entities.map((e) => e.name),
        relations: system.relations,
        flows: system.flows,
        permissions: system.permissions,
        stats,
      },
      null,
      2,
    )}\n`,
  };
}

function emitReadme(system: SemanticSystem, stats: CodegenStats): GeneratedFile {
  return {
    path: "README.md",
    language: "md",
    content: `# ${system.projectName}

Projeto compilado pelo **Nexora Semantic Codegen** (\`${CODEGEN_VERSION}\`) a partir do
mesmo contrato semântico usado pelo Preview.

## Executar

\`\`\`bash
npm install
npm run typecheck
npm run dev
\`\`\`

## Estrutura

- \`src/App.tsx\` — shell e roteamento por History API
- \`src/routes.ts\` — rotas derivadas das páginas do contrato (${stats.routes})
- \`src/pages/*.tsx\` — uma página por página materializada (${stats.pages}), com guard de rota
- \`src/components/blocks/*.tsx\` — um compilador por papel semântico (${stats.roles.length})
- \`src/lib/data-client.ts\` — queries e mutations reais (loading/erro/vazio/refresh)
- \`src/lib/auth.ts\` — sessão, login/logout e proteção de rotas
- \`src/lib/permissions.ts\` — matriz de permissões e guards
- \`src/lib/flows.ts\` — transições de estado por entidade (${stats.flows})
- \`src/lib/relations.ts\` — relações entre entidades (${stats.relations})
- \`src/lib/entities.ts\` — tipos e metadados das entidades (${stats.entities})

## Comportamento compilado

| Recurso | Quantidade |
| --- | --- |
| Seções | ${stats.sections} |
| Ações | ${stats.actions} |
| Estados | ${stats.states} |
| Formulários | ${stats.forms} |
| Queries | ${stats.queries} |
| Filtros | ${stats.filters} |
| Permissões | ${stats.permissions} |
| Autenticação | ${stats.authEnabled ? "ativa" : "inativa"} |
`,
  };
}

/* ============================================================
 * Validação da saída (nunca sucesso falso)
 * ============================================================ */
export function validateGeneratedFiles(files: GeneratedFile[]): void {
  const seen = new Set<string>();
  for (const f of files) {
    if (!f.path || !f.content.trim()) throw new CodegenError("INVALID_FILE", `arquivo vazio ou sem path: ${f.path || "<vazio>"}`);
    if (seen.has(f.path)) throw new CodegenError("INVALID_FILE", `path duplicado emitido: ${f.path}`);
    seen.add(f.path);
    for (const marker of FORBIDDEN_MARKERS) {
      if (f.content.includes(marker)) throw new CodegenError("INVALID_FILE", `marcador proibido "${marker}" em ${f.path}`);
    }
  }
  for (const required of REQUIRED_PATHS) {
    if (!seen.has(required)) throw new CodegenError("CODEGEN_INCOMPLETE", `arquivo obrigatório ausente: ${required}`);
  }
  if (!files.some((f) => f.path.startsWith("src/pages/"))) {
    throw new CodegenError("CODEGEN_INCOMPLETE", "nenhuma página emitida");
  }
  validateApiParity(files);
}

/**
 * Gate de build: todo endpoint consumido pelo cliente gerado precisa existir
 * no backend emitido. Sem paridade, a build é reprovada (nunca front órfão).
 */
export function validateApiParity(files: GeneratedFile[]): void {
  const api = files.find((f) => f.path === "server/api.ts");
  if (!api) throw new CodegenError("API_CONTRACT_MISMATCH", "backend ausente: server/api.ts não emitido");

  for (const route of CLIENT_REQUIRED_ROUTES) {
    if (!api.content.includes(JSON.stringify(route))) {
      throw new CodegenError("API_CONTRACT_MISMATCH", `rota do cliente sem handler no backend: ${route}`);
    }
  }

  const handlers = [
    'path === "/records" && method === "GET"',
    'path === "/records" && method === "POST"',
    'method === "PATCH"',
    'method === "DELETE"',
    'transition && method === "POST"',
    'path === "/auth/sign-in" && method === "POST"',
    'path === "/auth/sign-out" && method === "POST"',
  ];
  for (const h of handlers) {
    if (!api.content.includes(h)) {
      throw new CodegenError("API_CONTRACT_MISMATCH", `handler ausente no backend: ${h}`);
    }
  }

  const schema = files.find((f) => f.path === "server/schema.sql");
  if (!schema) throw new CodegenError("API_CONTRACT_MISMATCH", "schema SQL ausente");
  const tables = schema.content.match(/create table if not exists public\.([a-z0-9_]+)/g) ?? [];
  for (const t of tables) {
    const name = t.split(".")[1];
    if (!schema.content.includes(`alter table public.${name} enable row level security`)) {
      throw new CodegenError("API_CONTRACT_MISMATCH", `tabela sem RLS: ${name}`);
    }
    if (!new RegExp(`grant [a-z, ]+ on public\\.${name} to`).test(schema.content)) {
      throw new CodegenError("API_CONTRACT_MISMATCH", `tabela sem GRANT: ${name}`);
    }
  }
}

/* ============================================================
 * Entrada principal
 * ============================================================ */
export function compileSemanticSystem(system: SemanticSystem): CodegenResult {
  if (!system.pages.length) throw new CodegenError("NO_MATERIALIZED_PAGES", "contrato sem páginas");

  const slugs = new Set<string>();
  for (const p of system.pages) {
    if (slugs.has(p.slug)) throw new CodegenError("DUPLICATE_PAGE_SLUG", `slug duplicado no contrato: ${p.slug}`);
    slugs.add(p.slug);
  }

  const allSections = system.pages.flatMap((p) => p.sections);
  const usedRoles = Array.from(new Set(allSections.map((s) => s.role))).sort() as SemanticRole[];
  for (const role of usedRoles) {
    if (!hasCompiler(role)) throw new CodegenError("KIND_WITHOUT_COMPILER", `papel semântico "${role}" não possui compilador`);
  }

  const renderRoles = usedRoles.filter((r) => r !== "noop");
  const kindToRole = Array.from(
    new Map(allSections.filter((s) => s.role !== "noop").map((s) => [s.kind, s.role] as [string, SemanticRole])).entries(),
  ).sort(([a], [b]) => a.localeCompare(b));

  for (const s of allSections) {
    if (s.role === "noop") continue;
    if (s.actions.length > 0 && !hasCompiler(s.role)) {
      throw new CodegenError("ACTION_WITHOUT_COMPILER", `ações de ${s.kind} sem compilador`);
    }
  }

  const blockFiles: GeneratedFile[] = [];
  for (const role of renderRoles) {
    const file = emitBlock(role);
    if (!file) throw new CodegenError("KIND_WITHOUT_COMPILER", `bloco não emitido para o papel "${role}"`);
    blockFiles.push(file);
  }

  const files: GeneratedFile[] = [
    emitTypes(),
    emitDataClient(),
    emitAuth(system),
    emitPermissions(system),
    emitFlows(system),
    emitRelations(system),
    emitEntities(system),
    emitSharedBlockUtils(),
    ...blockFiles,
    emitRegistry(renderRoles, kindToRole),
    ...system.pages.map(emitPageFile),
    emitRoutes(system.pages),
    emitApp(system),
    emitMain(),
    emitCssTypes(),
    emitTheme(system.tokens),
    emitPackageJson(system),
    emitTsConfig(),
    emitViteConfig(),
    emitIndexHtml(system),
    ...emitBackendFiles(system),
  ];

  const stats: CodegenStats = {
    fileCount: 0,
    totalBytes: 0,
    pages: system.pages.length,
    routes: system.pages.length,
    sections: allSections.length,
    entities: system.entities.length,
    actions: allSections.reduce((acc, s) => acc + s.actions.length, 0),
    states: allSections.reduce((acc, s) => acc + s.states.length, 0),
    forms: allSections.filter((s) => s.form).length,
    queries: allSections.filter((s) => s.query).length,
    filters: allSections.filter((s) => s.filters).length,
    permissions: system.permissions.length,
    relations: system.relations.length,
    flows: system.flows.length,
    authEnabled: system.auth.enabled,
    kinds: Array.from(new Set(allSections.map((s) => s.kind))).sort(),
    roles: renderRoles,
    generatorVersion: CODEGEN_VERSION,
  };

  files.push(emitContractSnapshot(system, stats), emitReadme(system, stats));

  const finalFiles = files.sort((a, b) => a.path.localeCompare(b.path));
  validateGeneratedFiles(finalFiles);

  stats.fileCount = finalFiles.length;
  stats.totalBytes = finalFiles.reduce((acc, f) => acc + f.content.length, 0);

  return { files: finalFiles, stats };
}

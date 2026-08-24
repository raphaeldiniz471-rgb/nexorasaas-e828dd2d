/**
 * NEXORA — SYSTEM CODEGEN (client-safe, puro).
 *
 * Converte `system_specs.manifest` (blueprint + entities + designSystem) em
 * ARQUIVOS DE CÓDIGO REAIS (.tsx/.ts/.css/.json/.md).
 *
 * Não substitui o SystemRenderEngine: o renderer continua sendo a fonte do
 * preview em runtime. Este módulo materializa o mesmo manifest em código-fonte
 * legível, persistível, versionável e exportável.
 *
 * 100% puro: nenhuma IA externa, nenhum I/O. Entrada = manifest. Saída = arquivos.
 */

export type GeneratedFile = {
  path: string;
  language: "tsx" | "ts" | "css" | "json" | "md";
  content: string;
};

export type CodegenResult = {
  files: GeneratedFile[];
  stats: {
    fileCount: number;
    totalBytes: number;
    pages: number;
    sections: number;
    entities: number;
    generatorVersion: string;
  };
};

export const CODEGEN_VERSION = "nexora-codegen-v1";

type AnyRec = Record<string, unknown>;

type SpecSection = { kind?: string; title?: string; data?: string; props?: AnyRec } & AnyRec;
type SpecPage = {
  slug?: string;
  title?: string;
  type?: string;
  module?: string;
  entity?: string;
  sections?: SpecSection[];
};
type SpecField = { name?: string; type?: string; required?: boolean; label?: string };
type SpecEntity = { name?: string; label?: string; fields?: SpecField[]; columns?: SpecField[] };

/* ───────────────────────── helpers de nome ───────────────────────── */

const slugify = (raw: string): string =>
  String(raw ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase() || "pagina";

export const pascalCase = (raw: string): string =>
  slugify(raw)
    .split("-")
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("") || "Page";

const jsString = (raw: unknown): string => JSON.stringify(String(raw ?? ""));

/* ───────────────────────── leitura do manifest ───────────────────────── */

function readPages(manifest: AnyRec): SpecPage[] {
  const bp = (manifest["blueprint"] as AnyRec | undefined) ?? {};
  const pages = bp["pages"];
  return Array.isArray(pages) ? (pages as SpecPage[]) : [];
}

function readEntities(manifest: AnyRec): SpecEntity[] {
  const candidates: unknown[] = [
    (manifest["database"] as AnyRec | undefined)?.["entities"],
    manifest["entities"],
    ((manifest["blueprint"] as AnyRec | undefined)?.["database"] as AnyRec | undefined)?.["entities"],
  ];
  for (const c of candidates) if (Array.isArray(c) && c.length) return c as SpecEntity[];
  return [];
}

function entityFields(e: SpecEntity): SpecField[] {
  if (Array.isArray(e.fields) && e.fields.length) return e.fields;
  if (Array.isArray(e.columns) && e.columns.length) return e.columns;
  return [];
}

function readTokens(manifest: AnyRec): Record<string, string> {
  const ds = (manifest["designSystem"] as AnyRec | undefined) ?? {};
  const tokens = (ds["tokens"] as AnyRec | undefined) ?? {};
  const colors = (tokens["colors"] as AnyRec | undefined) ?? (ds["colors"] as AnyRec | undefined) ?? {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(colors)) {
    if (typeof v === "string" && v.trim()) out[slugify(k)] = v.trim();
  }
  if (!out["primary"]) out["primary"] = "#4f46e5";
  if (!out["accent"]) out["accent"] = "#0ea5e9";
  if (!out["background"]) out["background"] = "#0b0b0f";
  if (!out["foreground"]) out["foreground"] = "#f5f5f7";
  return out;
}

function tsType(field: SpecField): string {
  switch (String(field.type ?? "string")) {
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    case "json":
      return "Record<string, unknown>";
    default:
      return "string";
  }
}

/* ───────────────────────── emissores ───────────────────────── */

function emitSectionComponent(kind: string): GeneratedFile {
  const Name = pascalCase(kind) + "Section";
  return {
    path: `src/components/sections/${Name}.tsx`,
    language: "tsx",
    content: `import type { SectionSpec } from "@/lib/section-spec";

/** Seção "${kind}" — gerada pelo Nexora Codegen a partir do blueprint do projeto. */
export function ${Name}({ section }: { section: SectionSpec }) {
  const items = Array.isArray(section.props?.items) ? (section.props.items as string[]) : [];
  return (
    <section data-kind="${kind}" className="rounded-2xl border border-white/10 bg-white/[0.02] p-6">
      {section.title ? (
        <h2 className="text-xl font-semibold tracking-tight text-[var(--color-foreground)]">{section.title}</h2>
      ) : null}
      {section.data ? (
        <p className="mt-1 text-xs uppercase tracking-wide text-[var(--color-accent)]">fonte: {section.data}</p>
      ) : null}
      {items.length > 0 ? (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {items.map((item, i) => (
            <li key={i} className="rounded-xl border border-white/10 p-4 text-sm opacity-90">
              {item}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
`,
  };
}

function emitSectionSpec(): GeneratedFile {
  return {
    path: "src/lib/section-spec.ts",
    language: "ts",
    content: `/** Contrato de seção emitido pelo Nexora Codegen. */
export type SectionSpec = {
  kind: string;
  title?: string;
  data?: string;
  props?: Record<string, unknown>;
};

export type PageSpec = {
  slug: string;
  title: string;
  type?: string;
  module?: string;
  entity?: string;
  sections: SectionSpec[];
};
`,
  };
}

function emitSectionRegistry(kinds: string[]): GeneratedFile {
  const imports = kinds
    .map((k) => `import { ${pascalCase(k)}Section } from "@/components/sections/${pascalCase(k)}Section";`)
    .join("\n");
  const entries = kinds.map((k) => `  ${jsString(k)}: ${pascalCase(k)}Section,`).join("\n");
  return {
    path: "src/components/sections/registry.ts",
    language: "ts",
    content: `${imports}
import type { SectionSpec } from "@/lib/section-spec";

export type SectionComponent = (props: { section: SectionSpec }) => JSX.Element;

export const SECTION_REGISTRY: Record<string, SectionComponent> = {
${entries}
};

export function resolveSection(kind: string): SectionComponent | undefined {
  return SECTION_REGISTRY[kind];
}
`,
  };
}

function emitPage(page: SpecPage): GeneratedFile {
  const slug = slugify(page.slug ?? page.title ?? "pagina");
  const Name = pascalCase(slug) + "Page";
  const sections = Array.isArray(page.sections) ? page.sections : [];
  const data = sections.map((s) => ({
    kind: String(s.kind ?? "section"),
    title: s.title ? String(s.title) : undefined,
    data: s.data ? String(s.data) : undefined,
    props: (s.props as AnyRec | undefined) ?? undefined,
  }));
  return {
    path: `src/pages/${slug}.tsx`,
    language: "tsx",
    content: `import type { PageSpec } from "@/lib/section-spec";
import { resolveSection } from "@/components/sections/registry";

export const spec: PageSpec = ${JSON.stringify(
      { slug, title: String(page.title ?? slug), type: page.type ?? null, module: page.module ?? null, entity: page.entity ?? null, sections: data },
      null,
      2,
    )} as PageSpec;

/** Página "${String(page.title ?? slug)}" (${page.type ?? "page"}) — Nexora Codegen. */
export default function ${Name}() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">{spec.title}</h1>
      </header>
      {spec.sections.map((section, i) => {
        const Section = resolveSection(section.kind);
        if (!Section) return null;
        return <Section key={i} section={section} />;
      })}
    </main>
  );
}
`,
  };
}

function emitRoutes(pages: SpecPage[]): GeneratedFile {
  const rows = pages.map((p) => {
    const slug = slugify(p.slug ?? p.title ?? "pagina");
    const Name = pascalCase(slug) + "Page";
    const path = (p.type ?? "").toLowerCase() === "landing" ? "/" : `/${slug}`;
    return { slug, Name, path, title: String(p.title ?? slug) };
  });
  const imports = rows.map((r) => `import ${r.Name} from "@/pages/${r.slug}";`).join("\n");
  const entries = rows
    .map((r) => `  { path: ${jsString(r.path)}, title: ${jsString(r.title)}, Component: ${r.Name} },`)
    .join("\n");
  return {
    path: "src/routes.tsx",
    language: "tsx",
    content: `${imports}

export type AppRoute = { path: string; title: string; Component: () => JSX.Element };

export const routes: AppRoute[] = [
${entries}
];
`,
  };
}

function emitEntityTypes(entities: SpecEntity[]): GeneratedFile {
  const blocks = entities.map((e) => {
    const name = pascalCase(String(e.name ?? "Entity"));
    const fields = entityFields(e);
    const lines = fields
      .map((f) => `  ${JSON.stringify(String(f.name ?? "field"))}${f.required ? "" : "?"}: ${tsType(f)};`)
      .join("\n");
    return `/** ${String(e.label ?? e.name ?? name)} */\nexport type ${name} = {\n  id: string;\n${lines}\n};`;
  });
  return {
    path: "src/lib/entities.ts",
    language: "ts",
    content: `${blocks.join("\n\n") || "// nenhuma entidade no manifest"}\n\nexport const ENTITY_NAMES = ${JSON.stringify(
      entities.map((e) => String(e.name ?? "")).filter(Boolean),
    )} as const;\n`,
  };
}

function emitTheme(tokens: Record<string, string>): GeneratedFile {
  const vars = Object.entries(tokens)
    .map(([k, v]) => `  --color-${k}: ${v};`)
    .join("\n");
  return {
    path: "src/theme.css",
    language: "css",
    content: `:root {\n${vars}\n}\n\nbody {\n  background: var(--color-background);\n  color: var(--color-foreground);\n}\n`,
  };
}

function emitApp(): GeneratedFile {
  return {
    path: "src/App.tsx",
    language: "tsx",
    content: `import { routes } from "@/routes";
import "@/theme.css";

/** Shell da aplicação gerada — navegação derivada do blueprint. */
export default function App({ path = "/" }: { path?: string }) {
  const match = routes.find((r) => r.path === path) ?? routes[0];
  if (!match) return <main className="p-10">Nenhuma página gerada.</main>;
  const Page = match.Component;
  return (
    <div className="min-h-screen">
      <nav className="flex flex-wrap gap-3 border-b border-white/10 px-4 py-3 text-sm">
        {routes.map((r) => (
          <a key={r.path} href={r.path} className="opacity-80 hover:opacity-100">
            {r.title}
          </a>
        ))}
      </nav>
      <Page />
    </div>
  );
}
`,
  };
}

function emitManifestSnapshot(manifest: AnyRec): GeneratedFile {
  const bp = (manifest["blueprint"] as AnyRec | undefined) ?? {};
  return {
    path: "nexora.blueprint.json",
    language: "json",
    content: JSON.stringify(
      {
        generator: CODEGEN_VERSION,
        systemType: manifest["systemType"] ?? null,
        pages: readPages(manifest).map((p) => ({ slug: p.slug, title: p.title, type: p.type })),
        navigation: bp["navigation"] ?? null,
        entities: readEntities(manifest).map((e) => e.name),
      },
      null,
      2,
    ),
  };
}

function emitReadme(projectName: string, pages: SpecPage[], entities: SpecEntity[]): GeneratedFile {
  return {
    path: "README.md",
    language: "md",
    content: `# ${projectName}

Código gerado pelo **Nexora Codegen** (${CODEGEN_VERSION}) a partir do blueprint do projeto.

## Estrutura

- \`src/App.tsx\` — shell e navegação
- \`src/routes.tsx\` — rotas derivadas das páginas do blueprint
- \`src/pages/*.tsx\` — uma página por página do blueprint (${pages.length})
- \`src/components/sections/*.tsx\` — um componente por tipo de seção
- \`src/lib/entities.ts\` — tipos das entidades de dados (${entities.length})
- \`src/theme.css\` — tokens de design do projeto

## Páginas

${pages.map((p) => `- \`${slugify(p.slug ?? "")}\` — ${String(p.title ?? "")}`).join("\n") || "- (nenhuma)"}
`,
  };
}

/* ───────────────────────── entrada principal ───────────────────────── */

export function generateSystemCode(manifest: AnyRec, projectName = "Projeto Nexora"): CodegenResult {
  const pages = readPages(manifest);
  const entities = readEntities(manifest);
  const tokens = readTokens(manifest);

  const kinds = Array.from(
    new Set(
      pages.flatMap((p) => (Array.isArray(p.sections) ? p.sections : []).map((s) => String(s.kind ?? "section"))),
    ),
  ).filter(Boolean);
  const kindList = kinds.length ? kinds : ["section"];

  const files: GeneratedFile[] = [
    emitSectionSpec(),
    ...kindList.map(emitSectionComponent),
    emitSectionRegistry(kindList),
    ...pages.map(emitPage),
    emitRoutes(pages),
    emitEntityTypes(entities),
    emitTheme(tokens),
    emitApp(),
    emitManifestSnapshot(manifest),
    emitReadme(projectName, pages, entities),
  ];

  // dedupe por path (última emissão vence) e ordena de forma estável
  const byPath = new Map<string, GeneratedFile>();
  for (const f of files) byPath.set(f.path, f);
  const finalFiles = Array.from(byPath.values()).sort((a, b) => a.path.localeCompare(b.path));

  const totalBytes = finalFiles.reduce((acc, f) => acc + f.content.length, 0);
  return {
    files: finalFiles,
    stats: {
      fileCount: finalFiles.length,
      totalBytes,
      pages: pages.length,
      sections: pages.reduce((acc, p) => acc + (Array.isArray(p.sections) ? p.sections.length : 0), 0),
      entities: entities.length,
      generatorVersion: CODEGEN_VERSION,
    },
  };
}

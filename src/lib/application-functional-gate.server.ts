/**
 * NEXORA — APPLICATION FUNCTIONAL GATE (server-only).
 *
 * O gate estrutural (`application-quality-gate.server.ts`) conta telas e
 * tabelas na SPEC. Este gate audita o CÓDIGO REALMENTE EMITIDO: botão sem
 * ação, link morto, entidade sem tabela, tela sem bloco, formulário sem
 * submit e CRUD incompleto no backend.
 *
 * Regra: FAIL aqui bloqueia a entrega. Nunca "aprovado no papel".
 */

export type FunctionalCheck = { id: string; ok: boolean; notes: string[] };
export type FunctionalGateReport = { ok: boolean; checks: FunctionalCheck[]; errors: string[] };

type FileLike = { path: string; content: string };

const isClientFile = (f: FileLike) => f.path.startsWith("src/") && /\.tsx$/.test(f.path);
const isPageFile = (f: FileLike) => f.path.startsWith("src/pages/") && /\.tsx$/.test(f.path);

/**
 * Extrai a tag `<button ...>` completa respeitando `>` dentro de expressões JSX
 * (`disabled={a >= b}`, `onClick={() => ...}`). O regex ingênuo cortava a tag
 * no primeiro `>` e acusava botões funcionais como mortos.
 */
function buttonTags(content: string): string[] {
  const out: string[] = [];
  for (let i = content.indexOf("<button"); i >= 0; i = content.indexOf("<button", i + 7)) {
    let depth = 0;
    for (let j = i; j < content.length; j++) {
      const ch = content[j];
      if (ch === "{") depth++;
      else if (ch === "}") depth--;
      else if (ch === ">" && depth === 0) {
        out.push(content.slice(i, j + 1));
        break;
      }
    }
  }
  return out;
}

/** Tags `<button ...>` sem `onClick`, `type="submit"` ou spread de props. */
function deadButtons(files: FileLike[]): string[] {
  const out: string[] = [];
  for (const f of files.filter(isClientFile)) {
    for (const tag of buttonTags(f.content)) {
      if (/onClick|onPointerDown|type=\{?["']submit["']\}?|\{\.\.\./.test(tag)) continue;
      out.push(`${f.path}: ${tag.replace(/\s+/g, " ").slice(0, 80)}`);
    }
  }
  return out;
}


/** Âncoras sem destino real (`#`, vazio ou `javascript:`). */
function deadLinks(files: FileLike[]): string[] {
  const out: string[] = [];
  for (const f of files.filter(isClientFile)) {
    const tags = f.content.match(/<a\b[\s\S]{0,300}?>/g) ?? [];
    for (const tag of tags) {
      const href = tag.match(/href=\{?["']([^"']*)["']\}?/);
      if (!href) {
        if (!/href=\{/.test(tag)) out.push(`${f.path}: <a> sem href`);
        continue;
      }
      const value = href[1].trim();
      if (!value || value === "#" || /^javascript:/i.test(value)) {
        out.push(`${f.path}: href="${value || "vazio"}"`);
      }
    }
  }
  return out;
}

/** Todo `<form>` emitido precisa de submit real. */
function formsWithoutSubmit(files: FileLike[]): string[] {
  return files
    .filter((f) => isClientFile(f) && /<form\b/.test(f.content) && !/onSubmit/.test(f.content))
    .map((f) => `${f.path}: <form> sem onSubmit`);
}

/** Página que não renderiza nenhum bloco é tela vazia — reprovada. */
function emptyPages(files: FileLike[]): string[] {
  return files
    .filter(isPageFile)
    .filter((f) => !/(Registry|blocks\/|<Block|renderSection|sections\.map)/.test(f.content))
    .map((f) => `${f.path}: página sem bloco renderizado`);
}

/** Cada entidade precisa existir no schema E ser consumida pelo cliente. */
function entityWiring(files: FileLike[], entities: string[]): string[] {
  const schema = files.find((f) => f.path === "server/schema.sql")?.content ?? "";
  const client = files.filter((f) => f.path.startsWith("src/")).map((f) => f.content).join("\n");
  const out: string[] = [];
  for (const raw of entities) {
    const name = raw.trim();
    if (!name) continue;
    if (!new RegExp(`create table if not exists public\\.${name}\\b`, "i").test(schema)) {
      out.push(`${name}: sem tabela no schema emitido`);
    }
    if (!client.includes(name)) out.push(`${name}: entidade não consumida por nenhuma tela`);
  }
  return out;
}

/** CRUD real no backend emitido (leitura, criação, edição e remoção). */
function crudCoverage(files: FileLike[]): string[] {
  const api = files.find((f) => f.path === "server/api.ts")?.content ?? "";
  if (!api) return ["server/api.ts ausente"];
  const required: Array<[string, RegExp]> = [
    ["GET", /method === "GET"/],
    ["POST", /method === "POST"/],
    ["PATCH", /method === "PATCH"/],
    ["DELETE", /method === "DELETE"/],
  ];
  return required.filter(([, re]) => !re.test(api)).map(([verb]) => `handler ${verb} ausente em server/api.ts`);
}

export function runApplicationFunctionalGate(input: {
  files: FileLike[];
  entities: string[];
}): FunctionalGateReport {
  const files = input.files ?? [];
  const checks: FunctionalCheck[] = [];
  const add = (id: string, issues: string[]) => {
    checks.push({ id, ok: issues.length === 0, notes: issues.slice(0, 8) });
  };

  if (!files.length) {
    return {
      ok: false,
      checks: [{ id: "FUNCTIONAL_FILES", ok: false, notes: ["nenhum arquivo gerado para auditar"] }],
      errors: ["FUNCTIONAL_FILES: nenhum arquivo gerado para auditar"],
    };
  }

  add("FUNCTIONAL_DEAD_BUTTON", deadButtons(files));
  add("FUNCTIONAL_DEAD_LINK", deadLinks(files));
  add("FUNCTIONAL_FORM_SUBMIT", formsWithoutSubmit(files));
  add("FUNCTIONAL_EMPTY_PAGE", emptyPages(files));
  add("FUNCTIONAL_ENTITY_WIRING", entityWiring(files, input.entities ?? []));
  add("FUNCTIONAL_CRUD", crudCoverage(files));

  const errors = checks.filter((c) => !c.ok).map((c) => `${c.id}: ${c.notes.join(" | ")}`);
  return { ok: errors.length === 0, checks, errors };
}

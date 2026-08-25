/**
 * NEXORA — CHAT EDIT DE CÓDIGO (etapa 4).
 *
 * Evolução do projeto por linguagem natural sobre o CÓDIGO REAL persistido
 * (`project_files`), não sobre HTML. Determinístico primeiro: o pedido é
 * traduzido em operações cirúrgicas, aplicado, revalidado (estrutura + paridade
 * de API) e versionado como nova build. Nada de reescrever o projeto inteiro.
 */
import { validateApiParity } from "./codegen/semantic-codegen";
import type { GeneratedFile } from "./codegen/file-types";

export type CodeEditOp =
  | { kind: "replaceText"; from: string; to: string; path?: string }
  | { kind: "setToken"; token: string; value: string };

export type CodeEditOutcome = {
  files: GeneratedFile[];
  applied: number;
  changes: string[];
  rejected: string[];
};

export class CodeEditError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "CodeEditError";
    this.code = code;
  }
}

const NAMED_COLORS: Record<string, string> = {
  azul: "#2563eb",
  vermelho: "#dc2626",
  verde: "#16a34a",
  amarelo: "#eab308",
  laranja: "#ea580c",
  roxo: "#7c3aed",
  rosa: "#db2777",
  preto: "#111111",
  branco: "#ffffff",
  cinza: "#6b7280",
  dourado: "#d4af37",
};

const TOKEN_ALIASES: Array<[RegExp, string]> = [
  [/prim(a|á)ria?|principal|destaque/i, "primary"],
  [/secund(a|á)ria?/i, "secondary"],
  [/fundo|background/i, "background"],
  [/texto|foreground/i, "foreground"],
  [/borda|border/i, "border"],
];

function normalize(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Planejador determinístico: cobre a maioria dos pedidos sem nenhuma IA. */
export function planCodeEdit(prompt: string): CodeEditOp[] | null {
  const raw = prompt.trim();
  const text = normalize(raw);
  const ops: CodeEditOp[] = [];

  const pathMatch = raw.match(/(?:no|em|do|arquivo)\s+([\w./-]+\.(?:tsx?|css|json|sql|md))/i);
  const path = pathMatch ? pathMatch[1] : undefined;

  // 1) Cores / tokens de tema.
  if (/(cor|color|tema)/.test(text)) {
    const hex = raw.match(/#[0-9a-fA-F]{3,8}/);
    const named = Object.keys(NAMED_COLORS).find((c) => text.includes(c));
    const value = hex ? hex[0] : named ? NAMED_COLORS[named] : null;
    if (value) {
      const alias = TOKEN_ALIASES.find(([re]) => re.test(text));
      ops.push({ kind: "setToken", token: alias ? alias[1] : "primary", value });
    }
  }

  // 2) Substituições textuais explícitas.
  const quoted = raw.match(/["“']([^"”']{1,120})["”']\s*(?:por|para|->|→)\s*["“']([^"”']{1,120})["”']/i);
  if (quoted) ops.push({ kind: "replaceText", from: quoted[1], to: quoted[2], path });

  if (!quoted) {
    const bare = raw.match(
      /(?:troque|trocar|substitua|substituir|renomeie|renomear|mude|mudar)\s+(?:o\s+|a\s+|de\s+)?(?:texto\s+|titulo\s+|título\s+|nome\s+)?(.{2,80}?)\s+(?:por|para)\s+(.{2,80})$/i,
    );
    if (bare && !/cor|color/i.test(bare[1])) {
      ops.push({ kind: "replaceText", from: bare[1].trim(), to: bare[2].trim().replace(/[.]$/, ""), path });
    }
  }

  return ops.length ? ops : null;
}

function applyToken(files: GeneratedFile[], op: Extract<CodeEditOp, { kind: "setToken" }>): string | null {
  const theme = files.find((f) => f.path === "src/theme.css");
  if (!theme) return null;
  for (const name of [`color-${op.token}`, op.token]) {
    const re = new RegExp(`(--${name}\\s*:\\s*)([^;]+)(;)`);
    if (!re.test(theme.content)) continue;
    theme.content = theme.content.replace(re, `$1${op.value}$3`);
    return `token --${name} definido para ${op.value}`;
  }
  return null;
}

function applyReplace(files: GeneratedFile[], op: Extract<CodeEditOp, { kind: "replaceText" }>): string | null {
  const targets = op.path ? files.filter((f) => f.path === op.path) : files.filter((f) => !f.path.startsWith("server/"));
  let hits = 0;
  for (const file of targets) {
    if (!file.content.includes(op.from)) continue;
    file.content = file.content.split(op.from).join(op.to);
    hits++;
  }
  return hits ? `"${op.from}" → "${op.to}" em ${hits} arquivo(s)` : null;
}

/** Aplicação cirúrgica das operações (cópia — nunca muta a entrada). */
export function applyCodeEdit(input: GeneratedFile[], ops: CodeEditOp[]): CodeEditOutcome {
  const files = input.map((f) => ({ ...f }));
  const changes: string[] = [];
  const rejected: string[] = [];

  for (const op of ops) {
    const detail = op.kind === "setToken" ? applyToken(files, op) : applyReplace(files, op);
    if (detail) changes.push(detail);
    else rejected.push(op.kind === "setToken" ? `token --${op.token} não encontrado` : `"${op.from}" não encontrado`);
  }

  return { files, applied: changes.length, changes, rejected };
}

function balanced(content: string): boolean {
  let curly = 0;
  let paren = 0;
  for (const ch of content) {
    if (ch === "{") curly++;
    else if (ch === "}") curly--;
    else if (ch === "(") paren++;
    else if (ch === ")") paren--;
    if (curly < 0 || paren < 0) return false;
  }
  return curly === 0 && paren === 0;
}

/** Gate pós-edição: estrutura íntegra + backend/cliente ainda em paridade. */
export function validateCodeEdit(before: GeneratedFile[], after: GeneratedFile[]): void {
  if (before.length !== after.length) throw new CodeEditError("FILE_SET_CHANGED", "conjunto de arquivos alterado");

  for (const file of after) {
    if (!file.content.trim()) throw new CodeEditError("EMPTY_FILE", `arquivo vazio após edição: ${file.path}`);
    if (/\b(TODO|FIXME)\b/.test(file.content)) {
      throw new CodeEditError("FORBIDDEN_MARKER", `marcador proibido em ${file.path}`);
    }
    if (/\.(ts|tsx)$/.test(file.path) && !balanced(file.content)) {
      throw new CodeEditError("SYNTAX_UNBALANCED", `estrutura desbalanceada em ${file.path}`);
    }
  }

  validateApiParity(after);
}

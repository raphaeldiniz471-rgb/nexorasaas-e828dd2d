/**
 * NEXORA V41 — SEMANTIC LEAKAGE AUDITOR (V40.1).
 *
 * Detecta quando metadado interno virou conteúdo publicado:
 * instrução → copy, rótulo → título, campo semântico → conteúdo,
 * prompt bruto no site, texto operacional, classificação, placeholder.
 */
import type { SemanticContext } from "../prompt-intelligence/types";
import type { CleanGenerationContext } from "../semantic-sanitizer/types";
import { INTERNAL_FIELDS, isUiLabel, looksLikeInstruction, normalize } from "../semantic-sanitizer/patterns";
import { extractMetadata, stripHtml } from "./rules";
import type { FidelityViolation } from "./types";

const PLACEHOLDER_RE = /\b(lorem ipsum|placeholder|texto de exemplo|insira aqui|seu texto aqui|tbd|todo:|undefined|\[\[?[a-z_]+\]?\]|\{\{[a-z_. ]+\}\})/i;

export function auditSemanticLeakage(
  html: string,
  ctx: SemanticContext,
  clean?: CleanGenerationContext,
): FidelityViolation[] {
  const v: FidelityViolation[] = [];
  const text = stripHtml(html);
  const n = normalize(text);
  const meta = extractMetadata(html);
  const headings = meta.headings.map((h) => h.trim()).filter(Boolean);

  const push = (code: string, severity: FidelityViolation["severity"], message: string, evidence: string, repair: string) => {
    v.push({ code, dimension: "content", severity, message, evidence: evidence.slice(0, 160), repair, provenance: "SYSTEM_GENERATED" });
  };

  // 1. Textos literais proibidos (instruções, frases internas, marca contaminada).
  for (const literal of clean?.forbiddenLiterals ?? []) {
    if (literal.length < 6) continue;
    if (n.includes(normalize(literal))) {
      push(
        "SEMANTIC_LEAKAGE_INSTRUCTION",
        "CRITICAL",
        "Texto operacional/instrução do usuário foi publicado como conteúdo do site.",
        literal,
        `Remova a frase "${literal}" do HTML. Use apenas o SIGNIFICADO dela; nunca o texto literal.`,
      );
    }
  }

  // 2. Nomes de campos internos publicados.
  for (const field of INTERNAL_FIELDS) {
    if (field.length < 6) continue;
    if (n.includes(` ${field} `) || normalize(meta.title).includes(field)) {
      push(
        "SEMANTIC_LEAKAGE_INTERNAL_FIELD",
        "CRITICAL",
        `Campo interno do contexto semântico ("${field}") apareceu no conteúdo publicado.`,
        field,
        `Remova qualquer menção a "${field}". Estruturas internas nunca são conteúdo.`,
      );
      break;
    }
  }

  // 3. Instrução transformada em título.
  for (const h of headings) {
    if (looksLikeInstruction(h) && normalize(h).split(" ").length >= 3) {
      push(
        "SEMANTIC_LEAKAGE_INSTRUCTION_HEADING",
        "CRITICAL",
        "Uma instrução do usuário virou título do site.",
        h,
        `Substitua o título "${h}" por uma chamada real do negócio, derivada dos fatos disponíveis.`,
      );
      break;
    }
  }

  // 4. Sensação/tom publicado literalmente (ex.: "Deseja Transmitir Proximidade").
  if (clean?.desiredFeeling) {
    const leak = headings.find((h) => /desej|quer\b|transmit/i.test(h) && normalize(h).includes(normalize(clean.desiredFeeling!)));
    if (leak) {
      push(
        "SEMANTIC_LEAKAGE_TONE_AS_COPY",
        "CRITICAL",
        "Preferência de tom/sensação foi publicada como texto literal.",
        leak,
        `A sensação "${clean.desiredFeeling}" deve aparecer apenas como tom, cor e ritmo — nunca como frase no site.`,
      );
    }
  }

  // 5. Rótulo interno usado como marca/copyright.
  const footer = /<footer[\s\S]*?<\/footer>/i.exec(html)?.[0] ?? "";
  const footerText = stripHtml(footer);
  const copyright = /(?:©|&copy;|copyright)\s*\d{0,4}\s*([^.|\n<]{2,60})/i.exec(footerText)?.[1]?.trim() ?? "";
  if (copyright) {
    const bad =
      isUiLabel(copyright) ||
      looksLikeInstruction(copyright) ||
      (clean?.desiredFeeling ? normalize(copyright).includes(normalize(clean.desiredFeeling)) : false) ||
      (clean?.brandName ? false : /desej|transmit|quero|criar site/i.test(copyright));
    if (bad) {
      push(
        "SEMANTIC_LEAKAGE_FOOTER",
        "CRITICAL",
        "O rodapé usa metadado/preferência no lugar da identidade da marca.",
        copyright,
        clean?.brandName
          ? `Use "© ${new Date().getFullYear()} ${clean.brandName}" no rodapé.`
          : "Use apenas o nome do projeto no copyright; nunca uma preferência, instrução ou classificação.",
      );
    }
  }

  // 6. Placeholders.
  const ph = PLACEHOLDER_RE.exec(text);
  if (ph) {
    push(
      "SEMANTIC_LEAKAGE_PLACEHOLDER",
      "HIGH",
      "Placeholder/texto de exemplo permaneceu no site.",
      ph[0],
      "Substitua por conteúdo real derivado do contexto, ou remova o bloco.",
    );
  }

  // 7. Prompt bruto publicado.
  const src = (ctx.sourcePrompt ?? "").trim();
  if (src.length >= 60) {
    const chunk = normalize(src).slice(0, 60);
    if (chunk && n.includes(chunk)) {
      push(
        "SEMANTIC_LEAKAGE_RAW_PROMPT",
        "CRITICAL",
        "O prompt bruto do usuário apareceu no conteúdo do site.",
        src.slice(0, 80),
        "Remova o trecho do pedido do HTML. O prompt serve para interpretação, nunca como banco de copy.",
      );
    }
  }

  return v;
}

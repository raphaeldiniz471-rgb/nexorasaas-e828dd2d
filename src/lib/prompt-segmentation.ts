/**
 * NEXORA — PROMPT SEGMENTATION
 * Separa, em qualquer prompt do criador, o que é IDENTIDADE (nome da marca /
 * negócio) do que é EXIGÊNCIA (funcionalidades, páginas, estilo, integrações).
 * Sem isso, prompts corridos ("barbearia moderna com agendamento e loja")
 * viravam nome do projeto inteiro.
 */

const deaccent = (s: string) =>
  String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Marcadores que iniciam EXIGÊNCIAS — tudo depois deles nunca é nome. */
const REQUIREMENT_MARKER =
  /\b(com|que tenha|que possua|que contenha|contendo|incluindo|inclua|precisa|preciso|quero|queria|desejo|deve|devera|devera|onde|para que|usando|utilizando|integrado|integrada|integracao|integrar|funcionalidade|funcionalidades|recurso|recursos|modulo|modulos|pagina|paginas|secao|secoes|tela|telas|sistema de|area de|painel de|cadastro de|controle de|alem disso|tambem|alem|alem de|sem)\b/;

/** Palavras que descrevem exigência/estilo e jamais compõem sozinhas um nome. */
const REQUIREMENT_WORD =
  /^(moderno|moderna|bonito|bonita|profissional|completo|completa|simples|responsivo|responsiva|elegante|minimalista|escuro|escura|claro|clara|premium|rapido|rapida|online|digital|institucional|agendamento|agendamentos|loja|ecommerce|catalogo|blog|contato|login|cadastro|pagamento|pagamentos|dashboard|painel|estoque|financeiro|fidelidade|chat|whatsapp|instagram|site|website|aplicativo|app|sistema|plataforma|landing|page)$/;

export type PromptSegments = {
  /** Trecho inicial que pode conter o nome do negócio. */
  identity: string;
  /** Frases de exigência declaradas pelo usuário. */
  requirements: string[];
  /** Prompt original normalizado. */
  raw: string;
};

/** Divide o prompt em identidade + exigências. */
export function segmentProjectPrompt(prompt: string): PromptSegments {
  const raw = String(prompt || "").replace(/\s+/g, " ").trim();
  if (!raw) return { identity: "", requirements: [], raw };

  const parts = raw
    .split(/[.;\n]+|,(?=\s*(?:e\s+)?[a-zà-ú])/i)
    .map((p) => p.trim())
    .filter(Boolean);

  const identityChunks: string[] = [];
  const requirements: string[] = [];
  let inRequirements = false;

  for (const part of parts) {
    const norm = deaccent(part.toLowerCase());
    const marker = norm.search(REQUIREMENT_MARKER);
    if (!inRequirements && marker > 0) {
      identityChunks.push(part.slice(0, marker).trim());
      const rest = part.slice(marker).trim();
      if (rest) requirements.push(rest);
      inRequirements = true;
      continue;
    }
    if (inRequirements || marker === 0) {
      inRequirements = true;
      requirements.push(part);
      continue;
    }
    identityChunks.push(part);
  }

  return {
    identity: identityChunks.join(" ").replace(/\s+/g, " ").trim(),
    requirements: requirements.filter(Boolean),
    raw,
  };
}

/** Trecho do prompt onde é legítimo procurar o nome da marca. */
export function identitySegment(prompt: string): string {
  const seg = segmentProjectPrompt(prompt);
  return seg.identity || seg.raw.split(/[.;\n]/)[0]?.trim() || "";
}

/** true quando o candidato a nome é, na verdade, uma exigência do usuário. */
export function looksLikeRequirement(candidate: string): boolean {
  const words = deaccent(String(candidate || "").toLowerCase())
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return true;
  return words.every((w) => REQUIREMENT_WORD.test(w));
}

/** Remove do candidato a nome as palavras que são exigência/estilo. */
export function stripRequirementWords(candidate: string): string {
  return String(candidate || "")
    .split(/\s+/)
    .filter((w) => w && !REQUIREMENT_WORD.test(deaccent(w.toLowerCase())))
    .join(" ")
    .trim();
}

/**
 * Detecta texto que é claramente um PEDIDO (frase do prompt) e nunca um nome
 * de marca — evita que o site nasça com o prompt inteiro como título.
 */
const SENTENCE_VERB =
  /\b(usa|use|usar|faz|faça|faca|fazer|cria|crie|criar|quero|queria|preciso|coloca|coloque|colocar|deixa|deixe|muda|mude|mudar|troca|troque|adiciona|adicione|adicionar|remove|remova|gera|gere|gerar|monta|monte|anexad[ao]s?|imagem|imagens|foto|fotos|fundo|background|site|website|aplicativo|app|p[áa]gina|landing)\b/i;

export function looksLikePromptSentence(text: string): boolean {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  if (!t) return true;
  if (t.length > 40) return true;
  if (/https?:\/\//i.test(t)) return true;
  const words = t.split(/\s+/);
  if (words.length > 4) return true;
  if (SENTENCE_VERB.test(t)) return true;
  if (looksLikeRequirement(t)) return true;
  return false;
}

/**
 * NOME EXPLÍCITO DO USUÁRIO — soberano.
 * Quando o criador diz como o site/app/empresa deve se chamar, esse nome é o
 * nome final: nenhum gerador, pool ou auditor pode substituí-lo.
 */
const EXPLICIT_NAME_PATTERNS: RegExp[] = [
  // aspas depois de qualquer verbo de nomeação
  /(?:se\s+cham(?:ar|a|e)|vai\s+se\s+chamar|ir[áa]\s+se\s+chamar|chamad[oa]|chame(?:-o|-a)?\s+de|batizad[oa]\s+de|nome\s+(?:do|da|de)\s+(?:site|projeto|empresa|marca|neg[óo]cio|aplicativo|app|loja)\s*(?:ser[áa]|é|e|:)?|nome\s*(?:ser[áa]|é|e|:)|marca\s*(?:ser[áa]|é|e|:)|empresa\s*(?:se\s+chama|é|e|:)|t[íi]tulo\s*(?:é|e|:))\s*["“']([^"”']{2,48})["”']/i,
  // sem aspas
  /(?:se\s+cham(?:ar|a|e)|vai\s+se\s+chamar|ir[áa]\s+se\s+chamar|chamad[oa]|chame(?:-o|-a)?\s+de|batizad[oa]\s+de|nome\s+(?:do|da|de)\s+(?:site|projeto|empresa|marca|neg[óo]cio|aplicativo|app|loja)\s*(?:ser[áa]|é|e|:)?|nome\s*(?:ser[áa]|é|e|:)|marca\s*(?:ser[áa]|é|e|:)|t[íi]tulo\s*(?:é|e|:))\s+([\p{Lu}\p{N}][\p{L}\p{N}&.'’-]*(?:\s+(?:de|do|da|dos|das|e|&)?\s*[\p{L}\p{N}&.'’-]+){0,3})/u,
];

const NAME_TAIL_NOISE =
  /\s+\b(com|que|e\s+que|para|onde|usando|utilizando|contendo|incluindo|preciso|quero|tenha|deve)\b.*$/i;

/** Retorna o nome que o usuário declarou explicitamente, ou null. */
export function extractExplicitBrandName(prompt: string): string | null {
  const raw = String(prompt || "").replace(/\s+/g, " ").trim();
  if (!raw) return null;
  for (const rx of EXPLICIT_NAME_PATTERNS) {
    const found = raw.match(rx)?.[1];
    if (!found) continue;
    const name = found
      .replace(/[.!?;:]\s.*$/s, "")
      .replace(NAME_TAIL_NOISE, "")
      .replace(/["“”'`]/g, "")
      .replace(/[.,;:!?]+$/, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!name || name.length < 2 || name.length > 48) continue;
    if (looksLikeRequirement(name)) continue;
    return name;
  }
  return null;
}

/** true quando o prompt declara explicitamente esse nome (protege de renomeações). */
export function isExplicitUserBrand(brand: string | null | undefined, prompt: string): boolean {
  const explicit = extractExplicitBrandName(prompt);
  if (!explicit || !brand) return false;
  const norm = (s: string) => deaccent(s.toLowerCase()).replace(/[^a-z0-9]+/g, " ").trim();
  return norm(explicit) === norm(brand);
}


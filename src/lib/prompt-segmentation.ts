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

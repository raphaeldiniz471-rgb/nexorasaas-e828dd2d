/**
 * NEXORA — INTENT PARSER SEMÂNTICO (Edit Engine V50).
 *
 * Traduz linguagem natural em operações do Change Engine, usando o mapa
 * semântico do projeto. Sem IDs técnicos, sem perguntas, sem regenerar site.
 * Resolve escopo (global / seção / elemento), referências naturais
 * ("essa seção", "o primeiro card", "o botão principal") e comandos compostos.
 */

import { NAMED_COLORS, normalizeColor, pageBackgroundCss } from "../site-chat-edit.server";
import { buildSemanticMap, selectorFor, type SectionRole, type SemanticMap } from "./semantic-map.server";
import type { ChangeOperation, ChangeScope, ChangeTarget } from "./change-engine.server";
import { buildQuestion, type EditQuestion } from "./disambiguation.server";
import { detectViewport } from "./viewport";
import { detectHighLevelGoal } from "./high-level.server";
import { parseContactIntent } from "./contact.server";
import { matchCatalog } from "./command-catalog.server";




export type EditSessionContext = {
  lastSectionId?: string | null;
  lastElementId?: string | null;
};

export type PlanOptions = {
  /** respostas de desambiguação: cláusula → ids de elementos/seções escolhidos */
  resolutions?: Record<string, string[]>;
  /** elemento selecionado diretamente no editor (contexto visual prioritário) */
  selectedElementId?: string | null;
  /** nome atual do site/negócio (fonte de verdade para renomear em todo o site) */
  brandName?: string | null;
};


export type SemanticPlan = {
  changes: ChangeOperation[];
  /** perguntas interativas para as cláusulas realmente ambíguas */
  questions: EditQuestion[];
  map: SemanticMap;
  session: EditSessionContext;
  /** rótulo único da ação lógica (agrupa tudo para undo/redo) */
  label: string;
};


const deburr = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

const SECTION_WORDS: Array<[RegExp, SectionRole]> = [
  [/\b(hero|topo|banner|primeira secao|inicio da pagina)\b/, "hero"],
  [/\b(cabecalho|header|menu|navbar)\b/, "header"],
  [/\b(rodape|footer)\b/, "footer"],
  [/\b(servico|servicos|cardapio|produtos?)\b/, "services"],
  [/\b(galeria|portfolio|fotos do trabalho)\b/, "gallery"],
  [/\b(sobre|quem somos|nossa historia)\b/, "about"],
  [/\b(depoimento|depoimentos|avaliacoes|testemunhos)\b/, "testimonials"],
  [/\b(equipe|time|profissionais)\b/, "team"],
  [/\b(processo|como funciona)\b/, "process"],
  [/\b(faq|duvidas|perguntas frequentes)\b/, "faq"],
  [/\b(localizacao|endereco|mapa|horarios?)\b/, "location"],
  [/\b(contato|fale conosco)\b/, "contact"],
  [/\b(precos?|planos?|tabela de valores)\b/, "pricing"],
  [/\b(chamada final|cta)\b/, "cta"],
  [/\b(beneficios|vantagens|diferenciais)\b/, "benefits"],
];

const ELEMENT_WORDS: Array<[RegExp, string, string]> = [
  // [regex, role, seletor global de fallback]
  [/\b(titulo|titulos|headline|h1)\b/, "title", "h1, h2"],
  [/\b(subtitulo|subtitulos|subheadline)\b/, "subtitle", "h3, h4"],
  [/\b(botao|botoes|cta principal|call to action)\b/, "button", "button, .btn, a[class*=btn]"],
  [/\b(imagem|imagens|foto|fotos)\b/, "image", "img"],
  [/\b(card|cards)\b/, "card", ".card, [class*=card]"],
  [/\b(preco|precos)\b/, "price", "[class*=price], [class*=preco]"],
  [/\b(link|links)\b/, "link", "a"],
  [/\b(texto|textos|paragrafo|paragrafos)\b/, "text", "p"],
];

const ORDINALS: Array<[RegExp, number]> = [
  [/\b(primeir[oa]|1[oaº°]?)\b/, 1],
  [/\b(segund[oa]|2[oaº°]?)\b/, 2],
  [/\b(terceir[oa]|3[oaº°]?)\b/, 3],
  [/\b(quart[oa]|4[oaº°]?)\b/, 4],
  [/\b(quint[oa]|5[oaº°]?)\b/, 5],
];

const SIZE_STEPS: Array<[RegExp, string]> = [
  [/\bmuito maior|bem maior\b/, "1.4em"],
  [/\bmaior|aument\w*|maiores\b/, "1.2em"],
  [/\bmuito menor|bem menor\b/, "0.7em"],
  [/\bmenor|diminu\w*|reduz\w*|menores\b/, "0.85em"],
];

const REFERENTIAL = /\b(essa|esta|dessa|desta|nessa|nesta|esse|este|desse|deste|nesse|neste|ai|aqui|mesma|mesmo)\b/;

function findColor(prompt: string, flat: string): string | null {
  const hex = /#([0-9a-f]{3}|[0-9a-f]{6})\b/i.exec(prompt)?.[0];
  if (hex) return normalizeColor(hex);
  const keys = Object.keys(NAMED_COLORS).sort((a, b) => b.length - a.length);
  const key = keys.find((k) => flat.includes(k));
  return key ? NAMED_COLORS[key]! : null;
}

function quoted(prompt: string): string[] {
  const out: string[] = [];
  const re = /["“”']([^"“”']{2,200})["“”']/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(prompt)) !== null) out.push(m[1]!.trim());
  return out;
}

/** Quebra comandos compostos em cláusulas independentes. */
export function splitClauses(prompt: string): string[] {
  const protectedQuotes: string[] = [];
  const masked = prompt.replace(/["“”'][^"“”']{2,200}["“”']/g, (q) => {
    protectedQuotes.push(q);
    return `\u0000${protectedQuotes.length - 1}\u0000`;
  });
  const parts = masked
    .split(/\s*[;\n]+\s*|\s*,\s*(?=(?:e\s+)?(?:troc|troq|mud|deix|coloc|remov|tir|apag|adicion|aument|diminu|alinh|centraliz|poe|bota))|\s+e\s+(?=(?:troc|troq|mud|deix|coloc|remov|tir|apag|adicion|aument|diminu|alinh|centraliz))/i)
    .map((p) => p.trim())
    .filter((p) => p.length > 2);
  const restore = (s: string) => s.replace(/\u0000(\d+)\u0000/g, (_, i) => protectedQuotes[Number(i)] ?? "");
  return (parts.length ? parts : [masked]).map(restore);
}

function findSection(flat: string, map: SemanticMap, session: EditSessionContext) {
  const ordinal = ORDINALS.find(([re]) => re.test(flat))?.[1];
  for (const [re, role] of SECTION_WORDS) {
    if (re.test(flat)) {
      const list = map.sections.filter((s) => s.role === role);
      if (list.length) return list[Math.min((ordinal ?? 1) - 1, list.length - 1)]!;
    }
  }
  if (/\bsecao|secoes|parte|area|bloco\b/.test(flat)) {
    if (ordinal) {
      const body = map.sections.filter((s) => s.role !== "header" && s.role !== "footer");
      if (body[ordinal - 1]) return body[ordinal - 1]!;
    }
    if (/\bultima\b/.test(flat)) return map.sections[map.sections.length - 1] ?? null;
  }
  if (REFERENTIAL.test(flat) && session.lastSectionId) {
    return map.sections.find((s) => s.id === session.lastSectionId) ?? null;
  }
  return null;
}

function isGlobal(flat: string): boolean {
  return /\b(todos|todas|o site inteiro|todo o site|em tudo|geral|identidade visual|site todo)\b/.test(flat);
}

/** Resolve o alvo de uma cláusula. */
function resolveTarget(
  flat: string,
  map: SemanticMap,
  session: EditSessionContext,
): { target: ChangeTarget; elementRole: string | null; sectionId: string | null; elementId: string | null } {
  const section = findSection(flat, map, session);
  const elWord = ELEMENT_WORDS.find(([re]) => re.test(flat));
  const elementRole = elWord?.[1] ?? null;
  const ordinal = ORDINALS.find(([re]) => re.test(flat))?.[1];
  const global = isGlobal(flat);
  const principal = /\bprincipal|primario\b/.test(flat);
  const plural = elWord ? /s\b/.test(elWord[0].exec(flat)?.[0] ?? "") : false;

  // Plural dentro de uma seção ("os textos dessa seção") → escopo da SEÇÃO.
  if (elementRole && plural && section && !global && !ordinal && !principal) {
    return {
      target: {
        kind: "section",
        id: section.id,
        selector: `${selectorFor(section.id)} ${elWord![2]}`,
        label: `${labelFor(elementRole, section.role)}`,
      },
      elementRole,
      sectionId: section.id,
      elementId: null,
    };
  }

  if (elementRole && !global) {
    const pool = (section ? section.elements : map.elements).filter((e) => e.role === elementRole);
    const pick =
      pool[(ordinal ?? (principal ? 1 : 0)) - 1] ??
      (section || principal || ordinal || !plural ? pool[0] : undefined) ??
      (REFERENTIAL.test(flat) && session.lastElementId
        ? map.elements.find((e) => e.id === session.lastElementId)
        : undefined);
    if (pick) {
      return {
        target: {
          kind: "element",
          id: pick.id,
          selector: selectorFor(pick.id),
          label: labelFor(elementRole, pick.sectionRole),
        },
        elementRole,
        sectionId: pick.sectionId,
        elementId: pick.id,
      };
    }
  }

  if (section && !elementRole) {
    return {
      target: {
        kind: "section",
        id: section.id,
        selector: selectorFor(section.id),
        label: sectionLabel(section.role),
      },
      elementRole: null,
      sectionId: section.id,
      elementId: null,
    };
  }

  if (elementRole) {
    const fallback = elWord![2];
    return {
      target: { kind: "global", selector: fallback, label: labelFor(elementRole, null) },
      elementRole,
      sectionId: null,
      elementId: null,
    };
  }

  return {
    target: { kind: "global", selector: "body", label: "o site" },
    elementRole: null,
    sectionId: null,
    elementId: null,
  };
}

function sectionLabel(role: SectionRole): string {
  const map: Record<string, string> = {
    hero: "a seção principal",
    header: "o cabeçalho",
    footer: "o rodapé",
    services: "a seção de serviços",
    gallery: "a galeria",
    about: "a seção sobre",
    testimonials: "os depoimentos",
    team: "a equipe",
    process: "o processo",
    faq: "as dúvidas",
    location: "a localização",
    contact: "o contato",
    pricing: "os preços",
    cta: "a chamada final",
    benefits: "os diferenciais",
    experience: "a experiência",
    section: "a seção",
  };
  return map[role] ?? "a seção";
}

function labelFor(role: string, sectionRole: SectionRole | null): string {
  const base: Record<string, string> = {
    title: "o título",
    subtitle: "o subtítulo",
    text: "o texto",
    button: "o botão",
    image: "a imagem",
    card: "o card",
    price: "o preço",
    link: "o link",
  };
  const l = base[role] ?? "o elemento";
  return sectionRole ? `${l} de ${sectionLabel(sectionRole).replace(/^(a|o|os|as) /, "")}` : l;
}

const AMBIGUOUS_ROLES = new Set(["button", "image", "card", "link", "price"]);

const DESTRUCTIVE = /\b(remov\w*|remova|tira|tire|apag\w*|delet\w*|exclu\w*)\b/;

const NOUNS: Record<string, string> = {
  title: "título",
  subtitle: "subtítulo",
  text: "texto",
  button: "botão",
  image: "imagem",
  card: "card",
  price: "preço",
  link: "link",
};

/** Pista textual do alvo: "o botão Agendar" → "agendar". */
function labelHint(flat: string, matched: string): string | null {
  if (!matched) return null;
  const idx = flat.indexOf(matched);
  if (idx < 0) return null;
  const rest = flat
    .slice(idx + matched.length)
    .trim()
    .replace(/^(?:que\s+(?:diz|fala|tem|mostra)|com\s+(?:o\s+)?texto|chamad[oa])\s+/, "");
  const m = /^([a-z0-9á-ú][a-z0-9á-ú ]{1,30}?)(?:\s+(?:para|por|em|no|na|de|do|da|dessa|desta|desse|deste|com|fica|deve)\b|$)/.exec(
    rest,
  );
  const hint = m?.[1]?.trim();
  return hint && hint.length >= 3 ? hint : null;
}

/**
 * DESAMBIGUAÇÃO: só pergunta quando existe mais de uma leitura razoável.
 * Retorna null (executa direto) quando o contexto já resolve o alvo.
 */
function detectAmbiguity(
  clause: string,
  flat: string,
  map: SemanticMap,
  session: EditSessionContext,
): EditQuestion | null {
  if (isGlobal(flat)) return null;
  const elWord = ELEMENT_WORDS.find(([re]) => re.test(flat));
  if (!elWord) return null;
  const role = elWord[1];
  // Títulos/textos seguem a hierarquia natural em mudanças seguras, mas uma
  // remoção nunca escolhe silenciosamente entre vários alvos possíveis.
  const destructive = DESTRUCTIVE.test(flat);
  if (!AMBIGUOUS_ROLES.has(role) && !(destructive && ["title", "subtitle", "text"].includes(role))) return null;
  if (ORDINALS.some(([re]) => re.test(flat))) return null;
  if (/\bprincipal|primario\b/.test(flat)) return null;
  if (findSection(flat, map, session)) return null;

  const matched = elWord[0].exec(flat)?.[0] ?? "";
  const plural = /s\b/.test(matched);
  if (plural && !destructive) return null;
  if (REFERENTIAL.test(flat) && session.lastElementId) return null;

  let pool = map.elements.filter((e) => e.role === role);
  const hint = quoted(clause)[0] ?? labelHint(flat, matched);
  if (hint) {
    const h = deburr(hint);
    const narrowed = pool.filter((e) => deburr(e.text).includes(h));
    if (narrowed.length) pool = narrowed;
  }
  if (pool.length < 2) return null;
  pool = pool.slice(0, 6);

  const noun = NOUNS[role] ?? "elemento";
  const candidates = pool.map((e) => {
    const txt = e.text.trim().slice(0, 40);
    const where = sectionLabel(e.sectionRole).replace(/^(a|o|os|as) /, "");
    const nounCap = noun.charAt(0).toUpperCase() + noun.slice(1);
    return { id: e.id, label: `${nounCap}${txt ? ` “${txt}”` : ""} — ${where}` };
  });

  return buildQuestion({
    clause,
    candidates,
    actionLabel: destructive ? "remoção" : "essa alteração",
    targetNoun: noun,
    allowMultiple: !destructive,
    destructive,
  });
}

/** Pedido de renomear o site/negócio (vale para a página inteira). */
const RENAME_RE =
  /\b(nome\b|renome\w+|renomear|cham(?:a|e|ar|ado)\b|batiz\w+)/;

/** Nome atual da marca: prioriza o cadastro, depois o topo do site e o <title>. */
function currentBrand(map: SemanticMap, brand?: string | null): string {
  const fromProject = (brand ?? "").trim();
  const generic = /^(novo projeto|novo site|sem titulo|untitled)$/i.test(fromProject);
  if (fromProject.length >= 2 && !generic && map.html.toLowerCase().includes(fromProject.toLowerCase())) return fromProject;
  const header = map.sections.find((s) => s.role === "header");
  const cand = header?.elements.find(
    (e) => e.text.trim().length >= 2 && e.text.trim().length <= 40 && !/^(menu|inicio|home|contato)$/i.test(e.text.trim()),
  );
  if (cand) return cand.text.trim();
  const title = /<title[^>]*>([^<]{2,90})<\/title>/i.exec(map.html)?.[1] ?? "";
  const titleBrand = title.split(/[|—–-]/)[0]?.trim() ?? "";
  return titleBrand || (!generic ? fromProject : "");
}

/** Elementos que NÃO são o nome do site (evita renomear a página inteira). */
const RENAME_BLOCKERS =
  /\b(botao|titulo|subtitulo|secao|campo|aba|menu|link|arquivo|imagem|foto|card|formulario|plano|servico|produto|depoimento|chamada|frase|texto|headline|slogan)\b/;

/** Limpa aspas/pontuação do nome informado. */
function cleanName(raw: string): string {
  return raw.replace(/^["“”']+|["“”'.!]+$/g, "").trim();
}

/** Novo nome informado sem aspas: "mude o nome do site para Navalha de Ouro". */
function nameAfterPara(clause: string): string {
  const text = clause.trim();
  const m = /\b(?:nome (?:d[ao]) (?:empresa|negocio|site|marca|projeto|pagina|estabelecimento|loja|barbearia|clinica|restaurante)\s+(?:para|pra|:)|cham(?:a|e|ar)(?:\s+o\s+site)?\s+(?:de|como)|renome\w*\s+(?:o\s+site\s+)?(?:para|pra|como)|batiz\w*\s+(?:o\s+site\s+)?(?:de|como))\s+(.{2,60})$/i.exec(text);
  if (m) return cleanName(m[1] ?? "");
  // Tolerante a erros de digitação: "muda o nome ee barbearia X para Y".
  const loose = /\bnome\b.*?\b(?:para|pra|por|:)\s+(.{2,60})$/i.exec(text);
  if (loose) return cleanName(loose[1] ?? "");
  return "";
}

/** Nome antigo citado no próprio pedido: "muda o nome de X para Y". */
function nameBeforePara(clause: string): string {
  const m = /\bnome\s+(?:d[aoe]{1,2}|ee|de|do|da)?\s*(.{2,60}?)\s+(?:para|pra|por)\s+/i.exec(clause.trim());
  const raw = cleanName(m?.[1] ?? "");
  if (!raw) return "";
  if (/^(site|empresa|negocio|marca|projeto|pagina|estabelecimento|loja)$/i.test(deburr(raw))) return "";
  return raw;
}

/**
 * Constrói as operações de uma cláusula, já com o escopo de dispositivo
 * aplicado (um pedido só para celular nunca altera o computador).
 */
function planClause(
  clause: string,
  map: SemanticMap,
  session: EditSessionContext,
  forcedId?: string,
  brand?: string | null,
): { changes: ChangeOperation[]; session: EditSessionContext; question?: EditQuestion } {
  const viewport = detectViewport(clause);
  const r = planClauseCore(clause, map, session, forcedId, brand);
  if (viewport) {
    r.changes = r.changes.map((c) => ({ ...c, meta: { ...(c.meta ?? {}), viewport } }));
  }
  return r;
}

function planClauseCore(
  clause: string,
  map: SemanticMap,
  session: EditSessionContext,
  forcedId?: string,
  brand?: string | null,
): { changes: ChangeOperation[]; session: EditSessionContext; question?: EditQuestion } {
  const flat = deburr(clause);
  const quotes = quoted(clause);
  const color = findColor(clause, flat);

  /* RENOMEAR O SITE — escopo global, sem procurar seção nem perguntar. */
  if (RENAME_RE.test(flat) && !color && !RENAME_BLOCKERS.test(flat)) {
    const newName = (quotes[quotes.length - 1] ?? nameAfterPara(clause)).trim();
    const current = nameBeforePara(clause) || currentBrand(map, brand);
    if (newName) {
      return {
        changes: [
          {
            op: "UPDATE_SITE_NAME",
            target: { kind: "global", selector: "body", label: "o site inteiro" },
            property: "text",
            old_value: current,
            new_value: newName,
            reason: clause.trim().slice(0, 160),
            confidence: 0.97,
            affected_scope: "global",
            meta: { brand: newName },
          },
        ],
        session,
      };
    }
  }

  /* OBJETIVOS DE ALTO NÍVEL — "mais premium", "arruma o celular",
   * "melhore a conversão": intenção sem propriedade técnica. */
  const goal = detectHighLevelGoal(clause);
  if (goal && !quotes.length) {
    return {
      changes: [
        {
          op: "APPLY_GOAL",
          target: { kind: "global", selector: "body", label: "o site" },
          reason: clause.trim().slice(0, 160),
          confidence: 0.88,
          affected_scope: "global",
          new_value: goal,
          meta: { goal },
        },
      ],
      session,
    };
  }

  /* TROCA EM MASSA DE COR — "troque todo o azul por preto". */
  if (/\b(troc|troq|substitu|mud)/.test(flat) && /\bpor\b/.test(flat)) {
    const [leftRaw = "", rightRaw = ""] = flat.split(/\bpor\b/);
    const from = findColor(leftRaw, leftRaw);
    const to = findColor(rightRaw, rightRaw);
    if (from && to && from !== to) {
      return {
        changes: [
          {
            op: "REPLACE_COLOR_ALL",
            target: { kind: "global", selector: "body", label: "o site inteiro" },
            property: "color",
            old_value: from,
            new_value: to,
            reason: clause.trim().slice(0, 160),
            confidence: 0.93,
            affected_scope: "global",
          },
        ],
        session,
      };
    }
  }

  /* CONTATO — WhatsApp, telefone, e-mail, Instagram e endereço (sempre global). */
  const contact = parseContactIntent(clause);
  if (contact) {
    return {
      changes: [
        {
          op: "UPDATE_CONTACT",
          target: { kind: "global", selector: "body", label: "as informações de contato" },
          property: contact.kind,
          new_value: contact.value,
          reason: clause.trim().slice(0, 160),
          confidence: 0.96,
          affected_scope: "global",
          meta: { contact },
        },
      ],
      session,
    };
  }

  /* SEO — título e descrição da página. */

  if (/\b(seo|meta description|meta descricao|descricao do google|titulo da pagina|title da pagina)\b/.test(flat) && quotes.length) {
    const field = /\bdescri/.test(flat) ? "description" : "title";
    return {
      changes: [
        {
          op: "SET_SEO",
          target: { kind: "global", selector: "head", label: "o site" },
          property: field,
          new_value: quotes[quotes.length - 1]!,
          reason: clause.trim().slice(0, 160),
          confidence: 0.95,
          affected_scope: "global",
          meta: { field },
        },
      ],
      session,
    };
  }

  if (!forcedId) {
    const question = detectAmbiguity(clause, flat, map, session);
    if (question) return { changes: [], session, question };
  }

  const forcedEl = forcedId ? map.elements.find((e) => e.id === forcedId) : null;
  const forcedSec = forcedId && !forcedEl ? map.sections.find((s) => s.id === forcedId) : null;
  const resolved = forcedEl
    ? {
        target: {
          kind: "element" as const,
          id: forcedEl.id,
          selector: selectorFor(forcedEl.id),
          label: labelFor(forcedEl.role, forcedEl.sectionRole),
        },
        elementRole: forcedEl.role as string,
        sectionId: forcedEl.sectionId,
        elementId: forcedEl.id,
      }
    : forcedSec
      ? {
          target: {
            kind: "section" as const,
            id: forcedSec.id,
            selector: selectorFor(forcedSec.id),
            label: sectionLabel(forcedSec.role),
          },
          elementRole: null as string | null,
          sectionId: forcedSec.id,
          elementId: null as string | null,
        }
      : resolveTarget(flat, map, session);
  const { target } = resolved;

  const scope: ChangeScope = target.kind;
  const changes: ChangeOperation[] = [];
  const nextSession: EditSessionContext = {
    lastSectionId: resolved.sectionId ?? session.lastSectionId ?? null,
    lastElementId: resolved.elementId ?? session.lastElementId ?? null,
  };

  const base = { target, reason: clause.trim().slice(0, 160), affected_scope: scope, confidence: 0.9 } as const;

  /* Remoção / ocultação. */
  if (/\b(remov\w*|remova|tira|tire|apag\w*|delet\w*|exclu\w*|escond\w*|oculta\w*)\b/.test(flat)) {
    const isSection = target.kind === "section";
    changes.push({
      ...base,
      op: isSection ? "REMOVE_SECTION" : "REMOVE_ELEMENT",
      property: "display",
      old_value: "visible",
      new_value: "none",
    });
    return { changes, session: nextSession };
  }

  /* Movimentação de seção. */
  if (/\b(mov\w+|sub\w+ (a|o)|desc\w+ (a|o)|reorden\w+|passa\w+ para|antes de|depois de)\b/.test(flat) && target.id) {
    const direction = /\btopo|inicio|primeir/.test(flat)
      ? "start"
      : /\bfinal|fim|ultim/.test(flat)
        ? "end"
        : /\bbaixo|desc/.test(flat)
          ? "down"
          : "up";
    changes.push({ ...base, op: "MOVE_SECTION", meta: { direction }, new_value: direction });
    return { changes, session: nextSession };
  }

  /* Duplicar. */
  if (/\b(duplic\w+|copi\w+)\b/.test(flat) && target.id) {
    changes.push({ ...base, op: "DUPLICATE_ELEMENT" });
    return { changes, session: nextSession };
  }

  /* Nova seção. */
  const ADD_KINDS: Array<[RegExp, string]> = [
    [/\bdepoiment|avaliac|testemunh/, "depoimentos"],
    [/\bfaq|duvidas|perguntas/, "faq"],
    [/\bprecos?|planos?/, "precos"],
    [/\bcontato|fale conosco/, "contato"],
    [/\bgaleria|portfolio/, "galeria"],
    [/\bsobre|quem somos/, "sobre"],
    [/\bequipe|time|profissionais/, "equipe"],
    [/\bhorario|funcionamento/, "horarios"],
    [/\bbeneficios|vantagens|diferenciais/, "beneficios"],
    [/\bcta|chamada/, "cta"],
  ];
  if (/\b(adicion\w+|acrescent\w+|cri\w+|inclu\w+|insir\w+|coloq\w+ uma secao)\b/.test(flat)) {
    const kind = ADD_KINDS.find(([re]) => re.test(flat))?.[1];
    if (kind) {
      const position = /\btopo|inicio|primeir/.test(flat) ? "start" : "end";
      changes.push({
        ...base,
        op: "ADD_SECTION",
        target: { kind: "global", selector: "body", label: "o site" },
        affected_scope: "global",
        meta: { kind, position },
        new_value: kind,
      });
      return { changes, session: nextSession };
    }
  }

  /* Troca de texto. */
  const wantsText =
    quotes.length > 0 && /\b(troc|troq|mud|substitu|renome|escrev|alter|coloc|deix)\w*/.test(flat) && !color;
  if (wantsText) {
    const newText = quotes[quotes.length - 1]!;
    let current = quotes.length >= 2 ? quotes[0]! : "";
    if (!current && resolved.elementId) {
      current = map.elements.find((e) => e.id === resolved.elementId)?.text ?? "";
    }
    if (!current && target.kind === "section" && target.id) {
      const sec = map.sections.find((s) => s.id === target.id);
      current = sec?.title ?? "";
    }
    if (current && current !== newText) {
      const isName = /\bnome (da|do) (empresa|negocio|site|marca)\b/.test(flat);
      const isContact = /\b(telefone|whatsapp|email|e-mail|endereco)\b/.test(flat);
      changes.push({
        ...base,
        op: isName ? "UPDATE_SITE_NAME" : isContact ? "UPDATE_CONTACT" : target.kind === "element" && resolved.elementRole === "button" ? "SET_BUTTON_LABEL" : "SET_TEXT",
        property: "text",
        old_value: current,
        new_value: newText,
        affected_scope: isName || isContact ? "global" : scope,
        confidence: quotes.length >= 2 ? 0.95 : 0.85,
      });
      return { changes, session: nextSession };
    }
  }

  /* Cores. */
  const wantsBg = /\b(fundo|background|plano de fundo)\b/.test(flat);
  const moodBg = !color && /\bfundo (escur[oa]|clar[oa])\b/.test(flat)
    ? (/escur/.test(flat) ? "#0b0b0d" : "#ffffff")
    : null;
  const effectiveColor = color ?? moodBg;
  if (effectiveColor && (wantsBg || /\b(cor|cores|pinta|pintar|deix|troc|mud|coloc)\w*/.test(flat))) {
    if (wantsBg && target.kind === "global" && target.selector === "body") {
      changes.push({
        ...base,
        op: "UPDATE_GLOBAL_STYLE",
        property: "background",
        new_value: pageBackgroundCss(effectiveColor),
        affected_scope: "global",
      });
    } else if (wantsBg) {
      changes.push({ ...base, op: "SET_BACKGROUND", property: "background-color", new_value: effectiveColor });
    } else if (resolved.elementRole === "button") {
      changes.push({ ...base, op: "SET_BUTTON_STYLE", property: "background-color", new_value: effectiveColor });
    } else {
      changes.push({ ...base, op: "SET_COLOR", property: "color", new_value: effectiveColor });
    }
    return { changes, session: nextSession };
  }

  /* Imagem. */
  const urlInPrompt = /https?:\/\/[^\s"'<>]+\.(?:jpg|jpeg|png|webp|avif)(?:\?[^\s"'<>]*)?/i.exec(clause)?.[0];
  if (resolved.elementRole === "image" && /\b(troc|troq|mud|substitu|coloc|atualiz|outra|nova)\w*/.test(flat)) {
    const el = resolved.elementId ? map.elements.find((e) => e.id === resolved.elementId) : null;
    changes.push({
      ...base,
      op: "SET_IMAGE",
      property: "src",
      new_value: urlInPrompt ?? "banco de mídia",
      meta: {
        ...(urlInPrompt ? { url: urlInPrompt } : {}),
        ...(el ? { index: el.globalIndex } : {}),
        ...(quotes[0] ? { query: quotes[0] } : {}),
      },
    });
    return { changes, session: nextSession };
  }

  /* Tamanho. */
  const px = /(\d{1,3})\s*px/.exec(flat)?.[1];
  const step = SIZE_STEPS.find(([re]) => re.test(flat))?.[1];
  if ((px || step) && /\b(fonte|letra|texto|titulo|tamanho|maior|menor|aument|diminu|reduz)\w*/.test(flat)) {
    changes.push({ ...base, op: "SET_SIZE", property: "font-size", new_value: px ? `${px}px` : step! });
    return { changes, session: nextSession };
  }

  /* Espaçamento. */
  if (/\b(mais espac\w*|mais respiro|menos espac\w*|mais compact\w*)\b/.test(flat)) {
    const value = /\bmenos|compact/.test(flat) ? "24px" : "72px";
    changes.push({ ...base, op: "SET_SPACING", property: "padding", new_value: value });
    return { changes, session: nextSession };
  }

  /* Alinhamento. */
  if (/\b(centraliz\w*|ao centro|no centro)\b/.test(flat)) {
    changes.push({ ...base, op: "SET_ALIGNMENT", property: "text-align", new_value: "center" });
    return { changes, session: nextSession };
  }
  if (/\balinh\w* (a|à) esquerda\b/.test(flat)) {
    changes.push({ ...base, op: "SET_ALIGNMENT", property: "text-align", new_value: "left" });
    return { changes, session: nextSession };
  }
  if (/\balinh\w* (a|à) direita\b/.test(flat)) {
    changes.push({ ...base, op: "SET_ALIGNMENT", property: "text-align", new_value: "right" });
    return { changes, session: nextSession };
  }

  /* Link (inclui WhatsApp, telefone, e-mail e Instagram). */
  const link = /https?:\/\/[^\s"'<>]+/.exec(clause)?.[0];
  const phone = /(?:\+?55\s*)?\(?\d{2}\)?\s*9?\d{4}[-\s]?\d{4}/.exec(clause)?.[0];
  const mail = /[\w.+-]+@[\w-]+\.[\w.]+/.exec(clause)?.[0];
  const wantsLink = /\b(link|url|aponta\w*|direcion\w*|leve para|whatsapp|zap|instagram|telefone|e-?mail)\b/.test(flat);
  if (wantsLink && (link || phone || mail) && !urlInPrompt) {
    const href = link
      ? link
      : mail
        ? `mailto:${mail}`
        : /\bwhats|zap\b/.test(flat)
          ? `https://wa.me/55${(phone ?? "").replace(/\D/g, "").slice(-11)}`
          : `tel:+55${(phone ?? "").replace(/\D/g, "").slice(-11)}`;
    changes.push({ ...base, op: "SET_LINK", property: "href", new_value: href });
    return { changes, session: nextSession };
  }

  /* Tipografia (peso, entrelinha, espaçamento entre letras, caixa, fonte). */
  const typo: string[] = [];
  if (/\b(negrito|mais fort\w*|bold|mais pesad\w*)\b/.test(flat)) typo.push("font-weight:800 !important;");
  if (/\b(mais fin\w*|leve|light|menos pesad\w*)\b/.test(flat)) typo.push("font-weight:300 !important;");
  if (/\b(italico|italica)\b/.test(flat)) typo.push("font-style:italic !important;");
  if (/\b(maiuscul\w*|caixa alta)\b/.test(flat)) typo.push("text-transform:uppercase !important;");
  if (/\b(minuscul\w*|caixa baixa|sem caixa alta)\b/.test(flat)) typo.push("text-transform:none !important;");
  if (/\b(entrelinha|espaco entre linhas|line height)\b/.test(flat))
    typo.push(`line-height:${/\bmenor|menos/.test(flat) ? "1.25" : "1.8"} !important;`);
  if (/\b(espaco entre (as )?letras|letter spacing|espacament\w* das letras)\b/.test(flat))
    typo.push(`letter-spacing:${/\bmenor|menos/.test(flat) ? "-.02em" : ".06em"} !important;`);
  if (typo.length) {
    changes.push({ ...base, op: "SET_TYPOGRAPHY", property: "typography", new_value: typo.join(""), meta: { decls: typo.join("") } });
    return { changes, session: nextSession };
  }

  /* Cantos e sombras. */
  const radiusPx = /\b(?:borda|cantos?|arredond\w*|radius)\b[^.]*?(\d{1,3})\s*px/.exec(flat)?.[1];
  if (radiusPx || /\b(arredond\w*|cantos? redond\w*)\b/.test(flat)) {
    changes.push({ ...base, op: "SET_RADIUS", property: "border-radius", new_value: radiusPx ? `${radiusPx}px` : "16px" });
    return { changes, session: nextSession };
  }
  if (/\bcantos? ret\w*|sem arredond\w*|quadrad\w*\b/.test(flat)) {
    changes.push({ ...base, op: "SET_RADIUS", property: "border-radius", new_value: "0" });
    return { changes, session: nextSession };
  }
  if (/\bsombra\b/.test(flat)) {
    const none = /\b(sem|remov\w*|tir\w*|nenhuma)\b/.test(flat);
    changes.push({
      ...base,
      op: "SET_SHADOW",
      property: "box-shadow",
      new_value: none ? "none" : /\bfort\w*|marcad\w*/.test(flat) ? "0 24px 60px rgba(0,0,0,.24)" : "0 10px 28px rgba(0,0,0,.12)",
    });
    return { changes, session: nextSession };
  }

  /* Altura (hero mais alto, seção mais baixa). */
  const heightPx = /(\d{2,4})\s*(?:px|vh)/.exec(flat)?.[0];
  if (/\b(mais alt\w*|mais baix\w*|altura)\b/.test(flat)) {
    const value = heightPx
      ? heightPx.replace(/\s+/g, "")
      : /\bmais baix\w*/.test(flat)
        ? "48vh"
        : "82vh";
    changes.push({ ...base, op: "SET_HEIGHT", property: "min-height", new_value: value });
    return { changes, session: nextSession };
  }

  /* Largura / container. */
  if (/\b(mais larg\w*|mais estreit\w*|largura)\b/.test(flat)) {
    changes.push({
      ...base,
      op: "SET_WIDTH",
      property: "width",
      new_value: /\bmais estreit\w*/.test(flat) ? "900px" : "100%",
    });
    return { changes, session: nextSession };
  }

  /* Mostrar de volta. */
  if (/\b(mostr\w*|exib\w*|restaur\w*|traz\w* de volta)\b/.test(flat)) {
    changes.push({ ...base, op: "SHOW_ELEMENT", property: "display", new_value: "revert" });
    return { changes, session: nextSession };
  }

  /* Catálogo universal de comandos (última camada determinística). */
  const cat = matchCatalog(flat);
  if (cat) {
    changes.push({
      ...base,
      op: cat.op,
      ...(cat.property ? { property: cat.property } : {}),
      new_value: cat.new_value ?? cat.decls ?? "",
      ...(cat.decls ? { meta: { ...(base as { meta?: Record<string, unknown> }).meta, decls: cat.decls } } : {}),
      confidence: 0.8,
    });
    return { changes, session: nextSession };
  }

  return { changes, session: nextSession };

}

/**
 * Planeja todas as alterações de uma mensagem (comandos compostos incluídos).
 * Cláusulas claras viram operações; cláusulas ambíguas viram perguntas — sem
 * bloquear o que já pode ser aplicado com segurança.
 */
export function planSemanticChanges(
  prompt: string,
  html: string,
  session: EditSessionContext = {},
  options: PlanOptions = {},
): SemanticPlan | null {
  const map = buildSemanticMap(html);
  const clauses = splitClauses(prompt);
  const changes: ChangeOperation[] = [];
  const questions: EditQuestion[] = [];
  // CONTEXTO VISUAL: elemento selecionado no editor tem prioridade.
  let ctx: EditSessionContext = options.selectedElementId
    ? { ...session, lastElementId: options.selectedElementId }
    : session;

  const normalizedResolutions = new Map<string, string[]>();
  for (const [key, ids] of Object.entries(options.resolutions ?? {})) {
    normalizedResolutions.set(deburr(key), ids);
  }

  for (const clause of clauses) {
    const picked =
      options.resolutions?.[clause.trim()] ??
      options.resolutions?.[clause] ??
      normalizedResolutions.get(deburr(clause)) ??
      null;
    if (picked && picked.length) {
      for (const id of picked) {
        const r = planClause(clause, map, ctx, id, options.brandName ?? null);
        ctx = r.session;
        changes.push(...r.changes);
      }
      continue;
    }
    const r = planClause(clause, map, ctx, undefined, options.brandName ?? null);
    ctx = r.session;
    changes.push(...r.changes);
    if (r.question) questions.push(r.question);
  }

  if (!changes.length && !questions.length) return null;

  const label =
    changes.length > 1
      ? `Alteração combinada (${changes.length} ajustes)`
      : changes.length === 1
        ? `${changes[0]!.op.replace(/_/g, " ").toLowerCase()} em ${changes[0]!.target.label}`
        : "Aguardando definição do alvo";

  return { changes, questions, map, session: ctx, label };
}


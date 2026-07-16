/**
 * VALIDADOR DE COERÊNCIA POR NICHO — a Biblioteca Oficial de Nichos é tratada
 * como BASE DE CONHECIMENTO (recomendações), não como contrato rígido.
 *
 * O validador NÃO exige nomes exatos de módulos/entidades/páginas.
 * Valida apenas:
 *   1. Estrutura mínima de todo SaaS: landing + auth + dashboard.
 *   2. Coerência semântica com o nicho (fuzzy match por palavra-raiz).
 *   3. Ausência de contaminação evidente de outros nichos.
 *   4. Volume mínimo e páginas com sections reais.
 *
 * Sinônimos, variações e reorganizações do usuário são aceitos livremente.
 */
import { NICHE_LIBRARY, type NichePack } from "./niche-library.server";

type LoosePage = { slug?: string; title?: string; type?: string; sections?: unknown[] };
type LooseNav = { route?: string; label?: string };
type LooseEntity = { name?: string };
type LooseModule = { name?: string };
type LooseSpec = {
  entities?: LooseEntity[];
  modules?: LooseModule[];
  pages?: LoosePage[];
  navigation?: LooseNav[];
  blueprint?: { pages?: LoosePage[]; kpis?: string[] };
};

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");

/** raiz simples: remove sufixos comuns pt-br para casar variantes (aluno/alunos, treino/treinos). */
const stem = (s: string) => {
  const n = norm(s);
  return n.replace(/(coes|coes|coess|coess|oes|ies|es|ais|eis|ois|us|s)$/g, "").slice(0, Math.max(4, n.length - 2));
};

/** um termo do nicho "casa" com o texto do spec quando qualquer raiz aparece como substring. */
const fuzzyContains = (haystack: string, needle: string) => {
  const st = stem(needle);
  return st.length >= 3 && haystack.includes(st);
};

export type NicheValidation = {
  ok: boolean;
  score: number;
  gaps: string[];
  suggestions: string[];
};

export function validateSpecAgainstNiche(spec: LooseSpec, pack: NichePack): NicheValidation {
  const gaps: string[] = [];
  const suggestions: string[] = [];

  const pages: LoosePage[] = [...(spec.pages ?? []), ...(spec.blueprint?.pages ?? [])];
  const pageSlugs = new Set(pages.map((p) => norm(p?.slug ?? "")));
  const pagesText = pages.map((p) => `${norm(p?.slug ?? "")} ${norm(p?.title ?? "")}`).join(" ");
  const entitiesText = (spec.entities ?? []).map((e) => norm(e?.name ?? "")).join(" ");
  const modulesText = (spec.modules ?? []).map((m) => norm(m?.name ?? "")).join(" ");
  const kpisText = (spec.blueprint?.kpis ?? []).map((k) => norm(k)).join(" ");
  const fullText = [pagesText, entitiesText, modulesText, kpisText].join(" ");

  // 1) Estrutura mínima de SaaS: landing + auth (login/signup) + dashboard.
  const hasLanding = pageSlugs.has(norm("/")) || pages.some((p) => /land|home|inicio/i.test(p?.type ?? ""));
  const hasLogin = pageSlugs.has(norm("/login")) || /login|entrar/.test(pagesText);
  const hasSignup = pageSlugs.has(norm("/signup")) || /signup|cadastro|registro/.test(pagesText);
  const hasDashboard = pageSlugs.has(norm("/dashboard")) || /dashboard|painel/.test(pagesText);

  if (!hasLanding) { gaps.push("Landing ausente"); suggestions.push("Adicione a página raiz '/' (landing pública)."); }
  if (!hasLogin) { gaps.push("Login ausente"); suggestions.push("Adicione '/login'."); }
  if (!hasSignup) { gaps.push("Cadastro ausente"); suggestions.push("Adicione '/signup'."); }
  if (!hasDashboard) { gaps.push("Dashboard ausente"); suggestions.push("Adicione '/dashboard' para a área autenticada."); }

  // 2) Coerência com o nicho — pelo menos 2 conceitos recomendados devem aparecer
  //    (fuzzy: aceita sinônimos, plurais e reorganizações).
  const recommended = [...pack.entities, ...pack.modules, ...pack.pages.map((p) => p.slug)];
  const hits = recommended.filter((r) => fuzzyContains(fullText, r)).length;
  const minHits = Math.min(2, Math.ceil(recommended.length / 6));
  if (hits < minHits) {
    gaps.push(`Baixa aderência ao nicho ${pack.label} (${hits} conceitos reconhecidos).`);
    suggestions.push(`Inclua conceitos coerentes com o nicho — referência: ${pack.entities.slice(0, 6).join(", ")}. Sinônimos são aceitos.`);
  }

  // 3) Contaminação — termos fortes de OUTRO nicho aparecendo aqui.
  const otherPacks = NICHE_LIBRARY.filter((p) => p.key !== pack.key);
  const ownTerms = new Set(recommended.map(stem));
  const contamination: string[] = [];
  for (const other of otherPacks) {
    const strongTerms = [...other.entities, ...other.modules].filter((t) => !ownTerms.has(stem(t)));
    const foreignHits = strongTerms.filter((t) => fuzzyContains(fullText, t));
    if (foreignHits.length >= 3) contamination.push(`${other.label} (${foreignHits.slice(0, 3).join(", ")})`);
  }
  if (contamination.length) {
    gaps.push(`Contaminação de outros nichos: ${contamination.slice(0, 2).join(" · ")}`);
    suggestions.push("Remova entidades/módulos que pertencem a outros domínios e mantenha o foco do nicho detectado.");
  }

  // 4) Páginas com sections reais.
  const emptyPages = pages.filter((p) => !(p?.sections ?? []).length).map((p) => p?.slug ?? "?");
  if (emptyPages.length > Math.max(2, Math.floor(pages.length * 0.2))) {
    gaps.push(`Muitas páginas sem seções: ${emptyPages.slice(0, 6).join(", ")}`);
    suggestions.push("Toda página listada deve ter ao menos 2 sections coerentes com sua função.");
  }

  // 5) Rotas de navegação órfãs (integridade estrutural).
  const orphanNav = (spec.navigation ?? [])
    .map((n) => (n?.route ?? "").toString())
    .filter((r) => r && !pageSlugs.has(norm(r)));
  if (orphanNav.length >= 3) {
    gaps.push(`Rotas de navegação sem página: ${orphanNav.slice(0, 6).join(", ")}`);
    suggestions.push("Toda entrada em navigation.route deve ter uma page.slug equivalente.");
  }

  // 6) Volume mínimo — evita SaaS raso.
  const minPages = pack.entities.length >= 8 ? 20 : 12;
  if (pages.length < minPages) {
    gaps.push(`Volume insuficiente: ${pages.length} páginas (mínimo ${minPages}).`);
    suggestions.push(`Adicione páginas coerentes com o nicho até totalizar ao menos ${minPages}.`);
  }

  const totalChecks = 6;
  const failed = gaps.length;
  const score = Math.max(0, (totalChecks - failed) / totalChecks);
  return { ok: failed === 0, score, gaps, suggestions };
}

export function validationToRetryDirective(v: NicheValidation, pack: NichePack): string {
  if (v.ok) return "";
  return [
    `═══ AJUSTES DE COERÊNCIA — nicho ${pack.label} ═══`,
    "A versão anterior precisa de ajustes. A Biblioteca de Nichos é uma REFERÊNCIA — sinônimos e variações são aceitos.",
    "Corrija apenas os pontos abaixo, preservando o restante:",
    ...v.gaps.map((g) => `- ${g}`),
    "SUGESTÕES:",
    ...v.suggestions.map((s) => `- ${s}`),
    "Não é necessário reproduzir literalmente os nomes recomendados; basta ser coerente com o domínio.",
  ].join("\n");
}

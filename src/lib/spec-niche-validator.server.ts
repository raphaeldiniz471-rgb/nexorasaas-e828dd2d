/**
 * VALIDADOR SEMÂNTICO POR NICHO — a Biblioteca Oficial é BASE DE CONHECIMENTO,
 * não contrato. O validador avalia COERÊNCIA por peso semântico, aceitando
 * sinônimos, plurais e reorganizações. Não exige nomes literais.
 *
 * Bloqueia apenas:
 *   1. Estrutura mínima do SaaS: landing "/" + /login + /signup + /dashboard.
 *   2. Baixa aderência semântica ao nicho (soma de pesos < mínimo).
 *   3. Contaminação forte de outro nicho (>=4 conceitos estranhos).
 *   4. Páginas vazias em excesso / navegação órfã / volume mínimo.
 */
import { NICHE_LIBRARY, type NichePack } from "./niche-library.server";

type LoosePage = { slug?: string; title?: string; type?: string; sections?: unknown[] };
type LooseNav = { route?: string; label?: string };
type LooseSpec = {
  entities?: Array<{ name?: string }>;
  modules?: Array<{ name?: string }>;
  pages?: LoosePage[];
  navigation?: LooseNav[];
  blueprint?: { pages?: LoosePage[]; kpis?: string[] };
};

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");

/** raiz simples pt-br: casa aluno/alunos, treino/treinos, exercicio/exercicios. */
const stem = (s: string) => {
  const n = norm(s);
  const r = n.replace(/(coes|oes|ies|ais|eis|ois|us|es|s)$/g, "");
  return r.length >= 4 ? r : n;
};

const has = (haystack: string, term: string) => {
  const st = stem(term);
  return st.length >= 3 && haystack.includes(st);
};

export type NicheValidation = {
  ok: boolean;
  score: number;
  gaps: string[];
  suggestions: string[];
};

/** conceitos com peso derivados do NichePack (referência, não obrigação). */
function conceptWeights(pack: NichePack): Array<{ term: string; weight: number }> {
  const high = pack.entities.map((t) => ({ term: t, weight: 3 }));
  const midMods = pack.modules.map((t) => ({ term: t, weight: 2 }));
  const midKpi = pack.kpis.map((t) => ({ term: t, weight: 2 }));
  const low = pack.pages.map((p) => ({ term: p.slug.replace(/^\//, ""), weight: 1 }));
  const seen = new Set<string>();
  return [...high, ...midMods, ...midKpi, ...low].filter((c) => {
    const k = stem(c.term);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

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

  // 1) Estrutura mínima de SaaS.
  const hasLanding = pageSlugs.has(norm("/")) || pages.some((p) => /land|home|inicio/i.test(p?.type ?? ""));
  const hasLogin = pageSlugs.has(norm("/login")) || /login|entrar/.test(pagesText);
  const hasSignup = pageSlugs.has(norm("/signup")) || /signup|cadastro|registro/.test(pagesText);
  const hasDashboard = pageSlugs.has(norm("/dashboard")) || /dashboard|painel/.test(pagesText);
  if (!hasLanding) { gaps.push("Landing '/' ausente"); suggestions.push("Adicione a landing pública em '/'."); }
  if (!hasLogin) { gaps.push("Login ausente"); suggestions.push("Adicione '/login'."); }
  if (!hasSignup) { gaps.push("Cadastro ausente"); suggestions.push("Adicione '/signup'."); }
  if (!hasDashboard) { gaps.push("Dashboard ausente"); suggestions.push("Adicione '/dashboard'."); }

  // 2) Aderência semântica por peso (sinônimos/plurais aceitos via stem).
  const concepts = conceptWeights(pack);
  const totalWeight = concepts.reduce((a, c) => a + c.weight, 0);
  const matchedWeight = concepts.filter((c) => has(fullText, c.term)).reduce((a, c) => a + c.weight, 0);
  const minRequired = Math.max(6, Math.round(totalWeight * 0.25));
  if (matchedWeight < minRequired) {
    gaps.push(`Baixa aderência ao nicho ${pack.label} (peso ${matchedWeight}/${minRequired}).`);
    suggestions.push(
      `Aproxime-se do domínio — conceitos comuns (sinônimos aceitos): ${pack.entities.slice(0, 5).join(", ")}, ${pack.modules.slice(0, 3).join(", ")}.`,
    );
  }

  // 3) Contaminação forte de outro nicho.
  const ownStems = new Set(concepts.map((c) => stem(c.term)));
  const contamination: string[] = [];
  for (const other of NICHE_LIBRARY) {
    if (other.key === pack.key) continue;
    const foreign = [...other.entities, ...other.modules]
      .filter((t) => !ownStems.has(stem(t)))
      .filter((t) => has(fullText, t));
    if (foreign.length >= 4) contamination.push(`${other.label} (${foreign.slice(0, 3).join(", ")})`);
  }
  if (contamination.length) {
    gaps.push(`Contaminação de outros nichos: ${contamination.slice(0, 2).join(" · ")}`);
    suggestions.push("Remova entidades/módulos de outros domínios; mantenha o foco do nicho detectado.");
  }

  // 4) Integridade estrutural.
  const emptyPages = pages.filter((p) => !(p?.sections ?? []).length).map((p) => p?.slug ?? "?");
  if (emptyPages.length > Math.max(3, Math.floor(pages.length * 0.25))) {
    gaps.push(`Muitas páginas sem seções: ${emptyPages.slice(0, 6).join(", ")}`);
    suggestions.push("Toda página deve ter ao menos 2 sections coerentes.");
  }
  const orphanNav = (spec.navigation ?? [])
    .map((n) => (n?.route ?? "").toString())
    .filter((r) => r && !pageSlugs.has(norm(r)));
  if (orphanNav.length >= 3) {
    gaps.push(`Rotas de navegação sem página: ${orphanNav.slice(0, 6).join(", ")}`);
    suggestions.push("Toda navigation.route precisa de uma page.slug equivalente.");
  }
  const minPages = pack.entities.length >= 8 ? 18 : 12;
  if (pages.length < minPages) {
    gaps.push(`Volume insuficiente: ${pages.length} páginas (mínimo ${minPages}).`);
    suggestions.push(`Adicione páginas coerentes até totalizar ao menos ${minPages}.`);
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
    "A Biblioteca de Nichos é REFERÊNCIA (base de conhecimento), não contrato. Sinônimos, plurais e reorganizações são aceitos.",
    "Corrija SOMENTE os pontos abaixo, preservando o restante do projeto:",
    ...v.gaps.map((g) => `- ${g}`),
    "SUGESTÕES:",
    ...v.suggestions.map((s) => `- ${s}`),
    "Não reproduza nomes literais — mantenha coerência semântica com o domínio.",
  ].join("\n");
}

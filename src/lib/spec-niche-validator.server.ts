/**
 * VALIDADOR DE COMPLETUDE POR NICHO — recebe o SystemSpec já gerado + o
 * NichePack detectado e verifica se as entidades essenciais, páginas típicas
 * e KPIs do domínio foram cobertos. Devolve lacunas e sugestões de refino.
 */
import type { NichePack } from "./niche-library.server";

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

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");

export type NicheValidation = {
  ok: boolean;
  score: number;
  gaps: string[];
  suggestions: string[];
};

export function validateSpecAgainstNiche(spec: LooseSpec, pack: NichePack): NicheValidation {
  const gaps: string[] = [];
  const suggestions: string[] = [];

  const specEntities = new Set((spec.entities ?? []).map((e) => norm(e?.name ?? "")));
  const missingEntities = pack.entities.filter((e) => !specEntities.has(norm(e)));
  if (missingEntities.length) {
    gaps.push(`Entidades ausentes: ${missingEntities.join(", ")}`);
    suggestions.push(`Adicione ao banco/entidades do spec: ${missingEntities.join(", ")}`);
  }

  const specModuleNames = new Set((spec.modules ?? []).map((m) => norm(m?.name ?? "")));
  const missingModules = pack.modules.filter((m) => !specModuleNames.has(norm(m)));
  if (missingModules.length >= Math.ceil(pack.modules.length / 2)) {
    gaps.push(`Módulos essenciais ausentes: ${missingModules.join(", ")}`);
    suggestions.push(`Crie módulos com entidades reais: ${missingModules.join(" · ")}`);
  }

  const pages: LoosePage[] = [...(spec.pages ?? []), ...(spec.blueprint?.pages ?? [])];
  const pageSlugs = new Set(pages.map((p) => norm(p?.slug ?? "")));
  const missingPages = pack.pages.filter((pg) => !pageSlugs.has(norm(pg.slug)));
  if (missingPages.length) {
    gaps.push(`Páginas típicas ausentes: ${missingPages.map((p) => p.slug).join(", ")}`);
    suggestions.push(
      "Inclua no blueprint as páginas do nicho com sections mínimas: " +
        missingPages.map((p) => `${p.slug} [${p.type}] → ${p.sections.join(",")}`).join(" | "),
    );
  }

  const emptyPages = pages.filter((p) => !(p?.sections ?? []).length).map((p) => p?.slug ?? "?");
  if (emptyPages.length) {
    gaps.push(`Páginas sem seções: ${emptyPages.slice(0, 6).join(", ")}`);
    suggestions.push("Toda página listada deve ter ao menos 2 sections (kpi-grid/table/form/gallery/chart-*) coerentes com sua função.");
  }

  const nav = spec.navigation ?? [];
  const orphanNav = nav
    .map((n) => (n?.route ?? "").toString())
    .filter((r) => r && !pageSlugs.has(norm(r)));
  if (orphanNav.length) {
    gaps.push(`Rotas de navegação sem página correspondente: ${orphanNav.slice(0, 6).join(", ")}`);
    suggestions.push("Toda entrada em navigation.route deve ter uma page.slug equivalente.");
  }

  const kpis = spec.blueprint?.kpis ?? [];
  const hasNicheKpi = pack.kpis.some((k) => kpis.some((sk) => norm(sk).includes(norm(k.split(" ")[0]))));
  if (!hasNicheKpi && kpis.length) {
    gaps.push("KPIs genéricos — nenhum KPI típico do nicho detectado");
    suggestions.push(`Use KPIs do domínio: ${pack.kpis.join(" · ")}`);
  }

  // Volume mínimo — SaaS completo, nunca apenas dashboard.
  const minPages = pack.entities.length >= 8 ? 25 : 15;
  if (pages.length < minPages) {
    gaps.push(`Volume insuficiente: ${pages.length} páginas (mínimo ${minPages}).`);
    suggestions.push(`Adicione páginas globais obrigatórias (landing, signup, login, recuperar-senha, perfil, configurações, notificações, permissões, relatórios) e CRUD (lista + detalhe + form) para cada entidade principal até totalizar ao menos ${minPages}.`);
  }

  // CRUD por entidade — cada entidade principal deve ter lista e detalhe.
  const entityNames = (spec.entities ?? []).map((e) => norm(e?.name ?? "")).filter(Boolean);
  const pagesText = pages.map((p) => `${norm(p?.slug ?? "")} ${norm(p?.title ?? "")}`).join(" ");
  const entitiesWithoutCrud = entityNames.filter((en) => !pagesText.includes(en));
  if (entitiesWithoutCrud.length) {
    gaps.push(`Entidades sem CRUD/telas: ${entitiesWithoutCrud.slice(0, 8).join(", ")}`);
    suggestions.push("Cada entidade principal deve ter páginas de lista, detalhe e formulário (criar/editar) com sections reais.");
  }

  // Globais obrigatórios de todo SaaS.
  const requiredGlobals = ["/", "/signup", "/login", "/dashboard", "/perfil", "/configuracoes"];
  const missingGlobals = requiredGlobals.filter((g) => !pageSlugs.has(norm(g)));
  if (missingGlobals.length) {
    gaps.push(`Páginas globais ausentes: ${missingGlobals.join(", ")}`);
    suggestions.push("Todo SaaS precisa de landing, cadastro, login, dashboard, perfil e configurações.");
  }

  const totalChecks = 8;
  const failed = gaps.length;
  const score = Math.max(0, (totalChecks - failed) / totalChecks);
  return { ok: failed === 0, score, gaps, suggestions };
}

export function validationToRetryDirective(v: NicheValidation, pack: NichePack): string {
  if (v.ok) return "";
  return [
    `═══ REFINO OBRIGATÓRIO — nicho ${pack.label} ═══`,
    "A versão anterior foi REPROVADA pelo validador de completude do nicho. Corrija integralmente:",
    ...v.gaps.map((g) => `- ${g}`),
    "AJUSTES:",
    ...v.suggestions.map((s) => `- ${s}`),
    "Refaça o spec preservando o que já estava correto e adicionando o que falta. Não remova telas já solicitadas pelo usuário.",
  ].join("\n");
}

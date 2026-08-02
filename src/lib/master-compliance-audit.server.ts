/**
 * Nexora — Auditoria Mestre de Conformidade (Master Compliance Audit).
 *
 * Contrato: as respostas do Discovery Wizard são o Documento Mestre de Requisitos.
 * Este módulo:
 *   1) Constrói o Documento Mestre a partir do briefing embutido no prompt.
 *   2) Varre spec (landing, dashboards, menus, entidades, componentes) e detecta
 *      elementos incompatíveis com o nicho / não solicitados.
 *   3) Aplica auto-correção: remove tabelas/menus/itens de outros nichos e força
 *      reescrita da landing pelo copywriter quando encontra contaminação.
 *   4) Devolve relatório com violações antes/depois da correção.
 *
 * Regra copy_fidelity + user_answers_source_of_truth já bloqueiam copy/landing.
 * Esta auditoria estende o enforcement para o restante do projeto.
 */

import { parseBriefing, type Briefing } from "./saas-landing-copywriter.server";
import { briefingFromMasterDocument, extractMasterDocument } from "./master-document-accessors";

// Vocabulário mínimo por nicho — chave usada para "não é este nicho, é aquele".
const NICHE_VOCAB: Record<string, string[]> = {
  academia: ["aluno", "treino", "personal", "musculacao", "musculação", "cross", "frequencia", "frequência"],
  clinica: ["paciente", "consulta", "prontuario", "prontuário", "anamnese", "odonto"],
  restaurante: ["cardapio", "cardápio", "garcom", "garçom", "mesa", "comanda", "cozinha"],
  mercado: ["pdv", "gondola", "gôndola", "supermercado", "fornecedor de supermercado"],
  hotel: ["hospede", "hóspede", "diaria", "diária", "check-in", "pousada"],
  escola: ["matricula", "matrícula", "boletim", "professor", "turma"],
  pet: ["petshop", "banho e tosa", "animal", "veterin"],
  ecommerce: ["carrinho", "checkout", "frete", "sku"],
  imobiliaria: ["imovel", "imóvel", "corretor", "aluguel", "locacao", "locação"],
  advocacia: ["processo judicial", "advogado", "peticao", "petição"],
  salao: ["cabeleireiro", "barbearia", "estetica", "estética"],
};

function nicheKey(niche: string | null | undefined): string {
  const s = (niche ?? "").toLowerCase();
  for (const k of Object.keys(NICHE_VOCAB)) {
    if (s.includes(k)) return k;
  }
  return "";
}

function foreignTermsFor(niche: string | null | undefined): string[] {
  const own = nicheKey(niche);
  const out: string[] = [];
  for (const [k, terms] of Object.entries(NICHE_VOCAB)) {
    if (k === own) continue;
    for (const t of terms) out.push(t.toLowerCase());
  }
  return out;
}

function containsAny(text: string, terms: string[]): string | null {
  const t = text.toLowerCase();
  for (const term of terms) if (t.includes(term)) return term;
  return null;
}

export type MasterRequirements = {
  niche: string;
  goal: string;
  audience: string;
  modules: string[];
  integrations: string[];
  aiFeatures: string[];
  automations: string[];
  hasLanding: boolean;
};

export type ComplianceViolation = {
  area: "landing" | "menu" | "entities" | "dashboard" | "component";
  path: string;
  reason: string;
  offendingTerm?: string;
  action: "removed" | "flagged" | "rewritten";
};

export type ComplianceReport = {
  ran: boolean;
  reason?: string;
  master?: MasterRequirements;
  violations: ComplianceViolation[];
  autoCorrected: number;
  landingRewritten: boolean;
};

function buildMaster(b: Briefing): MasterRequirements {
  return {
    niche: b.niche || "",
    goal: b.goal || "",
    audience: b.audience || "",
    modules: b.modules.slice(),
    integrations: b.integrations.slice(),
    aiFeatures: b.aiFeatures.slice(),
    automations: b.automations.slice(),
    hasLanding: true,
  };
}

type Section = { kind: string; title?: string; props?: Record<string, unknown> };
type Page = { slug?: string; type?: string; title?: string; sections?: Section[] };
type Entity = { name?: string; label?: string; fields?: unknown[] };
type NavItem = { label?: string; title?: string; href?: string };

/**
 * Auditoria + auto-correção. Modifica `spec` in-place quando necessário.
 */
export async function runMasterComplianceAudit(
  spec: Record<string, unknown>,
  prompt: string,
  fallbackNiche?: string | null,
): Promise<ComplianceReport> {
  // FONTE DA VERDADE: Documento Mestre persistido (spec.masterDocument).
  // parseBriefing sobre o prompt é fallback histórico e só executa quando
  // o Documento Mestre está ausente.
  const md = extractMasterDocument(spec);
  const briefing: Briefing | null = md
    ? briefingFromMasterDocument(md)
    : parseBriefing(prompt, fallbackNiche ?? null);
  if (!briefing || !(briefing.niche || briefing.goal || briefing.problem)) {
    return { ran: false, reason: "sem_briefing", violations: [], autoCorrected: 0, landingRewritten: false };
  }
  const master = buildMaster(briefing);
  const foreign = foreignTermsFor(master.niche);
  const violations: ComplianceViolation[] = [];
  let corrected = 0;
  let landingRewritten = false;

  // ------------------------------------------------------------------
  // 1. Landing — títulos, subtítulos e itens de seções.
  // ------------------------------------------------------------------
  const bp = (spec as { blueprint?: { pages?: Page[] } }).blueprint;
  const landing = bp?.pages?.find((p) => {
    const slug = (p.slug ?? "").toLowerCase().replace(/^\/+|\/+$/g, "");
    return p.type === "landing" || slug === "" || slug === "home" || slug === "landing" || slug === "inicio";
  });
  let landingContaminated = false;
  if (landing?.sections) {
    for (const s of landing.sections) {
      const title = (s.title ?? "").trim();
      if (title) {
        const hit = containsAny(title, foreign);
        if (hit) {
          landingContaminated = true;
          violations.push({ area: "landing", path: `section.${s.kind}.title`, reason: "termo_de_outro_nicho", offendingTerm: hit, action: "flagged" });
        }
      }
      const items = (s.props as { items?: unknown } | undefined)?.items;
      if (Array.isArray(items)) {
        const kept: unknown[] = [];
        for (const it of items) {
          if (typeof it !== "string") { kept.push(it); continue; }
          const hit = containsAny(it, foreign);
          if (hit) {
            violations.push({ area: "landing", path: `section.${s.kind}.items`, reason: "item_de_outro_nicho", offendingTerm: hit, action: "removed" });
            corrected++;
          } else kept.push(it);
        }
        (s.props as { items?: unknown }).items = kept;
      }
    }
  }
  // Se detectou contaminação de título, força re-escrita da landing.
  if (landingContaminated) {
    try {
      const { rewriteLandingWithCopywriter } = await import("./saas-landing-copywriter.server");
      // Determinístico: marca a reescrita pelo nicho, nunca pelo relógio.
      const suffix = `\n<!-- master-audit-rewrite ${master.niche || fallbackNiche || "generico"} -->`;
      const cw = rewriteLandingWithCopywriter(spec, prompt + suffix, master.niche || fallbackNiche || null);
      if (cw.rewritten) {
        landingRewritten = true;
        corrected++;
        for (const v of violations) if (v.area === "landing" && v.action === "flagged") v.action = "rewritten";
      }
    } catch { /* segue com flags */ }
  }

  // ------------------------------------------------------------------
  // 2. Menus / navegação — remove itens de outros nichos.
  // ------------------------------------------------------------------
  const navRoots: NavItem[][] = [];
  const nav = (spec as { navigation?: unknown }).navigation;
  if (Array.isArray(nav)) navRoots.push(nav as NavItem[]);
  const menus = (spec as { menus?: unknown }).menus;
  if (Array.isArray(menus)) navRoots.push(menus as NavItem[]);
  const sidebar = (spec as { sidebar?: { items?: NavItem[] } }).sidebar;
  if (sidebar?.items) navRoots.push(sidebar.items);

  for (const list of navRoots) {
    for (let i = list.length - 1; i >= 0; i--) {
      const label = (list[i]?.label ?? list[i]?.title ?? "").toString();
      if (!label) continue;
      const hit = containsAny(label, foreign);
      if (hit) {
        violations.push({ area: "menu", path: `nav[${i}]:${label}`, reason: "menu_de_outro_nicho", offendingTerm: hit, action: "removed" });
        list.splice(i, 1);
        corrected++;
      }
    }
  }

  // ------------------------------------------------------------------
  // 3. Entidades / tabelas — remove nomes claramente de outros nichos.
  // ------------------------------------------------------------------
  const entities = (spec as { entities?: Entity[] }).entities;
  if (Array.isArray(entities)) {
    const kept: Entity[] = [];
    for (const e of entities) {
      const label = `${e?.name ?? ""} ${e?.label ?? ""}`;
      const hit = containsAny(label, foreign);
      if (hit) {
        violations.push({ area: "entities", path: `entity:${e?.name ?? "?"}`, reason: "tabela_de_outro_nicho", offendingTerm: hit, action: "removed" });
        corrected++;
      } else kept.push(e);
    }
    (spec as { entities?: Entity[] }).entities = kept;
  }

  // ------------------------------------------------------------------
  // 4. Dashboards / páginas internas — flag itens em widgets/tabelas.
  // ------------------------------------------------------------------
  const pages = bp?.pages ?? [];
  for (const p of pages) {
    if (p === landing) continue;
    for (const s of p.sections ?? []) {
      const items = (s.props as { items?: unknown } | undefined)?.items;
      if (Array.isArray(items)) {
        const kept: unknown[] = [];
        for (const it of items) {
          if (typeof it !== "string") { kept.push(it); continue; }
          const hit = containsAny(it, foreign);
          if (hit) {
            violations.push({ area: "dashboard", path: `${p.slug}.${s.kind}.items`, reason: "widget_de_outro_nicho", offendingTerm: hit, action: "removed" });
            corrected++;
          } else kept.push(it);
        }
        (s.props as { items?: unknown }).items = kept;
      }
    }
  }

  return { ran: true, master, violations, autoCorrected: corrected, landingRewritten };
}

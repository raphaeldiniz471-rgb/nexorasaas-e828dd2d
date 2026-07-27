/**
 * Nexora — Quality Gate Funcional (Etapa 5.1).
 *
 * Simula deterministicamente a execução do SaaS gerado sobre o `spec`:
 * navega por todas as páginas, valida renderização por kind conhecido,
 * simula ações CRUD, dashboards, tabelas, modais e fluxos de auth.
 *
 * Não abre navegador. Opera sobre o spec composto pelo pipeline — a fonte
 * de verdade da UI. Emite códigos bloqueantes reparáveis pelo Auto Repair.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Loose = Record<string, any>;

const asArr = (v: unknown): Loose[] => (Array.isArray(v) ? (v as Loose[]) : []);
const s = (v: unknown) => (v == null ? "" : String(v));
const lc = (v: unknown) => s(v).toLowerCase().trim();

export const FUNCTIONAL_CODES = {
  PAGE_RENDER_FAILED: "PAGE_RENDER_FAILED",
  BLANK_PAGE: "BLANK_PAGE",
  UNSUPPORTED_SECTION_RUNTIME: "UNSUPPORTED_SECTION_RUNTIME",
  BROKEN_LINK: "BROKEN_LINK",
  BROKEN_BUTTON: "BROKEN_BUTTON",
  BROKEN_MENU_NAV: "BROKEN_MENU_NAV",
  MODAL_UNREACHABLE: "MODAL_UNREACHABLE",
  AUTH_FLOW_BROKEN: "AUTH_FLOW_BROKEN",
  CRUD_ACTION_MISSING: "CRUD_ACTION_MISSING",
  TABLE_EMPTY_UNEXPECTED: "TABLE_EMPTY_UNEXPECTED",
  DASHBOARD_WIDGET_EMPTY: "DASHBOARD_WIDGET_EMPTY",
  KPI_INVALID: "KPI_INVALID",
  CHART_NO_DATA: "CHART_NO_DATA",
  INFINITE_LOADING: "INFINITE_LOADING",
  UX_INCONSISTENT: "UX_INCONSISTENT",
} as const;

export const FUNCTIONAL_BLOCKING = new Set<string>(Object.values(FUNCTIONAL_CODES));

export type FunctionalFinding = {
  code: string;
  page?: string;
  section?: string;
  action?: string;
  message: string;
  suggestion?: string;
  autofix?: boolean;
};

export type FunctionalCoverage = {
  pagesTested: number;
  sectionsTested: number;
  actionsSimulated: number;
  dashboardsValidated: number;
  tablesValidated: number;
  modulesTested: number;
};

export type FunctionalReport = {
  status: "APPROVED" | "BLOCK_DELIVERY";
  errorCode: string | null;
  findings: FunctionalFinding[];
  criticalErrors: string[];
  coverage: FunctionalCoverage;
  score: number;
  durationMs: number;
  checkedAt: string;
};

// Reflect renderer's supported kinds (aliases resolved elsewhere).
const RENDERABLE_KINDS = new Set<string>([
  "kpi-grid","kpis","kpi","stats","metrics",
  "chart-line","chart-area","chart-bar","chart-column","chart-hist","chart-donut","chart-pie",
  "activity-feed","notifications","logs","audit",
  "kanban","crm-pipeline","calendar","agenda","timeline",
  "gallery","media","files","form","detail","profile","cards","tabs","wizard","stepper",
  "map","heatmap","chat","comments",
  "hero","banner","benefits","features","how-it-works","testimonials","faq","cta","cta-final","plans","footer",
  "product-grid","category-grid","store-home","marketplace-home","sellers","customer-area","reviews","search","filters",
  "settings-form","settings","api","integrations",
  "page-header","pagination","auth-split",
  "table","advanced-table","list","quick-actions",
]);

const CRUD_TABLE_KINDS = /^(table|advanced-table|list|orders|products|customers|employees|inventory)$/;

function collectPages(spec: Loose): Loose[] {
  const blueprint = (spec.blueprint ?? {}) as Loose;
  const pages = asArr(blueprint.pages ?? spec.pages);
  return pages;
}

function walkHrefs(v: unknown, out: string[]): void {
  if (!v) return;
  if (Array.isArray(v)) { v.forEach((x) => walkHrefs(x, out)); return; }
  if (typeof v !== "object") return;
  const o = v as Loose;
  const href = s(o.href ?? o.to ?? o.url);
  if (href && href.startsWith("/")) out.push(href.split("?")[0].split("#")[0]);
  for (const val of Object.values(o)) walkHrefs(val, out);
}

function walkButtons(v: unknown, out: Array<{ label: string; hasAction: boolean }>): void {
  if (!v) return;
  if (Array.isArray(v)) { v.forEach((x) => walkButtons(x, out)); return; }
  if (typeof v !== "object") return;
  const o = v as Loose;
  const label = s(o.label ?? o.text ?? o.title);
  const kind = lc(o.kind ?? o.type ?? "");
  if (label && (kind === "button" || o.button === true || "onClick" in o || "action" in o || "href" in o)) {
    const hasAction = !!(o.href ?? o.to ?? o.url ?? o.action ?? o.onClick ?? o.event);
    out.push({ label, hasAction });
  }
  for (const val of Object.values(o)) walkButtons(val, out);
}

/** Executa a simulação funcional determinística. */
export function runFunctionalGate(spec: unknown): FunctionalReport {
  const t0 = Date.now();
  const specObj = (spec ?? {}) as Loose;
  const findings: FunctionalFinding[] = [];
  const pages = collectPages(specObj);
  const entities = asArr(specObj.entities);
  const seed = asArr(specObj.seed);

  const coverage: FunctionalCoverage = {
    pagesTested: 0, sectionsTested: 0, actionsSimulated: 0,
    dashboardsValidated: 0, tablesValidated: 0, modulesTested: 0,
  };

  const push = (f: FunctionalFinding) => findings.push(f);

  const pageSlugs = new Set(pages.map((p) => lc(p.slug)));

  // ─── 1) Renderização por página ──────────────────────────────────────
  for (const page of pages) {
    coverage.pagesTested++;
    const slug = s(page.slug);
    const sections = asArr(page.sections);

    if (!sections.length) {
      push({ code: FUNCTIONAL_CODES.BLANK_PAGE, page: slug,
        message: `Página ${slug} não possui seções — renderizaria em branco.`,
        suggestion: "Adicionar ao menos uma seção suportada (hero, page-header, table, form…).", autofix: true });
      continue;
    }

    // Detecta loops/duplicação exagerada de seções (proxy p/ loop de render).
    const kindCount = new Map<string, number>();
    for (const sec of sections) {
      const kind = lc(sec.kind);
      coverage.sectionsTested++;
      kindCount.set(kind, (kindCount.get(kind) ?? 0) + 1);

      if (!kind) {
        push({ code: FUNCTIONAL_CODES.PAGE_RENDER_FAILED, page: slug,
          message: `Seção sem kind em ${slug}.`, autofix: false });
        continue;
      }
      if (!RENDERABLE_KINDS.has(kind)) {
        push({ code: FUNCTIONAL_CODES.UNSUPPORTED_SECTION_RUNTIME, page: slug, section: kind,
          message: `Kind "${kind}" não é renderizável no runtime.`,
          suggestion: "Mapear alias no SectionRenderer ou substituir por kind suportado.", autofix: true });
      }
    }
    for (const [k, n] of kindCount.entries()) {
      if (n > 3) push({ code: FUNCTIONAL_CODES.INFINITE_LOADING, page: slug, section: k,
        message: `Seção "${k}" repetida ${n}x em ${slug} — risco de loop visual.`,
        suggestion: "Deduplicar seções.", autofix: true });
    }

    // ─── 2) Links e botões da página ────────────────────────────────────
    const hrefs: string[] = [];
    walkHrefs(sections, hrefs);
    for (const href of hrefs) {
      // rotas dinâmicas /x/:id — não validamos slug exato
      if (/\/:[a-z]/i.test(href)) continue;
      const norm = href === "/" ? "/" : href.replace(/\/+$/, "");
      const hit = [...pageSlugs].some((sl) => {
        const n = sl === "/" ? "/" : sl.replace(/\/+$/, "");
        return n === norm || n === norm.replace(/^\//, "") || `/${n}` === norm;
      });
      if (!hit && !/^(https?:)?\/\//.test(href)) {
        push({ code: FUNCTIONAL_CODES.BROKEN_LINK, page: slug,
          message: `Link "${href}" em ${slug} não aponta para nenhuma página gerada.`,
          suggestion: "Criar a página destino ou corrigir o href.", autofix: false });
      }
    }
    const buttons: Array<{ label: string; hasAction: boolean }> = [];
    walkButtons(sections, buttons);
    for (const b of buttons) {
      coverage.actionsSimulated++;
      if (!b.hasAction) push({ code: FUNCTIONAL_CODES.BROKEN_BUTTON, page: slug,
        message: `Botão "${b.label}" sem ação nem destino.`, autofix: false });
    }
  }

  // ─── 3) Menu / navegação ────────────────────────────────────────────
  const navigation = asArr(specObj.navigation);
  if (navigation.length) {
    for (const item of navigation) {
      const href = s(item.href ?? item.to ?? item.slug);
      if (!href) push({ code: FUNCTIONAL_CODES.BROKEN_MENU_NAV,
        message: `Item de menu "${s(item.label ?? item.title)}" sem href.`, autofix: true });
    }
  }

  // ─── 4) Fluxo de autenticação ───────────────────────────────────────
  const hasLogin = pages.some((p) => /login|entrar/i.test(s(p.slug)));
  const hasSignup = pages.some((p) => /signup|cadastr|criar[-_ ]?conta|register/i.test(s(p.slug)));
  const hasRecovery = pages.some((p) => /recover|senha|forgot|reset/i.test(s(p.slug)));
  if (!hasLogin || !hasSignup) {
    push({ code: FUNCTIONAL_CODES.AUTH_FLOW_BROKEN,
      message: `Fluxo de auth incompleto: login=${hasLogin} signup=${hasSignup} recovery=${hasRecovery}.`,
      suggestion: "Materializar /login, /signup e /recuperar-senha.", autofix: true });
  }

  // ─── 5) CRUD / Tabelas ──────────────────────────────────────────────
  const seededEntities = new Set(seed.map((b) => lc(b.entity ?? b.name)));
  for (const page of pages) {
    const sections = asArr(page.sections);
    const tableSec = sections.find((sec) => CRUD_TABLE_KINDS.test(lc(sec.kind)));
    if (!tableSec) continue;
    coverage.tablesValidated++;
    const props = (tableSec.props ?? {}) as Loose;
    const entityName = lc(props.entity ?? props.entityName ?? tableSec.entity);
    const rowsProvided = asArr(props.rows ?? props.records ?? props.data).length
      || (entityName ? seededEntities.has(entityName) : false);
    if (!rowsProvided) {
      push({ code: FUNCTIONAL_CODES.TABLE_EMPTY_UNEXPECTED, page: s(page.slug),
        message: `Tabela em ${s(page.slug)} sem registros nem seed vinculado.`,
        suggestion: "Estado vazio deve ser tratado na UI; nenhum dado sintético é gerado.", autofix: false });
    }
    // Ações CRUD esperadas
    const rawActions = [
      ...asArr(props.rowActions), ...asArr(props.actions), ...asArr(props.toolbar),
    ].map((a) => lc(a.type ?? a.action ?? a.label ?? a.name));
    const has = (re: RegExp) => rawActions.some((x) => re.test(x));
    const required: Array<[RegExp, string]> = [
      [/create|new|add|novo|criar/, "create"],
      [/edit|update|editar|atualizar/, "edit"],
      [/delete|remove|excluir|remover/, "delete"],
    ];
    for (const [re, name] of required) {
      if (!has(re)) push({ code: FUNCTIONAL_CODES.CRUD_ACTION_MISSING, page: s(page.slug), action: name,
        message: `Tabela em ${s(page.slug)} não expõe ação "${name}".`, autofix: true });
      else coverage.actionsSimulated++;
    }
  }

  // ─── 6) Dashboards ──────────────────────────────────────────────────
  const dashboards = pages.filter((p) => lc(p.type) === "dashboard" || /dashboard|painel/i.test(s(p.slug)));
  for (const dash of dashboards) {
    coverage.dashboardsValidated++;
    const sections = asArr(dash.sections);
    const kpiSec = sections.find((sec) => /^(kpi|kpis|kpi-grid|stats|metrics)$/.test(lc(sec.kind)));
    if (!kpiSec) {
      push({ code: FUNCTIONAL_CODES.DASHBOARD_WIDGET_EMPTY, page: s(dash.slug),
        message: `Dashboard ${s(dash.slug)} sem grid de KPIs.`, autofix: true });
    } else {
      const items = asArr((kpiSec.props as Loose)?.items ?? (kpiSec.props as Loose)?.kpis);
      if (!items.length) push({ code: FUNCTIONAL_CODES.KPI_INVALID, page: s(dash.slug),
        message: `Grid de KPIs vazio.`, autofix: true });
      for (const it of items) {
        const val = s(it.value ?? it.metric);
        if (!val || val === "0" || val === "-" || /placeholder|todo/i.test(val)) {
          push({ code: FUNCTIONAL_CODES.KPI_INVALID, page: s(dash.slug),
            message: `KPI "${s(it.label ?? it.title)}" inválido.`, autofix: false });
        }
      }
    }
    const charts = sections.filter((sec) => /^chart-/.test(lc(sec.kind)));
    for (const ch of charts) {
      const data = asArr((ch.props as Loose)?.data ?? (ch.props as Loose)?.series);
      if (!data.length) push({ code: FUNCTIONAL_CODES.CHART_NO_DATA, page: s(dash.slug), section: s(ch.kind),
        message: `Gráfico ${s(ch.kind)} sem dados.`, autofix: true });
    }
  }

  // ─── 7) Módulos ─────────────────────────────────────────────────────
  const modules = asArr(specObj.modules);
  coverage.modulesTested = modules.length;

  // ─── 8) Consolidação ────────────────────────────────────────────────
  const critical = findings.filter((f) => FUNCTIONAL_BLOCKING.has(f.code));
  const status: FunctionalReport["status"] = critical.length ? "BLOCK_DELIVERY" : "APPROVED";
  const errorCode = critical[0]?.code ?? null;
  const score = Math.max(0, 100 - findings.length * 4);

  return {
    status, errorCode,
    findings,
    criticalErrors: critical.map((f) => `${f.code}: ${f.message}`),
    coverage, score,
    durationMs: Date.now() - t0,
    checkedAt: new Date().toISOString(),
  };
}

/** Reparo determinístico de findings funcionais. Espelha auto-repair-engine. */
export function autoRepairFunctional(spec: unknown, report: FunctionalReport): { spec: Record<string, unknown>; fixed: string[] } {
  const out = { ...(spec as Loose) } as Loose;
  const fixed: string[] = [];
  if (!report.findings.length) return { spec: out as Record<string, unknown>, fixed };

  const blueprint = (out.blueprint ??= { pages: [] }) as Loose;
  const pages = asArr(blueprint.pages);

  for (const f of report.findings) {
    if (!f.autofix) continue;
    switch (f.code) {
      case FUNCTIONAL_CODES.BLANK_PAGE: {
        const p = pages.find((x) => s(x.slug) === f.page);
        if (p) { p.sections = asArr(p.sections).concat([{ kind: "page-header", props: { title: s(p.title ?? p.slug) } }]);
          fixed.push(`${f.code}:${f.page}`); }
        break;
      }
      case FUNCTIONAL_CODES.UNSUPPORTED_SECTION_RUNTIME: {
        const p = pages.find((x) => s(x.slug) === f.page);
        if (p) {
          p.sections = asArr(p.sections).filter((sec) => lc(sec.kind) !== f.section);
          fixed.push(`${f.code}:${f.page}:${f.section}`);
        }
        break;
      }
      case FUNCTIONAL_CODES.INFINITE_LOADING: {
        const p = pages.find((x) => s(x.slug) === f.page);
        if (p) {
          const seen = new Set<string>();
          p.sections = asArr(p.sections).filter((sec) => {
            const k = lc(sec.kind);
            if (k !== f.section) return true;
            if (seen.has(k)) return false;
            seen.add(k); return true;
          });
          fixed.push(`${f.code}:${f.page}`);
        }
        break;
      }
      default:
        // Demais códigos são reparados pelo auto-repair-engine estrutural.
        break;
    }
  }
  return { spec: out as Record<string, unknown>, fixed };
}

export function formatFunctionalReport(r: FunctionalReport): string {
  const head = `[functional-gate] ${r.status} score=${r.score} pages=${r.coverage.pagesTested} tables=${r.coverage.tablesValidated} dashboards=${r.coverage.dashboardsValidated} actions=${r.coverage.actionsSimulated} findings=${r.findings.length}`;
  const top = r.findings.slice(0, 8).map((f) => `  · ${f.code} ${f.page ?? ""} ${f.section ?? ""} — ${f.message}`).join("\n");
  return top ? `${head}\n${top}` : head;
}

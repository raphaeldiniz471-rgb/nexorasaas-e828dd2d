/**
 * Nexora — Project Completeness Auditor.
 *
 * Última barreira de qualidade antes da materialização/preview de um SaaS.
 * Executa em runtime, dentro do Quality Gate, DEPOIS dos auditores de nicho
 * e camadas SaaS. Faz varredura determinística do spec composto e emite um
 * relatório técnico com:
 *   - código do erro
 *   - arquivo/componente responsável (pistas)
 *   - entidade/página afetada
 *   - severidade
 *   - causa provável
 *   - sugestão automática de correção
 *
 * Nenhum projeto é aprovado se qualquer verificação BLOCK falhar.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
import { assertNoSyntheticRecords } from "./zero-fake-data-gate.server";
import { classifyEntities } from "./entity-semantics";


type Loose = Record<string, any>;

const asArr = (v: unknown): Loose[] => (Array.isArray(v) ? (v as Loose[]) : []);
const s = (v: unknown) => (v == null ? "" : String(v));
const lc = (v: unknown) => s(v).toLowerCase().trim();

// Espelho leve do KNOWN_SECTION_KINDS do renderer. Mantido em sync manual —
// se um novo kind for adicionado no renderer, adicione aqui também.
const KNOWN_SECTION_KINDS = new Set<string>([
  "kpi-grid","kpis","kpi","stats","metrics",
  "chart-line","chart-area","chart-bar","chart-column","chart-hist","chart-donut","chart-pie",
  "activity-feed","notifications","logs","audit",
  "kanban","crm-pipeline",
  "calendar","agenda","timeline",
  "gallery","media","files",
  "form","detail","profile","cards","tabs","wizard","stepper",
  "map","heatmap",
  "chat","comments",
  "hero","banner","benefits","features","how-it-works","testimonials","faq","cta","cta-final","plans","footer",
  "product-grid","category-grid","store-home","marketplace-home","sellers","customer-area","reviews","search","filters",
  "settings-form","settings","api","integrations",
  "page-header","pagination","auth-split",
  "table","advanced-table","list",
  "orders","products","customers","employees","inventory","contracts","finance","billing","pricing","subscriptions",
  "funnels","automation","reports","analytics","marketplace","cart","checkout","dashboard",
]);

const TABLE_KIND_RE = /^(table|advanced-table|list|orders|products|customers|employees|inventory|contracts|finance|billing|pricing|subscriptions|funnels|automation|reports|analytics|marketplace|cart|checkout|dashboard)$/;

const PLACEHOLDER_RE = /\b(lorem ipsum|todo|to[-\s]?do|fixme|placeholder|xxx+|coming soon|em breve|stub|mock|fake|dummy|sample text|exemplo aqui)\b/i;

export type Severity = "critical" | "high" | "medium" | "low";

export type CompletenessFinding = {
  code: string;
  message: string;
  severity: Severity;
  file?: string;
  component?: string;
  entity?: string;
  page?: string;
  cause?: string;
  suggestion?: string;
  autofix?: boolean;
};

export type CompletenessReport = {
  status: "APPROVED" | "BLOCK_DELIVERY";
  errorCode: string | null;
  criticalErrors: string[];
  findings: CompletenessFinding[];
  /** Códigos estruturais que originaram cascatas de erros derivados. */
  rootCauses?: string[];
  /** Quantidade de erros derivados agrupados sob as causas raiz. */
  derivedCount?: number;

  score: number;
  checkedAt: string;
};

/** Códigos emitidos pelo auditor (ver BLOCKING_CODES no quality-gate). */
export const COMPLETENESS_CODES = {
  INVALID_SECTION_KIND: "INVALID_SECTION_KIND",
  UNSUPPORTED_SECTION: "UNSUPPORTED_SECTION",
  EMPTY_PAGE: "EMPTY_PAGE",
  EMPTY_TAB: "EMPTY_TAB",
  TABLE_WITHOUT_ENTITY: "TABLE_WITHOUT_ENTITY",
  ENTITY_WITHOUT_CRUD: "ENTITY_WITHOUT_CRUD",
  ENTITY_WITHOUT_SEED: "ENTITY_WITHOUT_SEED",
  ENTITY_WITHOUT_FIELDS: "ENTITY_WITHOUT_FIELDS",
  BROKEN_ROUTE: "BROKEN_ROUTE",
  BROKEN_MENU: "BROKEN_MENU",
  BUTTON_WITHOUT_ACTION: "BUTTON_WITHOUT_ACTION",
  CHART_WITHOUT_DATA: "CHART_WITHOUT_DATA",
  DASHBOARD_EMPTY_WIDGET: "DASHBOARD_EMPTY_WIDGET",
  PLACEHOLDER_CONTENT: "PLACEHOLDER_CONTENT",
  TODO_STUB_MOCK: "TODO_STUB_MOCK",
  BLUEPRINT_MANIFEST_MISMATCH: "BLUEPRINT_MANIFEST_MISMATCH",
  MISSING_EMPTY_STATE: "MISSING_EMPTY_STATE",
  MISSING_PERMISSIONS: "MISSING_PERMISSIONS",
  ORPHAN_RELATION: "ORPHAN_RELATION",
  DATABASE_INCONSISTENT: "DATABASE_INCONSISTENT",
  MISSING_AUTH_PAGE: "MISSING_AUTH_PAGE",
  CRUD_MISSING_SEARCH: "CRUD_MISSING_SEARCH",
  CRUD_MISSING_PAGINATION: "CRUD_MISSING_PAGINATION",
  CRUD_MISSING_FILTERS: "CRUD_MISSING_FILTERS",
  CRUD_MISSING_DELETE_CONFIRM: "CRUD_MISSING_DELETE_CONFIRM",
  DUPLICATE_SECTION: "DUPLICATE_SECTION",
  MISSING_DASHBOARD: "MISSING_DASHBOARD",
  SYNTHETIC_SEED_DETECTED: "SYNTHETIC_SEED_DETECTED",
  MISSING_ENTITIES: "MISSING_ENTITIES",
  MISSING_API_LAYER: "MISSING_API_LAYER",
} as const;

const BLOCKING: ReadonlySet<string> = new Set([
  COMPLETENESS_CODES.INVALID_SECTION_KIND,
  COMPLETENESS_CODES.UNSUPPORTED_SECTION,
  COMPLETENESS_CODES.EMPTY_PAGE,
  COMPLETENESS_CODES.TABLE_WITHOUT_ENTITY,
  COMPLETENESS_CODES.ENTITY_WITHOUT_CRUD,
  COMPLETENESS_CODES.ENTITY_WITHOUT_FIELDS,
  COMPLETENESS_CODES.BROKEN_ROUTE,
  COMPLETENESS_CODES.CHART_WITHOUT_DATA,
  COMPLETENESS_CODES.DASHBOARD_EMPTY_WIDGET,
  COMPLETENESS_CODES.TODO_STUB_MOCK,
  COMPLETENESS_CODES.BLUEPRINT_MANIFEST_MISMATCH,
  COMPLETENESS_CODES.ORPHAN_RELATION,
  COMPLETENESS_CODES.DATABASE_INCONSISTENT,
  COMPLETENESS_CODES.MISSING_AUTH_PAGE,
  COMPLETENESS_CODES.MISSING_DASHBOARD,
  COMPLETENESS_CODES.SYNTHETIC_SEED_DETECTED,
  COMPLETENESS_CODES.MISSING_ENTITIES,
]);

const REPAIR_SUGGESTION: Record<string, string> = {
  [COMPLETENESS_CODES.INVALID_SECTION_KIND]: "Substituir por kind válido em KNOWN_SECTION_KINDS ou registrar novo componente no SectionRenderer.",
  [COMPLETENESS_CODES.UNSUPPORTED_SECTION]: "Registrar o kind em system-render-engine.tsx (KNOWN_SECTION_KINDS + SectionRenderer).",
  [COMPLETENESS_CODES.EMPTY_PAGE]: "Adicionar seções mínimas via ui-composer.server.ts (page-header + tabela/form/kpi-grid).",
  [COMPLETENESS_CODES.EMPTY_TAB]: "Preencher a aba com CRUD/lista da entidade correspondente.",
  [COMPLETENESS_CODES.TABLE_WITHOUT_ENTITY]: "Vincular a tabela a uma entidade existente ou criar a entidade no spec.entities.",
  [COMPLETENESS_CODES.ENTITY_WITHOUT_CRUD]: "Gerar página CRUD (page-header + table + form) via ui-composer.",
  [COMPLETENESS_CODES.ENTITY_WITHOUT_SEED]: "Banco vazio é o comportamento esperado — dados reais aparecem após uso do cliente.",
  [COMPLETENESS_CODES.SYNTHETIC_SEED_DETECTED]: "Remover seeds fictícios (nomes/emails/preços gerados). Novo SaaS deve iniciar com banco vazio.",
  [COMPLETENESS_CODES.MISSING_ENTITIES]: "Definir ao menos uma entidade em spec.entities (estrutura obrigatória, dados não).",
  [COMPLETENESS_CODES.ENTITY_WITHOUT_FIELDS]: "Adicionar fields em spec.entities[].schema.fields (mínimo: nome/label).",
  [COMPLETENESS_CODES.BROKEN_ROUTE]: "Corrigir slug em blueprint.pages ou remover referência quebrada da navegação.",
  [COMPLETENESS_CODES.BROKEN_MENU]: "Sincronizar spec.navigation com blueprint.pages (todo item deve apontar para slug existente).",
  [COMPLETENESS_CODES.BUTTON_WITHOUT_ACTION]: "Definir onClick/href/to no CTA (ver ui-composer / system-render-engine).",
  [COMPLETENESS_CODES.CHART_WITHOUT_DATA]: "Popular props.data ou vincular a uma entidade com seed.",
  [COMPLETENESS_CODES.DASHBOARD_EMPTY_WIDGET]: "Adicionar KPIs reais do NicheBlueprint no dashboard.",
  [COMPLETENESS_CODES.PLACEHOLDER_CONTENT]: "Substituir texto placeholder por copy real do nicho.",
  [COMPLETENESS_CODES.TODO_STUB_MOCK]: "Remover marcações TODO/Stub/Mock antes de materializar.",
  [COMPLETENESS_CODES.BLUEPRINT_MANIFEST_MISMATCH]: "Reconciliar spec.blueprint.pages ↔ spec.pages (composeUI).",
  [COMPLETENESS_CODES.MISSING_EMPTY_STATE]: "Adicionar props.emptyState no bloco de tabela/lista.",
  [COMPLETENESS_CODES.MISSING_PERMISSIONS]: "Definir spec.permissions ou spec.roles.",
  [COMPLETENESS_CODES.ORPHAN_RELATION]: "Corrigir relations[].to para uma entidade existente.",
  [COMPLETENESS_CODES.DATABASE_INCONSISTENT]: "Garantir que toda entidade referenciada exista em spec.entities.",
  [COMPLETENESS_CODES.MISSING_AUTH_PAGE]: "Adicionar página de auth (login/signup/recovery) em blueprint.pages.",
  [COMPLETENESS_CODES.CRUD_MISSING_SEARCH]: "Habilitar props.search=true no bloco de tabela.",
  [COMPLETENESS_CODES.CRUD_MISSING_PAGINATION]: "Habilitar props.pagination=true no bloco de tabela.",
  [COMPLETENESS_CODES.CRUD_MISSING_FILTERS]: "Adicionar seção kind=filters ou props.filters na tabela.",
  [COMPLETENESS_CODES.CRUD_MISSING_DELETE_CONFIRM]: "Habilitar props.confirmDelete=true na ação de excluir.",
  [COMPLETENESS_CODES.DUPLICATE_SECTION]: "Remover seções repetidas do mesmo kind na mesma página.",
  [COMPLETENESS_CODES.MISSING_DASHBOARD]: "Adicionar página type=dashboard no blueprint.",
};

function findingOf(code: string, extra: Partial<CompletenessFinding>): CompletenessFinding {
  return {
    code,
    message: extra.message ?? code,
    severity: (extra.severity ?? (BLOCKING.has(code) ? "critical" : "medium")) as Severity,
    suggestion: extra.suggestion ?? REPAIR_SUGGESTION[code],
    autofix: extra.autofix ?? false,
    file: extra.file,
    component: extra.component,
    entity: extra.entity,
    page: extra.page,
    cause: extra.cause,
  };
}

export type CompletenessOptions = {
  /** application | saas | website — define quais requisitos são aplicáveis. */
  intent?: string;
};

/**
 * Roda o auditor de completude sobre o spec composto.
 * Semântico: só exige o que o tipo de produto realmente precisa.
 * Puro / síncrono / determinístico.
 */
export function auditProjectCompleteness(spec: unknown, options: CompletenessOptions = {}): CompletenessReport {
  const findings: CompletenessFinding[] = [];
  const specObj = (spec ?? {}) as Loose;

  const intent = lc(options.intent ?? specObj.projectIntent ?? specObj.intent ?? specObj.systemType ?? "");
  const isApplication = intent === "application";
  const isWebsite = intent === "website";

  // FASE 10 — INTENT AWARENESS
  const intent = lc(options.intent ?? specObj.projectIntent ?? specObj.intent ?? specObj.systemType ?? "");
  const isApplication = intent === "application";
  const isWebsite = intent === "website";

  console.log(`[CompletenessAuditor] Audit init: intent=${intent} (isApplication=${isApplication}) entities=${specObj.entities?.length || 0}`);

  
  const entities = asArr(specObj.entities);
  const entityNames = new Set(entities.map((e) => lc(e.name)));
  const classifications = new Map(classifyEntities(entities).map((c) => [c.name, c]));
  const seed = asArr(specObj.seed);
  const seedByEntity = new Map<string, Loose[]>();
  for (const bag of seed) seedByEntity.set(lc(bag.entity), asArr(bag.records));

  const blueprintPages = asArr((specObj.blueprint as Loose | undefined)?.pages);
  const specPages = asArr(specObj.pages);
  const pages = blueprintPages.length ? blueprintPages : specPages;
  const pageSlugs = new Set(pages.map((p) => lc(p.slug)));
  const navigation = asArr(specObj.navigation);
  const routes = asArr(specObj.routes);
  const permissions = asArr(specObj.permissions);
  const roles = asArr(specObj.roles);


  // 0) Estrutura completa obrigatória: entidades devem existir mesmo que
  //    banco esteja vazio. Dados reais só existem após uso do cliente.
  if (!entities.length) {
    findings.push(findingOf(COMPLETENESS_CODES.MISSING_ENTITIES, {
      file: "src/lib/system-spec.functions.ts",
      message: "Nenhuma entidade definida em spec.entities",
      cause: "Estrutura de banco ausente — SaaS precisa de schema mesmo sem dados",
    }));
  }

  // 0.1) Seeds fictícios = falha crítica. Banco vazio é permitido; dados
  //      fabricados NÃO são. Reaproveita o Zero Fake Data Gate.
  if (seed.length || specObj.records || specObj.demoMode || specObj.mockData || specObj.fixtures) {
    const zfd = assertNoSyntheticRecords(specObj);
    if (zfd.status === "FAILED") {
      for (const v of zfd.violations.slice(0, 20)) {
        findings.push(findingOf(COMPLETENESS_CODES.SYNTHETIC_SEED_DETECTED, {
          file: "src/lib/system-spec.functions.ts",
          message: `Dado fictício em ${v.path}: ${v.reason}${v.sample ? ` (ex: ${v.sample})` : ""}`,
          cause: "Seed/mock sintético — SaaS de produção deve iniciar com banco vazio",
        }));
      }
    }
  }

  // 1) Consistência blueprint ↔ manifest --------------------------------
  if (blueprintPages.length && specPages.length) {
    const bpSlugs = new Set(blueprintPages.map((p) => lc(p.slug)));
    const spSlugs = new Set(specPages.map((p) => lc(p.slug)));
    for (const sl of bpSlugs) {
      if (!spSlugs.has(sl)) {
        findings.push(findingOf(COMPLETENESS_CODES.BLUEPRINT_MANIFEST_MISMATCH, {
          message: `Página "${sl}" existe em blueprint.pages mas não em spec.pages`,
          page: sl, file: "src/lib/ui-composer.server.ts",
          cause: "composeUI não sincronizou spec.pages com blueprint.pages",
        }));
      }
    }
  }

  // 2) Entidades: fields obrigatórios + CRUD ---------------------------
  for (const ent of entities) {
    const name = lc(ent.name);
    if (!name) continue;
    const fields = asArr((ent.schema as Loose | undefined)?.fields ?? ent.fields);
    if (!fields.length) {
      findings.push(findingOf(COMPLETENESS_CODES.ENTITY_WITHOUT_FIELDS, {
        entity: name, file: "src/lib/system-spec.server.ts",
        message: `Entidade "${name}" sem fields`,
        cause: "Orquestrador não gerou schema.fields",
      }));
    }
    // CRUD semântico: só entidades de negócio, expostas e mutáveis exigem tela.
    const klass = classifications.get(name);
    const needsCrud = !isWebsite && (klass ? klass.requiresCrudScreen : true);
    if (needsCrud) {
      const hasCrudPage = pages.some((p) => {
        const slug = lc(p.slug);
        if (slug === name || slug.includes(name) || lc(p.entity) === name || lc(p.title).includes(name)) {
          const sections = asArr(p.sections);
          return sections.some((sec) => {
            const k = lc(sec.kind);
            // Aceita table, form, kanban, cards ou settings-form como implementação de CRUD
            return TABLE_KIND_RE.test(k) || k === "form" || k === "cards" || k === "kanban" || k === "settings-form";
          });
        }
        return false;
      });
      if (!hasCrudPage) {
        findings.push(findingOf(COMPLETENESS_CODES.ENTITY_WITHOUT_CRUD, {
          entity: name, file: "src/lib/ui-composer.server.ts",
          message: `Entidade de negócio "${name}" sem página CRUD (table/form)`,
          cause: `entidade classificada como ${klass?.semantic ?? "BUSINESS_ENTITY"} e exposta ao usuário`,
        }));
      }
    }

    // PRODUCTION_MODE: banco inicia vazio — entidades sem seed são o
    // comportamento correto. Regra desativada (nenhum finding emitido).
    void seedByEntity;
    // Relations órfãs
    for (const rel of asArr(ent.relations)) {
      const to = lc(rel.to ?? rel.target);
      if (to && !entityNames.has(to)) {
        findings.push(findingOf(COMPLETENESS_CODES.ORPHAN_RELATION, {
          entity: name, cause: `relation aponta para entidade inexistente "${to}"`,
          message: `Relação "${name} → ${to}" órfã`,
        }));
    }
  }

  // FASE 10 — API LAYER VALIDATION (Applications only)
  if (isApplication) {
    const backend = (specObj.applicationBackend ?? specObj.backend ?? {}) as Loose;
    const fns = asArr(backend.serverFunctions ?? backend.functions);
    const db = (specObj.applicationDatabase ?? specObj.applicationDb ?? specObj.database ?? {}) as Loose;
    const tables = asArr(db.tables);

    const applicationDb = (specObj.applicationDatabase ?? specObj.applicationDb ?? specObj.database ?? {}) as Loose;
    const dbTables = asArr(applicationDb.tables);

    if (entities.length > 0 && !dbTables.length) {
      findings.push(findingOf(COMPLETENESS_CODES.DATABASE_INCONSISTENT, {
        message: `Entidades definidas mas nenhuma tabela materializada no Database Policy (Tables: ${dbTables.length})`,
        severity: "critical",
        cause: "ApplicationDatabasePolicy falhou ao gerar o schema das tabelas"
      }));
    }

    if (entities.length > 0 && !fns.length) {
      findings.push(findingOf(COMPLETENESS_CODES.MISSING_API_LAYER, {
        message: "Aplicação funcional sem camada de API/Server Functions definida",
        severity: "critical",
        cause: "ApplicationBackendEngine não materializou funções de servidor para as entidades",
      }));
    }
  }
  }

  // 3) Páginas / seções / botões / gráficos ----------------------------
  for (const page of pages) {
    const slug = lc(page.slug);
    const sections = asArr(page.sections);
    const pType = lc(page.type);
    if (!sections.length && !["auth", "settings"].includes(pType)) {
      findings.push(findingOf(COMPLETENESS_CODES.EMPTY_PAGE, {
        page: slug, file: "src/lib/ui-composer.server.ts",
        message: `Página "${slug || page.title}" sem seções`,
      }));
      continue;
    }

    for (const sec of sections) {
      const kind = lc(sec.kind);
      if (!kind) continue;
      if (!KNOWN_SECTION_KINDS.has(kind)) {
        const severity: Severity = isApplication ? "medium" : "critical";
        findings.push(findingOf(COMPLETENESS_CODES.INVALID_SECTION_KIND, {
          page: slug, component: kind,
          severity,
          file: "src/components/ai-builder/system-render-engine.tsx",
          message: `Kind inválido "${kind}" na página "${slug}"`,
          cause: "kind não registrado em KNOWN_SECTION_KINDS",
        }));
      }

      const props = (sec.props as Loose | undefined) ?? {};

      // Tabelas → precisam de entidade
      if (TABLE_KIND_RE.test(kind)) {
        const entRef = lc(sec.entity ?? props.entity ?? props.entityName);
        if (entRef && !entityNames.has(entRef)) {
          findings.push(findingOf(COMPLETENESS_CODES.TABLE_WITHOUT_ENTITY, {
            page: slug, component: "TableBlock", entity: entRef,
            message: `Tabela referencia entidade inexistente "${entRef}"`,
          }));
        }
        // empty state
        if (!props.emptyState && !props.empty && !props.emptyText) {
          findings.push(findingOf(COMPLETENESS_CODES.MISSING_EMPTY_STATE, {
            page: slug, component: "TableBlock",
            severity: "low",
            message: `Tabela em "${slug}" sem props.emptyState`,
          }));
        }
      }

      // Gráficos → precisam de FONTE DE DADOS real (banco pode iniciar vazio).
      if (/^chart-/.test(kind)) {
        const data = props.data ?? props.series ?? props.items;
        const dataArr = Array.isArray(data) ? data : [];
        const entRef = lc(sec.entity ?? props.entity);
        const dataSource = props.dataSource ?? props.query ?? props.aggregation ?? props.metric ?? props.source;
        const boundToEntity = Boolean(entRef && entityNames.has(entRef));
        if (!dataArr.length && !boundToEntity && !dataSource) {
          findings.push(findingOf(COMPLETENESS_CODES.CHART_WITHOUT_DATA, {
            page: slug, component: kind,
            message: `Gráfico "${kind}" em "${slug}" sem fonte de dados (dataSource/entity)`,
            cause: "widget gerado sem vínculo com entidade ou agregação real",
          }));
        }
      }

      // KPI grid do dashboard → cada KPI precisa de métrica/fonte real.
      if (/^(kpi|kpis|kpi-grid|stats|metrics)$/.test(kind) && pType === "dashboard") {
        const items = asArr(props.items);
        const invalid = items.filter((it) => {
          const label = s(it.label ?? it.title ?? it.name).trim();
          const src = it.dataSource ?? it.entity ?? it.metric ?? it.query ?? it.aggregation ?? it.value;
          return !label || src == null || s(src).trim() === "";
        });
        if (!items.length) {
          findings.push(findingOf(COMPLETENESS_CODES.DASHBOARD_EMPTY_WIDGET, {
            page: slug, component: kind,
            message: `Dashboard "${slug}" com KPI vazio`,
          }));
        } else if (invalid.length) {
          findings.push(findingOf(COMPLETENESS_CODES.DASHBOARD_EMPTY_WIDGET, {
            page: slug, component: kind,
            message: `Dashboard "${slug}" com ${invalid.length} KPI(s) sem label/métrica`,
            cause: "KPI sem dataSource/metric — widget não pode ser materializado",
          }));
        }
      }


      // Placeholder / TODO / Stub / Mock em toda a seção
      const blob = JSON.stringify(sec).toLowerCase();
      if (/\b(todo|fixme|stub|mock|fake|dummy)\b/.test(blob)) {
        findings.push(findingOf(COMPLETENESS_CODES.TODO_STUB_MOCK, {
          page: slug, component: kind,
          message: `Marcação TODO/Stub/Mock encontrada em "${slug}/${kind}"`,
        }));
      } else if (PLACEHOLDER_RE.test(blob)) {
        findings.push(findingOf(COMPLETENESS_CODES.PLACEHOLDER_CONTENT, {
          page: slug, component: kind,
          severity: "medium",
          message: `Placeholder detectado em "${slug}/${kind}"`,
        }));
      }

      // Botões sem ação
      const buttons = [
        ...asArr(props.actions),
        ...asArr(props.buttons),
        ...asArr((props as Loose).cta),
      ];
      if (props.primaryCta) buttons.push(props.primaryCta as Loose);
      if (props.secondaryCta) buttons.push(props.secondaryCta as Loose);
      for (const btn of buttons) {
        if (!btn || typeof btn !== "object") continue;
        const label = s(btn.label ?? btn.text ?? btn.title);
        const hasAction = btn.href || btn.to || btn.url || btn.action || btn.onClick || btn.event;
        if (label && !hasAction) {
          findings.push(findingOf(COMPLETENESS_CODES.BUTTON_WITHOUT_ACTION, {
            page: slug, component: kind,
            severity: "high",
            message: `Botão "${label}" em "${slug}" sem ação`,
          }));
        }
      }

      // Tabs vazias
      if (kind === "tabs") {
        const tabs = asArr(props.tabs ?? props.items);
        for (const tab of tabs) {
          const inner = asArr(tab.sections ?? tab.content);
          if (!inner.length && !tab.entity && !tab.render) {
            findings.push(findingOf(COMPLETENESS_CODES.EMPTY_TAB, {
              page: slug, component: `tab:${s(tab.label ?? tab.title)}`,
              severity: "high",
              message: `Aba "${s(tab.label ?? tab.title)}" vazia em "${slug}"`,
            }));
          }
        }
      }
    }
  }

  // 4) Navegação / rotas quebradas -------------------------------------
  const collectNavHrefs = (nodes: Loose[]): string[] => {
    const out: string[] = [];
    const walk = (arr: Loose[]) => {
      for (const n of arr) {
        const href = s(n.href ?? n.to ?? n.slug ?? n.path);
        if (href) out.push(href);
        if (Array.isArray(n.children)) walk(n.children as Loose[]);
        if (Array.isArray(n.items)) walk(n.items as Loose[]);
      }
    };
    walk(nodes);
    return out;
  };
  const navHrefs = [...collectNavHrefs(navigation), ...routes.map((r) => s(r.path ?? r.slug))];
  for (const href of navHrefs) {
    if (!href) continue;
    const norm = href.replace(/^\//, "").split(/[?#]/)[0];
    if (!norm) continue;
    if (/^(https?:|mailto:|tel:)/.test(href)) continue;
    if (!pageSlugs.has(norm) && !pageSlugs.has(href)) {
      findings.push(findingOf(COMPLETENESS_CODES.BROKEN_MENU, {
        message: `Menu aponta para rota inexistente "${href}"`,
        severity: "high",
        cause: "navigation/routes desincronizados com blueprint.pages",
      }));
    }
  }

  // 5) Permissões ------------------------------------------------------
  if (!permissions.length && !roles.length) {
    findings.push(findingOf(COMPLETENESS_CODES.MISSING_PERMISSIONS, {
      severity: "medium",
      message: "Nenhuma role/permission definida no spec",
    }));
  }

  // 6) Consistência de banco ------------------------------------------
  //    entidades referenciadas em seed devem existir
  for (const bag of seed) {
    const name = lc(bag.entity);
    if (name && !entityNames.has(name)) {
      findings.push(findingOf(COMPLETENESS_CODES.DATABASE_INCONSISTENT, {
        entity: name,
        message: `Seed para entidade "${name}" que não existe em spec.entities`,
      }));
    }
  }

  // 7) Auth Strategy Matrix → rotas exigidas -------------------------
  //    Só exige o que a estratégia de autenticação declarou.
  const hasLogin = pages.some((p) => /login|entrar|sign[-_ ]?in/i.test(s(p.slug)));
  const hasSignup = pages.some((p) => /signup|sign[-_ ]?up|cadastro|criar[-_ ]?conta|register/i.test(s(p.slug)));
  const hasRecovery = pages.some((p) => /recover|reset|esqueci|forgot/i.test(s(p.slug)));
  const hasDashboard = pages.some((p) => lc(p.type) === "dashboard");
  const kind = lc((specObj as { systemType?: string; kind?: string }).systemType ?? (specObj as { kind?: string }).kind);
  const auth = ((specObj.authentication ?? specObj.auth ?? {}) as Loose);
  const authRequired = auth.required !== false && !isWebsite;
  const authBlob = JSON.stringify(auth ?? {}).toLowerCase();
  const requiresSignup = auth.signup === true || auth.selfServiceSignup === true || /signup|sign[-_ ]?up|cadastro|register/.test(authBlob) || (!isApplication && kind === "saas");
  const requiresRecovery = auth.recovery === true || auth.passwordRecovery === true || /recover|reset|forgot|esqueci/.test(authBlob);
  const isSaaS = kind === "saas" || (!isApplication && !isWebsite && pages.length > 3);

  if (authRequired) {
    const matrix: Array<readonly [boolean, boolean, string]> = [
      [true, hasLogin, "login"],
      [requiresSignup, hasSignup, "signup"],
      [requiresRecovery, hasRecovery, "recovery"],
    ];
    for (const [required, present, name] of matrix) {
      if (required && !present) {
        findings.push(findingOf(COMPLETENESS_CODES.MISSING_AUTH_PAGE, {
          message: `Página de auth "${name}" ausente`, severity: "high",
          cause: "exigida pela estratégia de autenticação declarada no projeto",
        }));
      }
    }
  }
  if (isSaaS && !hasDashboard) {
    findings.push(findingOf(COMPLETENESS_CODES.MISSING_DASHBOARD, {
      message: "Nenhuma página type=dashboard encontrada",
    }));
  }


  // 8) CRUD sub-parts + duplicatas por página -------------------------
  for (const page of pages) {
    const slug = lc(page.slug);
    const sections = asArr(page.sections);
    const kindCount = new Map<string, number>();
    for (const sec of sections) {
      const k = lc(sec.kind);
      kindCount.set(k, (kindCount.get(k) ?? 0) + 1);
      if (TABLE_KIND_RE.test(k)) {
        const props = (sec.props as Loose | undefined) ?? {};
        if (!props.search && !props.searchable) {
          findings.push(findingOf(COMPLETENESS_CODES.CRUD_MISSING_SEARCH, {
            page: slug, component: k, severity: "medium",
            message: `Tabela em "${slug}" sem busca`,
          }));
        }
        if (!props.pagination && !props.paginated && !props.pageSize) {
          findings.push(findingOf(COMPLETENESS_CODES.CRUD_MISSING_PAGINATION, {
            page: slug, component: k, severity: "low",
            message: `Tabela em "${slug}" sem paginação`,
          }));
        }
        const hasFiltersSibling = sections.some((s2) => lc(s2.kind) === "filters");
        if (!hasFiltersSibling && !props.filters) {
          findings.push(findingOf(COMPLETENESS_CODES.CRUD_MISSING_FILTERS, {
            page: slug, component: k, severity: "low",
            message: `Tabela em "${slug}" sem filtros`,
          }));
        }
        const actions = [...asArr(props.rowActions), ...asArr(props.actions)];
        const del = actions.find((a) => /delete|excluir|remover/i.test(s(a.label ?? a.action ?? a.id)));
        if (del && !del.confirm && !del.confirmDelete) {
          findings.push(findingOf(COMPLETENESS_CODES.CRUD_MISSING_DELETE_CONFIRM, {
            page: slug, component: k, severity: "medium",
            message: `Ação "excluir" em "${slug}" sem confirmação`,
          }));
        }
      }
    }
    for (const [k, n] of kindCount) {
      if (n > 1 && /^(hero|kpi-grid|filters|page-header|cta-final|footer|dashboard)$/.test(k)) {
        findings.push(findingOf(COMPLETENESS_CODES.DUPLICATE_SECTION, {
          page: slug, component: k, severity: "medium",
          message: `Seção "${k}" duplicada (${n}x) em "${slug}"`,
        }));
      }
    }
  }

  // ----- Consolidação + causa raiz / erros derivados -------------------
  const criticals = findings.filter((f) => BLOCKING.has(f.code));

  // Erros estruturais que geram cascata. Quando presentes, os demais são
  // marcados como derivados e não contam como problemas independentes.
  const ROOT_CODES = [
    COMPLETENESS_CODES.MISSING_ENTITIES,
    COMPLETENESS_CODES.BLUEPRINT_MANIFEST_MISMATCH,
    COMPLETENESS_CODES.EMPTY_PAGE,
    COMPLETENESS_CODES.BROKEN_ROUTE,
  ] as string[];
  const DERIVED_OF_ROOT = new Set<string>([
    COMPLETENESS_CODES.BROKEN_MENU,
    COMPLETENESS_CODES.ENTITY_WITHOUT_CRUD,
    COMPLETENESS_CODES.TABLE_WITHOUT_ENTITY,
    COMPLETENESS_CODES.CHART_WITHOUT_DATA,
    COMPLETENESS_CODES.DASHBOARD_EMPTY_WIDGET,
    COMPLETENESS_CODES.MISSING_EMPTY_STATE,
  ]);
  const rootCauses = [...new Set(criticals.filter((f) => ROOT_CODES.includes(f.code)).map((f) => f.code))];
  const derivedCount = rootCauses.length
    ? findings.filter((f) => DERIVED_OF_ROOT.has(f.code)).length
    : 0;

  const errorCode = (rootCauses[0] ?? criticals[0]?.code) ?? null;
  const score = Math.max(0, 100 - findings.length * 3 - criticals.length * 7);

  return {
    status: criticals.length ? "BLOCK_DELIVERY" : "APPROVED",
    errorCode,
    criticalErrors: criticals.map((f) => `${f.code}: ${f.message}`),
    findings,
    rootCauses,
    derivedCount,
    score,
    checkedAt: new Date().toISOString(),
  };

}
/** Serializa o relatório para log estruturado. */
export function formatCompletenessReport(report: CompletenessReport): string {
  const lines = [
    `[completeness] ${report.status} score=${report.score} findings=${report.findings.length}` +
      (report.rootCauses?.length ? ` root=${report.rootCauses.join(",")} derived=${report.derivedCount ?? 0}` : ""),
  ];

  for (const f of report.findings.slice(0, 30)) {
    lines.push(
      `  · [${f.severity}] ${f.code} ${f.entity ? `entity=${f.entity} ` : ""}${f.page ? `page=${f.page} ` : ""}${f.component ? `at=${f.component} ` : ""}— ${f.message}${f.suggestion ? ` → ${f.suggestion}` : ""}`,
    );
  }
  return lines.join("\n");
}

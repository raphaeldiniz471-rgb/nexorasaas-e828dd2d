import { runApplicationSpecification, type ApplicationSpecification } from "./application-spec.server";
import { buildApplicationBackend, type ApplicationBackendManifest } from "./application-backend-engine.server";
import { ApplicationDatabasePolicy, type ApplicationDatabasePolicyResult } from "./application-database-policy.server";
import { buildApplicationUi } from "./application-ui-engine.server";
import { runApplicationQualityGate } from "./application-quality-gate.server";
import { runApplicationBuild } from "./application-build-orchestrator.server";
import { buildApplicationContract } from "./execution/contract";
import { newTraceId } from "./execution/execution-record.server";
import { runApplicationExecution } from "./execution/application-execution-engine.server";
import { enqueueJob } from "./job-queue.server";

import type { SaasAgentReport, SaasPipelineOutcome } from "./saas-pipeline.server";
import type { ProjectIntent } from "./project-intent-classifier";

const CRUD_ACTIONS = [
  { type: "create", label: "Novo" },
  { type: "edit", label: "Editar" },
  { type: "delete", label: "Excluir" },
];

/** Toda tabela de aplicativo expõe CRUD real e estado vazio tratado. */
function tableProps(entity: string | undefined, extra: Record<string, unknown> = {}) {
  return {
    entity,
    crud: true,
    rowActions: CRUD_ACTIONS,
    toolbar: [{ type: "create", label: "Novo registro" }],
    emptyState: { title: "Nenhum registro ainda", description: "Cadastre o primeiro registro para começar.", action: { type: "create", label: "Novo registro" } },
    ...extra,
  };
}

/** Rótulo legível a partir do nome técnico da entidade. */
function labelize(name: string): string {
  return name.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
}

/** Forma singular simples para rótulos de ação ("agendamentos" → "agendamento"). */
function singular(name: string): string {
  const label = labelize(name).toLowerCase();
  return label.replace(/(oes)$/, "ão").replace(/s$/, "");
}


/**
 * Seções antigas só sobrevivem quando provam ligação com o prompt/entidades
 * (edição do usuário ou composição rastreada). Composições genéricas de
 * gerações anteriores são recompostas a partir do contrato atual.
 */
function sectionsAreAuthoritative(page: any, entities: ApplicationSpecification["entities"]): boolean {
  const sections = page.sections as any[];
  if (!Array.isArray(sections) || !sections.length) return false;
  const meta = (page.meta ?? {}) as Record<string, unknown>;
  if (meta["userEdited"] === true || meta["chatEdited"] === true) return true;
  const names = new Set(entities.map((e) => e.name));
  // Toda seção precisa apontar para uma entidade real do contrato atual.
  return sections.every((s) => {
    const bound = s?.data ?? s?.props?.entity ?? s?.props?.dataSource;
    return typeof bound === "string" && names.has(bound);
  });
}

function applicationSections(page: any, entities: ApplicationSpecification["entities"]): any[] {

  if (sectionsAreAuthoritative(page, entities)) return page.sections;
  // Páginas de apresentação não se ligam a entidades: preserva a composição rica.
  if (page.kind === "landing" && Array.isArray(page.sections) && page.sections.length) return page.sections;

  const route = String(page.route || page.slug || "/");
  const entity = page.entity || entities.find((item) => route.split("/").includes(item.name))?.name;
  const role = page.role || page.meta?.role;
  const header = { kind: "page-header", title: page.title || "Aplicativo", data: entity, props: { role } };
  if (page.kind === "calendar")
    return [
      header,
       { kind: "calendar", data: entity || "appointments", props: { role, entity: entity || "appointments", dateField: "scheduled_at", views: ["day", "week", "month"] } },
       { kind: "advanced-table", data: entity || "appointments", props: tableProps(entity || "appointments", { role, title: "Próximos agendamentos" }) },
    ];
  if (page.kind === "list") return [header, { kind: "advanced-table", data: entity, props: tableProps(entity, { role }) }];
  if (page.kind === "form" || page.kind === "profile") return [header, { kind: "form", data: entity, props: { role, entity } }];
  if (page.kind === "detail") return [header, { kind: "detail", data: entity, props: { role, entity } }];
  if (page.kind === "report") return [header, { kind: "chart-bar", data: entity, props: { role, dataSource: entity } }];
  if (page.kind === "dashboard") {
    // Home = tela de trabalho (blueprint oficial): saudação + ação principal,
    // destaque do próximo compromisso, catálogo, pessoas e resumo no fim.
    // A ordem é fixa, mas o CONTEÚDO nasce das entidades do prompt.
    const names = entities.map((e) => e.name);
    const flowEntity = entities.find((e) => /appointment|agendament|pedido|order|task|tarefa|transac|lancament|reserva/i.test(e.name)) || entities[0];
    const flow = flowEntity?.name;
    const catalog = names.find((n) => n !== flow && /service|servico|produto|product|pacote|package|plano/i.test(n));
    const people = names.find((n) => n !== flow && n !== catalog && /professional|barber|profissional|cliente|customer|member|equipe|staff|paciente|aluno/i.test(n))
      || names.find((n) => n !== flow && n !== catalog);
    const dateField = flowEntity?.fields.find((f) => /date|timestamptz|timestamp/i.test(f.type))?.name;

    // ESTRUTURA DE APLICATIVO DE AGENDAMENTO (barbearia, salão, clínica, estúdio):
    // saudação → CTA principal → próximo compromisso → serviços → profissionais
    // → horários rápidos → avaliações → fidelidade. Só entra o que existe no contrato.
    const isBooking = /appointment|agendament|reserva/i.test(flow ?? "") && Boolean(dateField);
    if (isBooking && flow) {
      const has = (re: RegExp) => names.find((n) => re.test(n));
      const slots = has(/business_hours|horario|hours|slot/i);
      const reviews = has(/review|avalia|feedback/i);
      const loyalty = has(/loyalt|fidelidad|point|credit/i);
      const booking: any[] = [
        {
          kind: "page-header",
          title: page.title || "Início",
          data: flow,
          props: {
            role,
            variant: "greeting",
            subtitle: "Seu próximo atendimento e tudo o que você pode fazer agora.",
            actions: [{ type: "create", label: `Agendar ${singular(flow)}`, entity: flow, variant: "primary" }],
          },
        },
        {
          kind: "cards",
          title: `Próximo ${singular(flow)}`,
          data: flow,
          props: {
            role, entity: flow, variant: "highlight", limit: 1, orderBy: dateField, order: "asc",
            emptyState: { title: `Nenhum ${singular(flow)} marcado`, description: "Escolha um horário para começar.", action: { type: "create", label: `Agendar ${singular(flow)}`, entity: flow } },
          },
        },
      ];
      if (catalog) booking.push({ kind: "cards", title: labelize(catalog), data: catalog, props: { role, entity: catalog, variant: "carousel", emptyState: { title: `Nenhum item em ${labelize(catalog).toLowerCase()}`, description: "Cadastre o primeiro para exibir aqui.", action: { type: "create", label: `Novo ${singular(catalog)}`, entity: catalog } } } });
      if (people) booking.push({ kind: "cards", title: labelize(people), data: people, props: { role, entity: people, variant: "avatar-carousel", emptyState: { title: `Nenhum registro em ${labelize(people).toLowerCase()}`, description: "Cadastre o primeiro para exibir aqui.", action: { type: "create", label: `Novo ${singular(people)}`, entity: people } } } });
      if (slots) booking.push({ kind: "cards", title: "Horários rápidos", data: slots, props: { role, entity: slots, variant: "chips", emptyState: { title: "Nenhum horário configurado", description: "Defina os horários de atendimento.", action: { type: "create", label: "Novo horário", entity: slots } } } });
      booking.push({
        kind: "agenda",
        title: `Sua agenda`,
        data: flow,
        props: { role, entity: flow, dateField, views: ["day", "week"], emptyState: { title: "Agenda livre", description: "Nada marcado neste período.", action: { type: "create", label: `Agendar ${singular(flow)}`, entity: flow } } },
      });
      if (reviews) booking.push({ kind: "cards", title: "Avaliações", data: reviews, props: { role, entity: reviews, variant: "review", limit: 3, emptyState: { title: "Sem avaliações ainda", description: "As avaliações aparecem aqui após os atendimentos." } } });
      if (loyalty) booking.push({ kind: "kpi-grid", title: "Fidelidade", data: loyalty, props: { role, items: [{ label: labelize(loyalty), dataSource: loyalty, metric: "sum" }] } });
      return booking;
    }

    const sections: any[] = [

      {
        kind: "page-header",
        title: page.title || "Início",
        data: flow,
        props: {
          role,
          subtitle: flow ? `Acompanhe ${labelize(flow).toLowerCase()} e siga com o dia.` : "Tudo o que você precisa hoje, em um só lugar.",
          actions: flow ? [{ type: "create", label: `Novo ${singular(flow)}`, entity: flow }] : [],
        },
      },
    ];
    if (flow && dateField) {
      sections.push({
        kind: "agenda",
        title: `Próximos ${labelize(flow).toLowerCase()}`,
        data: flow,
        props: {
          role, entity: flow, dateField, views: ["day", "week"],
          emptyState: { title: `Nenhum ${singular(flow)} por aqui`, description: "Crie o primeiro registro para começar a operar.", action: { type: "create", label: `Novo ${singular(flow)}`, entity: flow } },
        },
      });
    }
    const cardEmpty = (name: string) => ({
      title: `Nenhum registro em ${labelize(name).toLowerCase()}`,
      description: "Cadastre o primeiro item para ver tudo aqui.",
      action: { type: "create", label: `Novo ${singular(name)}`, entity: name },
    });
    if (catalog) sections.push({ kind: "cards", title: labelize(catalog), data: catalog, props: { role, entity: catalog, emptyState: cardEmpty(catalog) } });
    if (people) sections.push({ kind: "cards", title: labelize(people), data: people, props: { role, entity: people, emptyState: cardEmpty(people) } });
    if (flow) {
      sections.push({
        kind: "advanced-table",
        title: `${labelize(flow)} recentes`,
        data: flow,
        props: tableProps(flow, { role, limit: 5 }),
      });
    }

    sections.push({
      kind: "kpi-grid",
      title: "Resumo",
      data: flow,
      props: { role, items: entities.slice(0, 4).map((e) => ({ label: e.name, dataSource: e.name, metric: "count" })) },
    });
    sections.push({ kind: "activity-feed", title: "Atividade recente", data: flow, props: { role, dataSource: flow } });
    return sections;
  }

  return [header, { kind: "activity-feed", data: entities[0]?.name, props: { role, dataSource: entities[0]?.name } }];

}

export function normalizeApplicationScreens(pages: any[], baseline: any[], entities: ApplicationSpecification["entities"]): any[] {
  const composedRoutes = new Set(pages.map((page) => page.route || page.slug).filter(Boolean));
  let source = pages.length >= 2
    ? [...pages, ...baseline.filter((page) => !composedRoutes.has(page.route || page.slug))]
    : baseline;
  if (!source.some((page) => (page.route || page.slug) === "/")) source = [baseline[0], ...source].filter(Boolean);
  return source.map((page) => {
    const route = page.route || page.slug || (page.path ? `/${String(page.path).replace(/^\//, "")}` : "/");
    const prevMeta = (page.meta ?? {}) as Record<string, unknown>;
    return {
      ...page,
      route,
      slug: route === "/" ? "home" : String(route).replace(/^\//, ""),
      role: page.role || page.meta?.role,
      roleSlug: page.roleSlug || page.meta?.roleSlug,
      type: page.type ?? page.meta?.type ?? (page.kind === "landing" ? "landing" : undefined),
      meta: {
        ...prevMeta,
        type: page.type ?? page.meta?.type ?? (page.kind === "landing" ? "landing" : null),
        role: page.role || page.meta?.role,
        roleSlug: page.roleSlug || page.meta?.roleSlug,
        entity: page.entity,
        // Origem obrigatória (RENDER_PAGE_WITHOUT_ORIGIN)
        origin: (prevMeta["origin"] as string) || "business_runtime",
        why: (prevMeta["why"] as string) || `Tela "${page.title ?? route}" derivada do contrato do aplicativo.`,
        evidence: Array.isArray(prevMeta["evidence"]) && (prevMeta["evidence"] as unknown[]).length
          ? prevMeta["evidence"]
          : ["application_spec", `route:${route}`, ...(page.entity ? [`entity:${page.entity}`] : [])],
        trace: (prevMeta["trace"] && typeof prevMeta["trace"] === "object")
          ? prevMeta["trace"]
          : { origin: "application_ui_engine", route, kind: page.kind ?? null, entity: page.entity ?? null },
      },
      sections: applicationSections({ ...page, route }, entities),
    };

  });
}

/**
 * NEXORA — APPLICATION ENGINE PIPELINE (Fase 9).
 * Orquestrador central da materialização de aplicativos puros.
 */
export async function runApplicationPipeline(prompt: string, specIn: Record<string, unknown> = {}): Promise<SaasPipelineOutcome & { applicationTraceId?: string; stages: any[]; application: any }> {
  const stages: { stage: string; ok: boolean; notes: string[] }[] = [];
  const push = (stage: string, ok: boolean, notes: string[]) => {
    stages.push({ stage, ok, notes });
  };

  // 1. SPECIFICATION (PURE APPLICATION)
  let appSpec: ApplicationSpecification;
  try {
    appSpec = await runApplicationSpecification(prompt, specIn);
    push("specification", true, [`name=${appSpec.appName}`, `entities=${appSpec.entities.length}`]);
  } catch (e) {
    push("specification", false, [`falha na especificação: ${(e as Error).message}`]);
    throw e;
  }

  // 2. DATABASE POLICY (RLS & TABLES)
  const db: ApplicationDatabasePolicyResult = ApplicationDatabasePolicy(appSpec);
  push("database_policy", true, [`tables=${db.tables.length}`, `multiTenant=${db.multiTenant}`]);

  // 3. BACKEND ENGINE (SERVER FUNCTIONS)
  const backend: ApplicationBackendManifest = buildApplicationBackend(appSpec);
  push("backend_engine", true, [`functions=${backend.serverFunctions.length}`, `api=${backend.apiRoutes.length}`]);

  // 4. UI COMPOSITION (FRONTEND) — APPLICATION nasce diretamente do seu
  // contrato, sem atravessar o compositor de landing/SaaS.
  let coreSpec: any = {};
  let ui: any = { screens: [], navigation: [] };
  let coreOk = true;

  try {
    const baseline = buildApplicationUi(appSpec, { prompt });
    const normalizedScreens = normalizeApplicationScreens(baseline.screens as any[], baseline.screens as any[], appSpec.entities);
    ui = { ...baseline, screens: normalizedScreens };

    coreSpec = {
      projectIntent: "application",
      intent: "application",
      systemType: "application",
      appName: appSpec.appName,
      intention: { intent: "application", goal: appSpec.description, audience: appSpec.targetUsers.join(", "), business: appSpec.appName, summary: appSpec.description },
      applicationBackend: backend,
      applicationDb: db,
      applicationDatabase: db,
      applicationUi: ui,
      entities: appSpec.entities,
      states: [],
      flows: [],
      roles: appSpec.roles.map((name) => ({ name, label: name })),
      permissions: appSpec.permissions,
      navigation: baseline.navigation,
      pages: normalizedScreens,
      routes: normalizedScreens.map((page: any) => ({ path: page.route, page: page.slug, auth: page.role !== "*", roles: page.role && page.role !== "*" ? [page.role] : [] })),
      seed: [],
      blueprint: {
        pages: normalizedScreens,
        navigation: baseline.navigation,
      }
    };
    
    push("system_spec", true, ["materialização pura (bypass SaaS)"]);
  } catch (e) {
    coreOk = false;
    push("system_spec", false, [`falha na materialização: ${(e as Error).message}`]);
  }

  push("functional_verification", coreOk, [coreOk ? "artefatos materializados" : "materialização incompleta"]);

  // 5. QUALITY GATE
  const quality = runApplicationQualityGate({ spec: appSpec, db, ui, backend });
  
  const { auditProjectContamination } = await import("./project-context-contamination-auditor.server");
  const contaminationCheck = await auditProjectContamination("application", specIn as any);
  if (contaminationCheck.level === "CONTAMINATED") {
    quality.ok = false;
    quality.errors.push(`PURITY_VIOLATION: ${contaminationCheck.explanation}`);
  }

  push("quality_gate", quality.ok, [...quality.errors, ...quality.warnings, `checks=${quality.checks.length}`]);

  // 6. STATIC VALIDATION (estrutura do projeto) — não é "build".
  const staticValidation = runApplicationBuild({ ui, db });
  push("static_validation", staticValidation.ok, [...staticValidation.errors, ...staticValidation.repairs, `routes=${staticValidation.routes.length}`]);

  // 7. EXECUTION ENGINE V1 — contrato único + execução real (migration, testes,
  // sandbox/build/runtime/smoke quando o ambiente permite). Nada aqui declara
  // sucesso sem evidência real.
  const projectId = (specIn["projectId"] as string) ?? "unknown";
  const traceId = newTraceId("app");
  const baseContract = buildApplicationContract({
    prompt,
    spec: appSpec,
    db,
    backend,
    ui,
    applicationId: (specIn["applicationId"] as string) || projectId || "generated",
    projectId,
    traceId,
  });

  // 7.1 DOMAIN RULES AGENT V1 — regras estruturadas + verificação real.
  const { runDomainRulesPipeline, mergeDomainRulesIntoApplicationContract, verifyDomainRules, createSupabaseRuleExecutor, computeDomainRulesMetrics } =
    await import("./domain-rules");
  const requirementsContract = appSpec.requirementsContract;
  const rulesPipeline = requirementsContract
    ? runDomainRulesPipeline({
        requirements: requirementsContract,
        schema: baseContract.metadata.schema,
        traceId,
        prompt,
      })
    : null;

  const contract = rulesPipeline
    ? mergeDomainRulesIntoApplicationContract(baseContract, rulesPipeline.contract)
    : baseContract;

  const canExecuteRules =
    Boolean(rulesPipeline) && specIn["executeMigrations"] !== false && projectId !== "unknown" && projectId !== "test";

  // 7.2 CODEGEN REAL — o código é gerado ANTES da execução, a partir do mesmo
  // contrato materializado que o Preview consome. Sem arquivos reais não há
  // execução válida (antes o engine recebia `[]` e validava o vazio).
  const injectedFiles = (specIn["generatedFiles"] as { path: string; content: string }[] | undefined) ?? [];
  let generatedFiles = injectedFiles;
  if (!generatedFiles.length && coreOk) {
    const { compileApplicationFiles } = await import("./execution/codegen-bridge.server");
    const compiled = compileApplicationFiles({
      projectName: appSpec.appName,
      manifest: coreSpec,
      pages: (coreSpec.blueprint?.pages ?? []) as Record<string, unknown>[],
    });
    generatedFiles = compiled.files;
    push("codegen", compiled.ok, compiled.ok ? [`files=${compiled.files.length}`, `pages=${compiled.pages}`] : [`${compiled.code}: ${compiled.reason}`]);
  } else if (generatedFiles.length) {
    push("codegen", true, [`files=${generatedFiles.length} (injetados)`]);
  } else {
    push("codegen", false, ["sem contrato materializado para compilar"]);
  }

  // 7.3 GATE FUNCIONAL — auditoria do CÓDIGO EMITIDO (não da spec): botão sem
  // ação, link morto, formulário sem submit, tela sem bloco, entidade sem
  // tabela e CRUD incompleto. FAIL aqui bloqueia a entrega.
  const functional = (await import("./application-functional-gate.server")).runApplicationFunctionalGate({
    files: generatedFiles,
    entities: appSpec.entities.map((e) => e.name),
  });
  push("functional_gate", functional.ok, functional.ok ? ["código emitido funcional"] : functional.errors);

  // 7.3.1 CONTEXTO OFICIAL DE APLICATIVOS — regras verificáveis (raiz funcional,
  // sem landing/onboarding não pedidos, navegação enxuta, estados, feedback).
  const contextReport = await (async () => {
    const { auditApplicationContext } = await import("./application-context-rules.server");
    const { wantsPresentationPage } = await import("./application-ui-engine.server");
    const report = auditApplicationContext({
      screens: (ui.screens ?? []) as any[],
      // A navegação principal auditada é a enxuta (bottom nav / abas), não a
      // lista completa de rotas por papel.
      navigation: ((ui as any).mobileNav?.length ? (ui as any).mobileNav : (ui.navigation ?? [])) as any[],

      files: generatedFiles,
      presentationRequested: wantsPresentationPage(appSpec, prompt),
    });
    push("application_context_rules", report.ok, report.ok ? ["contexto de aplicativo respeitado"] : report.errors);
    return report;
  })();

  // 7.3.2 FIDELIDADE AO PROMPT — o app entregue precisa atender exatamente o
  // que o usuário escreveu no chat: nada pedido pode faltar, nada negado pode
  // aparecer. Falha aqui bloqueia a entrega.
  const fidelity = await (async () => {
    const { auditPromptFidelity } = await import("./application-prompt-fidelity.server");
    const report = auditPromptFidelity({
      prompt,
      entities: appSpec.entities,
      screens: (ui.screens ?? []) as any[],
      modules: appSpec.modules,
    });
    push("prompt_fidelity", report.ok, report.ok
      ? [`pedido=${report.requested.length}`, `entregue=${report.delivered.length}`, ...report.warnings]
      : [...report.errors, ...report.warnings]);
    return report;
  })();




  // 7.4 MÓDULOS DE ENTREGA — checagens reais (antes só existiam na animação):
  // responsividade, SEO, performance e segurança medidos nos artefatos gerados.
  {
    const { runApplicationModuleChecks } = await import("./application-module-checks.server");
    const moduleChecks = runApplicationModuleChecks({ files: generatedFiles, tables: db.tables });
    for (const c of moduleChecks) push(c.id, c.ok, c.notes);
  }


  const execution = await runApplicationExecution(contract, generatedFiles, {

    userId: (specIn["userId"] as string) ?? null,
    // Só entra na migration o SQL de regras cujas tabelas existem no contrato:
    // regras inferidas sobre entidades genéricas (ex.: `records`) quebravam o DDL.
    ...(() => {
      const known = new Set(contract.entities.map((e) => e.name.toLowerCase()));
      const safe = (rulesPipeline?.sql ?? []).filter((sql) => {
        const refs = [...String(sql).matchAll(/(?:TABLE|ON|FROM|UPDATE|INTO)\s+(?:[a-z0-9_]+\.)?([a-z0-9_]+)/gi)]
          .map((m) => (m[1] ?? "").toLowerCase())
          .filter((t) => t && !["if", "only", "each", "row", "conflict"].includes(t));
        return refs.length === 0 || refs.every((t) => known.has(t) || !/^[a-z0-9_]+$/.test(t));
      });
      return safe.length ? { ruleSql: safe } : {};
    })(),

    ...(rulesPipeline
      ? {
          verifyRules: async ({ migrationApplied }: { migrationApplied: boolean }) => {
            const supported = canExecuteRules && migrationApplied;
            return verifyDomainRules({
              contract: rulesPipeline.contract,
              tests: rulesPipeline.tests,
              plans: rulesPipeline.plans,
              executionId: `${traceId}_rules`,
              executor: supported ? createSupabaseRuleExecutor(baseContract.metadata.schema) : null,
              supported,
            });
          },
        }
      : {}),
    ...(specIn["executeMigrations"] === false ? { executeMigrations: false } : {}),
    // A criação interativa não pode depender do Execution Worker. O código,
    // banco e gates determinísticos são concluídos nesta requisição; a
    // validação remota só roda quando um chamador interno a habilita
    // explicitamente. Isso evita manter a tela de produção aberta por até
    // 15 minutos quando existe configuração de worker, mas nenhum worker
    // disponível para consumir a fila.
    executeRemote: specIn["executeSandbox"] === true,
    awaitMs: typeof specIn["awaitExecutionMs"] === "number" ? (specIn["awaitExecutionMs"] as number) : 0,
  });

  if (rulesPipeline && execution.rules) {
    const metrics = computeDomainRulesMetrics({
      contract: rulesPipeline.contract,
      tests: rulesPipeline.tests,
      plans: rulesPipeline.plans,
      report: execution.rules,
      requirementIds: requirementsContract!.requirements.map((r) => r.id),
    });
    push("domain_rules", execution.rules.approved, [
      `detected=${metrics.domain_rules_detected}`,
      `explicit=${metrics.domain_rules_explicit}`,
      `inferred=${metrics.domain_rules_inferred}`,
      `verified=${metrics.domain_rules_verified}`,
      `criticalCoverage=${execution.rules.coverage.criticalRuleCoverage}`,
      ...execution.rules.blocking.slice(0, 10).map((b) => `NOT_VERIFIED:${b}`),
    ]);
  }



  push("execution", execution.executionVerified, [
    `trace=${traceId}`,
    `state=${execution.state}`,
    `attempts=${execution.attempts}`,
    `migration=${execution.migration?.status ?? "NOT_RUN"}`,
    `tests=${execution.tests ? `${execution.tests.passed}/${execution.tests.total}` : "NOT_RUN"}`,
    `runtime=${execution.runtime?.status ?? "UNAVAILABLE"}`,
    `smoke=${execution.smoke?.status ?? "NOT_RUN"}`,
    ...execution.gate.errors,
  ]);

  // Transparência do plano de execução: quando não há runtime real disponível,
  // a entrega é declarada como verificada estaticamente — nunca como executada.
  const runtimeUnavailable =
    !execution.runtime || execution.runtime.status === "UNAVAILABLE" || execution.smoke?.status === "UNSUPPORTED_ENVIRONMENT";
  push("execution_plane", !runtimeUnavailable, [
    runtimeUnavailable
      ? "EXECUTION_PLANE_UNAVAILABLE: sem runtime remoto; validação estática + banco reais, sem smoke de runtime"
      : "runtime real validado",
  ]);

  push("delivery", execution.deployment.state === "DEPLOYED", [
    execution.deployment.state,
    execution.deployment.reason,
    ...(runtimeUnavailable ? ["runtime_verification=UNAVAILABLE"] : []),
  ]);

  // 8. BACKGROUND DEEP AUDIT
  if (projectId !== "unknown" && projectId !== "test") {
    void enqueueJob({
      tenantId: "system",
      projectId,
      type: "ai_batch",
      priority: "BACKGROUND",
      payload: { action: "DEEP_AUDIT", appSpec, db, ui, backend }
    } as any).catch(() => {});
  }

  const codegenStage = stages.find((s) => s.stage === "codegen");

  // ORQUESTRAÇÃO DO VEREDITO — separa DEFEITO REAL de AUSÊNCIA DE AMBIENTE.
  // Sem Execution Plane ativo a evidência é UNSUPPORTED: isso não é defeito do
  // aplicativo e não pode bloquear a criação; entrega segue como NÃO VERIFICADA.
  const environmentUnavailable =
    (execution as { executionPlaneAvailable?: boolean }).executionPlaneAvailable === false ||
    execution.state === "UNSUPPORTED_ENVIRONMENT";
  const executionErrors = environmentUnavailable
    ? execution.gate.errors.filter((e) => !/^RULE_NOT_VERIFIED/.test(e))
    : execution.gate.errors;
  if (environmentUnavailable) {
    push("execution_environment", true, ["EXECUTION_PLANE_UNAVAILABLE: entrega marcada como NÃO VERIFICADA (sem bloqueio)"]);
  }

  const errors = [
    ...quality.errors,
    ...staticValidation.errors,
    ...functional.errors,
    ...contextReport.errors,
    ...fidelity.errors,
    ...executionErrors,
    ...(coreOk ? [] : ["CORE_COMPOSITION_FAILED"]),
    ...(codegenStage && !codegenStage.ok ? [`CODEGEN_FAILED: ${codegenStage.notes.join(" | ")}`] : []),
    ...(generatedFiles.length === 0 ? ["NO_GENERATED_FILES"] : []),
  ];

  const ok = errors.length === 0;


  const reports: SaasAgentReport[] = [
    ...stages.map((s) => ({ agent: "orchestrator" as const, ok: s.ok, notes: [`${s.stage}: ${s.notes.join(" | ")}`] })),
  ];

  return {
    status: ok ? ("APPROVED" as const) : ("BLOCK_DELIVERY" as const),
    ...(ok ? {} : { errorCode: "APPLICATION_DELIVERY_BLOCKED" }),
    intent: "application" as ProjectIntent,
    strategy: {
      objective: `Entregar o aplicativo ${appSpec.appName}.`,
      users: appSpec.targetUsers,
      problem: appSpec.description,
      coreFeatures: appSpec.features,
      initialScope: appSpec.modules,
    },
    blueprint: {
      publicPages: [],
      internalPages: ui.screens.map((s: any) => s.route),
      entities: appSpec.entities.map((e) => e.name),
      modules: appSpec.modules,
      permissions: appSpec.permissions,
      userFlows: appSpec.features,
    },
    spec: { ...coreSpec, applicationContract: contract },
    reports,
    gate: { ok, errors },
    stages,
    application: {
      spec: appSpec,
      quality,
      contract,
      execution,
      executionVerified: execution.executionVerified,
      interviewExecuted: false,
      engine: "ApplicationEngine",
    },
    applicationTraceId: traceId
  };
}


export const ApplicationEngine = { runApplicationPipeline };

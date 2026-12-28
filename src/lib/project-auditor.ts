/**
 * Nexora — Auditor Enterprise de Projetos.
 * Cérebro independente que audita cada projeto gerado antes de aprovar.
 * Compara com regras de qualidade, blueprint do nicho e tipo de projeto.
 * Ciclo: Criador → Auditor → Correção → Final.
 */
import { SAAS_NICHE_BLUEPRINTS, detectNiche, type NicheBlueprint } from "./saas-niche-blueprints";

export type ProjectType = "saas" | "landing" | "marketplace" | "mobile" | "admin" | "institutional" | "application";

export type AuditInput = {
  requestedPrompt: string;
  detectedType: ProjectType;
  sections?: string[];              // seções da landing/site
  dashboardMetrics?: string[];      // métricas exibidas no dashboard interno
  modules?: string[];               // módulos internos da app
  hasAuth?: boolean;
  hasDatabase?: boolean;
  hasEmptyStates?: boolean;
  hasPermissions?: boolean;
  hasSignupPage?: boolean;          // página de cadastro real
  hasLoginPage?: boolean;           // página de login real
  hasSignupCta?: boolean;           // botão "Criar conta" no topo da landing
  hasLoginCta?: boolean;            // botão "Entrar" no topo da landing
  primaryCta?: string;              // texto do CTA principal da landing
  hasInternalApp?: boolean;         // existe área interna após login
  images?: Array<{ alt?: string; context?: string; section?: string }>;
  imageLayout?: {
    benefits?: "grid" | "stacked" | "none";
    services?: "grid" | "stacked" | "none";
    features?: "grid" | "stacked" | "none";
    heroValid?: boolean;
  };
  designScore?: number;             // 0-10
  /** Textos livres (copy da landing / labels) para detectar placeholders. */
  copy?: string[];
  /** Rótulos de dados demo carregados no app (seed). */
  seedData?: string[];
  /** Itens exibidos no dashboard/landing usados para checar aderência ao nicho. */
  landingItems?: string[];
};

/** Códigos críticos que BLOQUEIAM a entrega. */
export type CriticalCode =
  | "GENERIC_TEMPLATE_DETECTED"
  | "WRONG_DOMAIN_MODULE"
  | "WRONG_DASHBOARD"
  | "WRONG_SEED_DATA"
  | "WRONG_VISUAL_CONTEXT"
  | "PROJECT_CONTEXT_FAILED"
  | "CROSS_NICHE_CONTAMINATION";

export type AuditIssue = {
  severity: "critical" | "major" | "minor";
  area: "type" | "structure" | "niche" | "visual" | "ux" | "tech" | "template";
  message: string;
  code?: CriticalCode;
};

export type AuditReport = {
  name: string;
  type: ProjectType;
  niche: string | null;
  score: number;                     // 0-100
  status: "APPROVED" | "BLOCK_DELIVERY" | "PROJECT_CONTEXT_FAILED" | "REJECTED";
  band: "ready" | "good" | "prototype" | "not_approved";
  strengths: string[];
  issues: AuditIssue[];
  criticalErrors: string[];
  criticalCodes: CriticalCode[];
  requiredImprovements: string[];
};


// ─── Seções obrigatórias por tipo ─────────────────────────────────────
const LANDING_REQUIRED = [
  "hero", "benefits", "solution", "social_proof", "faq", "final_cta",
];

// ─── Palavras que denunciam imagem genérica/fora de nicho ─────────────
const OFFTOPIC_BY_NICHE: Record<string, string[]> = {
  veterinaria: ["comida", "prato", "escritório", "escritorio", "corporate", "office"],
  petshop: ["comida", "prato", "escritório", "escritorio"],
  barbearia: ["comida", "escritório", "escritorio", "pets"],
  salao: ["comida", "escritório", "escritorio"],
  restaurante: ["escritório", "escritorio", "pets", "veterin"],
  mercado: ["escritório", "escritorio"],
  academia: ["comida", "escritório", "escritorio"],
};

function inferProjectType(prompt: string): ProjectType {
  const p = prompt.toLowerCase();
  if (/aplicativo|app\b|aplica[çc][ãa]o\s+funcional/.test(p) && !/saas/.test(p)) return "application";
  if (/saas|plataforma|sistema|software|dashboard para|gest(ã|a)o/.test(p)) return "saas";
  if (/marketplace|marketplace/.test(p)) return "marketplace";
  if (/app mobile|aplicativo/.test(p)) return "mobile";
  if (/admin|erp|painel interno/.test(p)) return "admin";
  if (/landing|p(á|a)gina de vendas|vender/.test(p)) return "landing";
  return "institutional";
}

export function auditProject(input: AuditInput): AuditReport {
  const issues: AuditIssue[] = [];
  const strengths: string[] = [];
  const critical: string[] = [];
  const requestedType = inferProjectType(input.requestedPrompt);
  const blueprint = detectNiche(input.requestedPrompt);
  const niche = blueprint?.slug ?? null;

  // ETAPA 1 — Identificação
  if (requestedType !== input.detectedType) {
    critical.push(
      `Tipo entregue (${input.detectedType}) não corresponde ao pedido (${requestedType}).`,
    );
    issues.push({ severity: "critical", area: "type", message: "Tipo de projeto divergente." });
  } else {
    strengths.push(`Tipo de projeto correto: ${input.detectedType}.`);
  }

  // ETAPA 2 — Estrutura por tipo
  if (input.detectedType === "landing") {
    const sec = new Set((input.sections ?? []).map((s) => s.toLowerCase()));
    for (const req of LANDING_REQUIRED) {
      if (!sec.has(req)) {
        issues.push({ severity: "major", area: "structure", message: `Landing sem seção obrigatória: ${req}.` });
      }
    }
  }

  let saasIncomplete = false;
  if (input.detectedType === "saas" || input.detectedType === "application") {
    const isSaaS = input.detectedType === "saas";
    // SaaS exige landing + área interna. Checa dashboard e módulos.
    const hasInternal =
      input.hasInternalApp ??
      Boolean(input.dashboardMetrics?.length || input.modules?.length);

    if (isSaaS && (!hasInternal || !input.hasAuth)) {
      saasIncomplete = true;
      critical.push(
        "SAAS_INCOMPLETE: Projeto contém apenas página de vendas e não possui aplicação interna, autenticação ou área do usuário.",
      );
    }

    if (!input.hasAuth) critical.push("SaaS sem fluxo de autenticação.");
    if (!input.hasSignupPage) critical.push("SaaS sem página de cadastro.");
    if (!input.hasLoginPage) critical.push("SaaS sem página de login.");
    
    // Regra 24 bypass para APPLICATION (dispensa marketing layer)
    if (isSaaS) {
      if (!input.hasSignupCta) issues.push({ severity: "critical", area: "structure", message: 'Landing sem botão "Criar conta" no topo.' });
      if (!input.hasLoginCta) issues.push({ severity: "critical", area: "structure", message: 'Landing sem botão "Entrar" no topo.' });
      if (input.primaryCta && /whats|whatsapp/i.test(input.primaryCta)) {
        critical.push('CTA principal do SaaS não pode ser WhatsApp — use "Criar conta grátis" / "Testar plataforma" / "Começar agora".');
      }
    }

    if (!input.hasDatabase) critical.push("SaaS sem banco de dados relacional.");
    if (!input.dashboardMetrics?.length) critical.push("SaaS sem dashboard operacional.");
    if (!input.modules?.length) critical.push("SaaS sem módulos internos.");
    if (!input.hasEmptyStates) issues.push({ severity: "major", area: "ux", message: "Faltam estados vazios profissionais." });
    if (!input.hasPermissions) issues.push({ severity: "minor", area: "tech", message: "Sem sistema de permissões." });

    // ETAPA 2b — Auditoria por nicho (blueprint)
    if (blueprint) {
      auditNiche(input, blueprint, issues, strengths, critical);
    }
  }

  // ETAPA 3 — Auditoria visual
  const design = input.designScore ?? 7;
  if (design < 6) issues.push({ severity: "major", area: "visual", message: `Design fraco (nota ${design}/10).` });

  if (niche && input.images?.length) {
    const banned = OFFTOPIC_BY_NICHE[niche] ?? [];
    for (const img of input.images) {
      const ctx = `${img.alt ?? ""} ${img.context ?? ""}`.toLowerCase();
      if (banned.some((w) => ctx.includes(w))) {
        issues.push({
          severity: "critical",
          area: "visual",
          message: `Imagem fora do nicho (${niche}): "${ctx.trim()}".`,
        });
        critical.push(`Imagem fora do nicho detectada: ${ctx.trim()}`);
      }
    }
  }

  // ETAPA 3b — Organização de imagens (regra 18)
  const layout = input.imageLayout;
  if (layout) {
    for (const key of ["benefits", "services", "features"] as const) {
      if (layout[key] === "stacked") {
        critical.push(
          `IMAGE_LAYOUT_BROKEN: seção "${key}" com imagens empilhadas verticalmente. Use grid de cards (3 col desktop / 1 col mobile).`,
        );
        issues.push({
          severity: "critical",
          area: "visual",
          message: `Imagens empilhadas em ${key} — obrigatório grid de cards.`,
        });
      }
    }
    if (layout.heroValid === false) {
      issues.push({
        severity: "major",
        area: "visual",
        message: "Hero sem conexão entre texto e imagem (split ou imagem grande abaixo do texto).",
      });
    }
  }


  // ETAPA 4 — GENERIC TEMPLATE / DOMAIN MISMATCH (bloqueia entrega)
  const criticalCodes: CriticalCode[] = [];
  const pushCritical = (code: CriticalCode, message: string) => {
    criticalCodes.push(code);
    critical.push(`${code}: ${message}`);
    issues.push({ severity: "critical", area: "template", code, message });
  };

  const wordsOf = (s: string) =>
    s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
  const overlaps = (hay: string, needles: string[]) => {
    const hs = new Set(wordsOf(hay).flatMap((w) => [w, w.replace(/s$/, "")]));
    const ns = needles.flatMap(wordsOf);
    return ns.some((n) => hs.has(n) || hs.has(n.replace(/s$/, "")));
  };
  void overlaps;

  if (blueprint) {
    const nicheTokens = [
      blueprint.slug,
      blueprint.label,
      ...blueprint.modules.flatMap((m) => [m.name, ...(m.fields ?? [])]),
      ...blueprint.dashboardMetrics,
    ];
    const modulesText = (input.modules ?? []).join(" ");
    const dashText = (input.dashboardMetrics ?? []).join(" ");
    const seedText = (input.seedData ?? []).join(" ");
    const landingText = (input.landingItems ?? []).join(" ");


    // Niche Library é fonte de conhecimento — NÃO bloquear por divergência de nomes de módulos,
    // KPIs ou seed diferentes da biblioteca. Arquiteturas alternativas do mesmo nicho são válidas
    // (ex.: Alunos/Treinos vs Membros/Programas). Somente infra 100% genérica é bloqueada.
    const genericModuleNames = ["users", "roles", "permissions", "sessions", "metrics", "dashboard genérico", "generic"];
    if ((input.modules ?? []).length && (input.modules ?? []).every((m) => genericModuleNames.includes(m.toLowerCase()))) {
      pushCritical("GENERIC_TEMPLATE_DETECTED", "Módulos são apenas infraestrutura genérica (users/roles/metrics).");
    }
    // Sinaliza divergência de módulos/dashboard/seed como aviso, sem bloquear.
    void modulesText; void dashText; void seedText; void landingText;
    const wrongVisual = (input.images ?? []).some((img) => {
      const banned = OFFTOPIC_BY_NICHE[blueprint.slug] ?? [];
      const ctx = `${img.alt ?? ""} ${img.context ?? ""}`.toLowerCase();
      return banned.some((w) => ctx.includes(w));
    });
    if (wrongVisual) pushCritical("WRONG_VISUAL_CONTEXT", `Imagens fora do contexto de ${blueprint.label}.`);

    // ETAPA 4b — Contaminação cruzada (validação SEMÂNTICA, não estrutural).
    // A Niche Library é orientação; só bloqueia quando o projeto claramente
    // pertence a OUTRO nicho — não quando compartilha vocabulário genérico
    // (planos, benefícios, caixa, ficha, cadastro, faturamento, etc.).
    const haystack = [
      (input.modules ?? []).join(" "),
      (input.dashboardMetrics ?? []).join(" "),
      (input.seedData ?? []).join(" "),
      (input.landingItems ?? []).join(" "),
      (input.copy ?? []).join(" "),
    ].join(" ").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

    // Vocabulário comum de qualquer SaaS (landing, auth, pagamentos, gestão).
    // Nunca conta como contaminação, mesmo se aparecer em um único blueprint.
    const GENERIC_SAAS_VOCAB = new Set<string>([
      "planos", "plano", "precos", "preco", "pricing", "beneficios", "beneficio",
      "cadastro", "cadastros", "login", "signup", "conta", "contas", "usuario", "usuarios",
      "cliente", "clientes", "faturamento", "financeiro", "pagamentos", "pagamento",
      "caixa", "fechamento", "recebimentos", "recibos", "relatorio", "relatorios",
      "agenda", "agendamento", "agendamentos", "notificacoes", "notificacao",
      "ficha", "fichas", "cardapio", "produto", "produtos", "estoque",
      "dashboard", "painel", "metricas", "metrica",
      "avaliacoes", "avaliacao", "membros", "membro", "programas", "programa",
      "frequencia", "mensalidades", "mensalidade", "pedidos", "pedido", "servicos", "servico",

    ]);

    // Tokens que aparecem em >=2 blueprints também são genéricos.
    const tokenFreq = new Map<string, number>();
    for (const bp of Object.values(SAAS_NICHE_BLUEPRINTS)) {
      const bpTokens = new Set(
        [
          bp.slug, bp.label,
          ...bp.modules.flatMap((m) => [m.name, ...(m.fields ?? [])]),
          ...bp.dashboardMetrics,
        ].flatMap(wordsOf).filter((t) => t.length >= 4),
      );
      for (const t of bpTokens) tokenFreq.set(t, (tokenFreq.get(t) ?? 0) + 1);
    }

    // MÓDULO é estrutura, não texto: um módulo exclusivo de outro nicho é
    // contaminação imediata, mesmo isolado (ex.: "pets" em academia).
    const ownModuleTokens = new Set(
      [
        blueprint.slug, blueprint.label,
        ...blueprint.modules.flatMap((m) => [m.name, ...(m.fields ?? [])]),
        ...blueprint.dashboardMetrics,
      ].flatMap(wordsOf),
    );
    const moduleTokens = new Set(
      (input.modules ?? []).flatMap((m) => {
        const raw = typeof m === "string" ? m : String((m as { name?: string; label?: string })?.name ?? (m as { label?: string })?.label ?? "");
        return wordsOf(raw.toLowerCase());
      }),
    );

    for (const [slug, other] of Object.entries(SAAS_NICHE_BLUEPRINTS)) {
      if (slug === blueprint.slug) continue;
      const foreignModules = other.modules
        .flatMap((m) => wordsOf(m.name))
        .filter((t) => t.length >= 4 && !GENERIC_SAAS_VOCAB.has(t) && !ownModuleTokens.has(t) && moduleTokens.has(t));

      if (foreignModules.length) {
        pushCritical(
          "PROJECT_CONTEXT_FAILED",
          `Contexto inválido: módulos pertencem a ${other.label}, mas o pedido é ${blueprint.label}.`,
        );
        pushCritical(
          "CROSS_NICHE_CONTAMINATION",
          `Módulo de outro nicho (${other.label}): ${Array.from(new Set(foreignModules)).slice(0, 5).join(", ")}.`,
        );
        break;
      }
    }


    for (const [slug, other] of Object.entries(SAAS_NICHE_BLUEPRINTS)) {
      if (slug === blueprint.slug) continue;
      const otherTokens = [
        other.slug, other.label,
        ...other.modules.map((m) => m.name),
        ...other.modules.flatMap((m) => m.fields ?? []),
        ...other.dashboardMetrics,
      ]
        .flatMap(wordsOf)
        .filter((t) =>
          t.length >= 4 &&
          (tokenFreq.get(t) ?? 0) === 1 &&
          !GENERIC_SAAS_VOCAB.has(t),
        );
      const foreign = Array.from(new Set(otherTokens.filter((t) => new RegExp(`\\b${t}\\b`).test(haystack))));
      // Bloqueia apenas quando há volume real (>=3) de tokens exclusivos e
      // NÃO-genéricos do outro nicho — evita falsos positivos em landing.
      if (foreign.length >= 3) {

        pushCritical(
          "CROSS_NICHE_CONTAMINATION",
          `Projeto contém termos do nicho ${other.label} (${foreign.slice(0, 5).join(", ")}) — nicho atual é ${blueprint.label}.`,
        );
        pushCritical(
          "PROJECT_CONTEXT_FAILED",
          `Contexto inválido: prompt pediu ${blueprint.label}, mas conteúdo pertence a ${other.label}.`,
        );
        break;
      }
    }
  }

  // Placeholder text detection
  const placeholderRe = /(lorem ipsum|placeholder|texto aqui|em breve\.\.\.|todo:|sample text)/i;
  if ((input.copy ?? []).some((t) => placeholderRe.test(t))) {
    pushCritical("GENERIC_TEMPLATE_DETECTED", "Textos placeholders detectados (lorem ipsum / texto aqui).");
  }

  let score = computeScore({ issues, critical, design });
  if (saasIncomplete) score = Math.min(score, 50);
  if (criticalCodes.length) score = Math.min(score, 60);
  const band = scoreBand(score);
  const hasContextFail = criticalCodes.includes("PROJECT_CONTEXT_FAILED") || criticalCodes.includes("CROSS_NICHE_CONTAMINATION");
  const hasBlocker = criticalCodes.length > 0;
  const status: AuditReport["status"] =
    hasContextFail ? "PROJECT_CONTEXT_FAILED"
    : hasBlocker ? "BLOCK_DELIVERY"
    : score >= 90 && critical.length === 0 ? "APPROVED"
    : "REJECTED";

  return {
    name: extractName(input.requestedPrompt),
    type: input.detectedType,
    niche,
    score,
    status,
    band,
    strengths,
    issues,
    criticalErrors: critical,
    criticalCodes,
    requiredImprovements: issues
      .filter((i) => i.severity !== "minor")
      .map((i) => `[${i.area}] ${i.message}`),
  };
}


function auditNiche(
  input: AuditInput,
  bp: NicheBlueprint,
  issues: AuditIssue[],
  strengths: string[],
  critical: string[],
): void {
  const metrics = new Set((input.dashboardMetrics ?? []).map((m) => m.toLowerCase()));
  const modules = new Set((input.modules ?? []).map((m) => m.toLowerCase()));

  const missingMetrics = bp.dashboardMetrics.filter(
    (m) => !Array.from(metrics).some((x) => x.includes(m.toLowerCase().split(" ")[0])),
  );
  if (missingMetrics.length) {
    issues.push({
      severity: "minor",
      area: "niche",
      message: `Sugestão: KPIs típicos de ${bp.label} ausentes: ${missingMetrics.join(", ")}.`,
    });
  }

  const missingModules = bp.modules.filter(
    (m) => !Array.from(modules).some((x) => x.includes(m.name.toLowerCase().split("/")[0])),
  );
  // Biblioteca é referência, não contrato: módulos com nomes diferentes são válidos.
  if (missingModules.length) {
    issues.push({
      severity: "minor",
      area: "niche",
      message: `Sugestão: arquitetura de referência de ${bp.label} inclui: ${missingModules.map((m) => m.name).join(", ")}.`,
    });
  }

  if (!missingMetrics.length && !missingModules.length) {
    strengths.push(`Blueprint de ${bp.label} 100% cumprido.`);
  }
  void critical;
}

function computeScore(args: {
  issues: AuditIssue[];
  critical: string[];
  design: number;
}): number {
  let score = 100;
  score -= args.critical.length * 20;
  for (const i of args.issues) {
    if (i.severity === "critical") score -= 15;
    else if (i.severity === "major") score -= 8;
    else score -= 3;
  }
  score -= Math.max(0, 7 - args.design) * 3;
  return Math.max(0, Math.min(100, score));
}

function scoreBand(score: number): AuditReport["band"] {
  if (score >= 90) return "ready";
  if (score >= 70) return "good";
  if (score >= 50) return "prototype";
  return "not_approved";
}

function extractName(prompt: string): string {
  const clean = prompt.trim().replace(/\s+/g, " ");
  return clean.length > 80 ? clean.slice(0, 77) + "..." : clean || "Projeto sem nome";
}

/** Renderiza o relatório em texto para logs e UI. */
export function renderAuditReport(r: AuditReport): string {
  const bandLabel = {
    ready: "✅ Pronto para mercado (90-100)",
    good: "⚠️ Bom, precisa melhorias (70-89)",
    prototype: "⚠️ Protótipo (50-69)",
    not_approved: "❌ Não aprovado (<50)",
  }[r.band];

  return [
    `═══ AUDITORIA NEXORA ═══`,
    `Projeto: ${r.name}`,
    `Tipo: ${r.type}${r.niche ? ` · Nicho: ${r.niche}` : ""}`,
    `Nota geral: ${r.score}/100 — ${bandLabel}`,
    r.strengths.length ? `Pontos fortes:\n - ${r.strengths.join("\n - ")}` : "",
    r.criticalErrors.length ? `Erros críticos:\n - ${r.criticalErrors.join("\n - ")}` : "",
    r.requiredImprovements.length ? `Melhorias obrigatórias:\n - ${r.requiredImprovements.join("\n - ")}` : "",
    `Aprovação: ${r.status === "APPROVED" ? "APROVADO ✅" : r.status === "PROJECT_CONTEXT_FAILED" ? "CONTEXTO INVÁLIDO ❌ (contaminação de nicho)" : "REPROVADO ❌"}`,
  ].filter(Boolean).join("\n");
}

/** Diretriz textual para injetar no prompt do Criador antes da entrega. */
export const AUDITOR_DIRECTIVE = `═══ AUDITOR ENTERPRISE (executar ANTES de entregar) ═══
Toda entrega passa pelo auditor (src/lib/project-auditor.ts → auditProject).
Se o resultado for REPROVADO ou não atingir 90/100, corrigir automaticamente
os itens em requiredImprovements e criticalErrors, e re-auditar. Só entregar
quando status === "APPROVED".

Um projeto NÃO é aprovado só por estar bonito. É aprovado quando:
parece profissional + funciona como produto real + resolve o problema
do nicho + estrutura correta (blueprint 100% cumprido em SaaS).`;

export { SAAS_NICHE_BLUEPRINTS };

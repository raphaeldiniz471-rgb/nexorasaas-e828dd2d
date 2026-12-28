/**
 * NEXORA EMAIL ENGINE — templates.
 *
 * Moldura global escura + conteúdo de cada evento. Sem dependência de
 * runtime: são funções puras de string, seguras para rodar no servidor.
 * Todas as variáveis passam por escape antes de entrar no HTML.
 */

export type EmailEventType =
  | "USER_CREATED"
  | "SUBSCRIPTION_CREATED"
  | "SUBSCRIPTION_RENEWAL_REMINDER"
  | "SUBSCRIPTION_RENEWED"
  | "PAYMENT_FAILED"
  | "SUBSCRIPTION_CANCELED"
  | "FINANCE_NEW_TRANSACTION"
  | "FINANCE_UNUSUAL_SPENDING"
  | "FINANCE_BUDGET_NEAR"
  | "FINANCE_BUDGET_EXCEEDED"
  | "FINANCE_RECURRING_CHARGE"
  | "FINANCE_WEEKLY_SUMMARY"
  | "FINANCE_MONTHLY_SUMMARY"
  | "FINANCE_GOAL_PROGRESS"
  | "FINANCE_CONNECTION_CREATED"
  | "FINANCE_SYNC_FAILED";

export type TemplateVars = Record<string, string | number | null | undefined>;

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Substitui {{var}} com escape. Variáveis ausentes viram string vazia. */
export function interpolate(template: string, vars: TemplateVars): string {
  return template.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (_m, key: string) => {
    const raw = vars[key];
    if (raw === null || raw === undefined) return "";
    return escapeHtml(String(raw));
  });
}

/** Base pública dos assets de marca (HTTPS, sem autenticação). */
export const BRAND_BASE_URL = (process.env["PUBLIC_SITE_URL"] || "https://mynexora.org").replace(/\/+$/, "");
export const BRAND_EMAIL_LOGO_URL = `${BRAND_BASE_URL}/brand/nexora-email-logo.png`;
/** Mesma imagem do perfil do remetente (Gravatar de nexora@mynexora.org). */
export const BRAND_AVATAR_URL = "https://www.gravatar.com/avatar/ad667a233f191f76364b890887d2f3b2?s=128";
export const BRAND_BIMI_SVG_URL = `${BRAND_BASE_URL}/brand/nexora-bimi.svg`;

const LAYOUT = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="dark light">
  <meta name="supported-color-schemes" content="dark light">
  <title>__SUBJECT__</title>
  <style>
    @media only screen and (max-width:600px) {
      .nx-shell { padding:24px 12px !important; }
      .nx-body { padding:16px 22px 30px !important; }
      .nx-head { padding:18px 22px !important; }
      .nx-foot { padding:20px 22px !important; }
      .nx-h1 { font-size:24px !important; line-height:32px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:Arial, Helvetica, sans-serif;color:#ffffff;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#0a0a0a;">
    <tr>
      <td align="center" class="nx-shell" style="padding:40px 20px;">
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:#111111;border:1px solid #242424;border-radius:20px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.45);">
          <tr><td style="height:4px;line-height:4px;font-size:0;background:#ffffff;background-image:linear-gradient(90deg,#ffffff,#8a8a8a,#ffffff);">&nbsp;</td></tr>
          <tr>
            <td class="nx-head" style="padding:22px 30px;background:#0d0d0d;border-bottom:1px solid #242424;">
              <table cellpadding="0" cellspacing="0" border="0"><tr>
                <td style="vertical-align:middle;"><img src="${BRAND_AVATAR_URL}" width="44" height="44" alt="Nexora" style="display:block;width:44px;height:44px;border-radius:12px;border:0;"></td>
                <td style="vertical-align:middle;padding-left:12px;"><p style="margin:0;font-size:16px;line-height:20px;font-weight:800;letter-spacing:2px;color:#ffffff;">NEXORA</p><p style="margin:2px 0 0;font-size:11px;line-height:14px;letter-spacing:1px;color:#8a8a8a;">Poder para criar sem limites</p></td>
              </tr></table>
            </td>
          </tr>
          <tr>
            <td class="nx-body" style="padding:36px 40px 40px;">
__CONTENT__
            </td>
          </tr>
          <tr>
            <td class="nx-foot" style="padding:25px 40px;border-top:1px solid #242424;">

              <p style="margin:0 0 8px;font-size:12px;line-height:18px;color:#777777;text-align:center;">
                <a href="${BRAND_BASE_URL}" style="color:#bbbbbb;text-decoration:none;font-weight:700;">mynexora.org</a> &nbsp;·&nbsp; <span style="color:#bbbbbb;">nexora@mynexora.org</span>
              </p>
              <p style="margin:0 0 8px;font-size:12px;line-height:18px;color:#777777;text-align:center;">
                &copy; __YEAR__ Nexora. Todos os direitos reservados.
              </p>
              <p style="margin:0;font-size:11px;line-height:17px;color:#555555;text-align:center;">
                Este é um e-mail automático. Por favor, não responda diretamente.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

const H1 = (text: string) =>
  `<h1 class="nx-h1" style="margin:0 0 18px;font-size:30px;line-height:38px;font-weight:800;letter-spacing:-0.5px;color:#ffffff;">${text}</h1>`;

const P = (text: string, marginBottom = 18) =>
  `<p style="margin:0 0 ${marginBottom}px;font-size:16px;line-height:26px;color:#b5b5b5;">${text}</p>`;
const SPACER = (h: number) => `<div style="height:${h}px;"></div>`;
const BUTTON = (href: string, label: string) =>
  `<a href="${href}" style="display:inline-block;padding:15px 32px;background:#ffffff;color:#000000;text-decoration:none;font-size:14px;font-weight:800;letter-spacing:.3px;border-radius:12px;box-shadow:0 8px 24px rgba(255,255,255,.12);">${label}</a>`;
const BUTTON_CENTER = (href: string, label: string) =>
  `<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center">${BUTTON(href, label)}</td></tr></table>`;

const CARD = (rows: Array<[string, string]>) => {
  const body = rows
    .map(
      ([label, value], i) =>
        `<p style="margin:0 0 8px;color:#888888;font-size:13px;">${label}</p>` +
        `<p style="margin:0 0 ${i === rows.length - 1 ? 0 : 20}px;color:#ffffff;font-size:17px;font-weight:700;">${value}</p>`,
    )
    .join("");
  return `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#181818;border:1px solid #292929;border-radius:12px;"><tr><td style="padding:24px;">${body}</td></tr></table>`;
};

export type EmailTemplate = {
  key: string;
  subject: (vars: TemplateVars) => string;
  content: string;
};

const welcome: EmailTemplate = {
  key: "welcome",
  subject: () => "Bem-vindo à Nexora",
  content:
    H1("Bem-vindo à Nexora, {{user_name}}.") +
    P(
      "Sua conta foi criada com sucesso. Agora você já pode começar a transformar suas ideias em projetos dentro da Nexora.",
    ) +
    P(
      "Explore a plataforma, crie seu primeiro projeto e descubra tudo o que a Nexora pode fazer por você.",
      28,
    ) +
    BUTTON_CENTER("{{dashboard_url}}", "Acessar minha Nexora") +
    SPACER(32) +
    `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#181818;border:1px solid #292929;border-radius:12px;"><tr><td style="padding:24px;">` +
    `<p style="margin:0 0 8px;font-size:13px;font-weight:700;color:#ffffff;">Quer desbloquear mais?</p>` +
    `<p style="margin:0 0 20px;font-size:14px;line-height:22px;color:#999999;">Conheça o Nexora Pro e tenha acesso a uma experiência ainda mais completa.</p>` +
    `<a href="{{pro_url}}" style="font-size:14px;font-weight:700;color:#ffffff;text-decoration:underline;">Conhecer o Nexora Pro &rarr;</a>` +
    `</td></tr></table>`,
};

const subscriptionCreated: EmailTemplate = {
  key: "subscription-created",
  subject: () => "Seu Nexora Pro está ativo",
  content:
    H1("Seu Nexora Pro está ativo.") +
    P(
      "Olá, {{user_name}}. Sua assinatura foi confirmada com sucesso. Agora você tem acesso ao seu plano {{plan_name}}.",
      24,
    ) +
    CARD([
      ["Plano", "{{plan_name}}"],
      ["Valor", "{{plan_price}}"],
      ["Ciclo", "{{billing_cycle}}"],
    ]) +
    SPACER(28) +
    BUTTON("{{dashboard_url}}", "Acessar minha Nexora"),
};

const renewalReminder: EmailTemplate = {
  key: "renewal-reminder",
  subject: () => "Sua assinatura Nexora será renovada em breve",
  content:
    `<h1 style="margin:0 0 18px;font-size:28px;line-height:36px;color:#ffffff;">Sua assinatura será renovada em breve.</h1>` +
    P(
      "Olá, {{user_name}}. Este é um lembrete de que sua assinatura {{plan_name}} será renovada em {{renewal_date}}.",
      24,
    ) +
    CARD([
      ["Plano", "{{plan_name}}"],
      ["Valor", "{{plan_price}}"],
      ["Próxima cobrança", "{{renewal_date}}"],
    ]) +
    SPACER(28) +
    `<p style="margin:0;font-size:14px;line-height:23px;color:#888888;">Nenhuma ação é necessária se seus dados de pagamento estiverem atualizados.</p>` +
    SPACER(25) +
    BUTTON("{{dashboard_url}}", "Acessar minha conta"),
};

const subscriptionRenewed: EmailTemplate = {
  key: "subscription-renewed",
  subject: () => "Sua assinatura Nexora foi renovada",
  content:
    H1("Sua assinatura foi renovada.") +
    P(
      "Olá, {{user_name}}. A renovação do seu plano {{plan_name}} foi concluída com sucesso.",
      24,
    ) +
    CARD([
      ["Plano", "{{plan_name}}"],
      ["Valor cobrado", "{{amount}}"],
      ["Renovado em", "{{renewal_date}}"],
      ["Próxima renovação", "{{next_renewal_date}}"],
    ]) +
    SPACER(28) +
    BUTTON("{{dashboard_url}}", "Acessar minha Nexora"),
};

const paymentFailed: EmailTemplate = {
  key: "payment-failed",
  subject: () => "Não conseguimos concluir seu pagamento",
  content:
    H1("Não conseguimos concluir seu pagamento.") +
    P(
      "Olá, {{user_name}}. A cobrança do seu plano {{plan_name}} não foi concluída. Para manter seu acesso, atualize os dados de pagamento.",
      24,
    ) +
    CARD([
      ["Plano", "{{plan_name}}"],
      ["Valor", "{{amount}}"],
      ["Motivo", "{{failure_reason}}"],
    ]) +
    SPACER(28) +
    BUTTON("{{payment_url}}", "Atualizar pagamento") +
    SPACER(20) +
    `<p style="margin:0;font-size:14px;line-height:23px;color:#888888;">Você também pode revisar sua assinatura em <a href="{{dashboard_url}}" style="color:#ffffff;">sua conta Nexora</a>.</p>`,
};

const subscriptionCanceled: EmailTemplate = {
  key: "subscription-canceled",
  subject: () => "Sua assinatura Nexora foi cancelada",
  content:
    H1("Sua assinatura foi cancelada.") +
    P(
      "Olá, {{user_name}}. Confirmamos o cancelamento do seu plano {{plan_name}}. Obrigado por ter feito parte da Nexora.",
      24,
    ) +
    CARD([
      ["Plano", "{{plan_name}}"],
      ["Acesso até", "{{access_until}}"],
    ]) +
    SPACER(28) +
    P("Sua conta continua ativa e você pode voltar quando quiser.", 24) +
    BUTTON("{{dashboard_url}}", "Voltar para a Nexora"),
};

// ===================== NEXORA FINANCE AI =====================
// Modelos de aviso financeiro. Nenhum dado é inventado: todos os valores
// vêm das variáveis calculadas pelo motor sobre movimentações reais.

const financeTemplate = (
  key: string,
  subject: string,
  heading: string,
  intro: string,
  rows: Array<[string, string]>,
  cta: [string, string] = ["{{finance_url}}", "Abrir Finance AI"],
): EmailTemplate => ({
  key,
  subject: () => subject,
  content:
    H1(heading) +
    P(intro, 26) +
    CARD(rows) +
    SPACER(28) +
    BUTTON_CENTER(cta[0], cta[1]),
});

const financeNewTransaction = financeTemplate(
  "finance_new_transaction",
  "Nexora Finance AI — Nova movimentação identificada",
  "Nova movimentação identificada",
  "Identificamos uma nova movimentação na sua conta conectada.",
  [["Valor", "{{amount}}"], ["Categoria", "{{category}}"], ["Método", "{{method}}"], ["Data", "{{date}}"]],
  ["{{finance_url}}", "Ver movimentação"],
);

const financeUnusual = financeTemplate(
  "finance_unusual_spending",
  "Nexora Finance AI — Gasto fora do seu padrão",
  "Possível gasto fora do padrão",
  "Esta movimentação está acima do seu padrão recente nesta categoria. Vale uma conferência.",
  [["Valor", "{{amount}}"], ["Categoria", "{{category}}"], ["Média recente", "{{average}}"], ["Data", "{{date}}"]],
);

const financeBudgetNear = financeTemplate(
  "finance_budget_near",
  "Nexora Finance AI — Orçamento próximo do limite",
  "Orçamento próximo do limite",
  "Você já usou boa parte do orçamento definido para esta categoria.",
  [["Categoria", "{{category}}"], ["Utilizado", "{{used}}"], ["Orçamento", "{{budget}}"], ["Percentual", "{{percent}}"]],
);

const financeBudgetExceeded = financeTemplate(
  "finance_budget_exceeded",
  "Nexora Finance AI — Orçamento atingido",
  "Orçamento atingido",
  "O orçamento definido para esta categoria foi atingido no período atual.",
  [["Categoria", "{{category}}"], ["Utilizado", "{{used}}"], ["Orçamento", "{{budget}}"], ["Percentual", "{{percent}}"]],
);

const financeRecurring = financeTemplate(
  "finance_recurring_charge",
  "Nexora Finance AI — Possível cobrança recorrente",
  "Possível cobrança recorrente identificada",
  "Encontramos lançamentos parecidos repetindo ao longo dos meses. Confirme se ainda faz sentido para você.",
  [["Descrição", "{{description}}"], ["Valor médio", "{{amount}}"], ["Ocorrências", "{{occurrences}}"], ["Última vez", "{{date}}"]],
);

const financeWeekly = financeTemplate(
  "finance_weekly_summary",
  "Nexora Finance AI — Seu resumo da semana",
  "Seu resumo da semana",
  "Este é o panorama das suas movimentações nos últimos 7 dias.",
  [["Entradas", "{{income}}"], ["Saídas", "{{expense}}"], ["Economia", "{{balance}}"], ["Movimentações", "{{tx_count}}"]],
);

const financeMonthly = financeTemplate(
  "finance_monthly_summary",
  "Nexora Finance AI — Seu resumo do mês",
  "Seu resumo do mês",
  "Este é o panorama das suas movimentações no mês.",
  [["Entradas", "{{income}}"], ["Saídas", "{{expense}}"], ["Economia", "{{balance}}"], ["Maior categoria", "{{top_category}}"]],
);

const financeGoal = financeTemplate(
  "finance_goal_progress",
  "Nexora Finance AI — Sua meta financeira",
  "Progresso da sua meta",
  "Acompanhe como está o seu plano para economizar.",
  [["Meta", "{{goal_title}}"], ["Acumulado", "{{saved}}"], ["Objetivo", "{{target}}"], ["Progresso", "{{percent}}"]],
);

const financeConnection = financeTemplate(
  "finance_connection_created",
  "Nexora Finance AI — Conta conectada",
  "Conta conectada com sucesso",
  "A conexão foi autorizada e suas movimentações começaram a ser sincronizadas.",
  [["Instituição", "{{institution}}"], ["Data", "{{date}}"]],
);

const financeSyncFailed = financeTemplate(
  "finance_sync_failed",
  "Nexora Finance AI — Falha na sincronização",
  "Não conseguimos sincronizar agora",
  "A última tentativa de sincronização não foi concluída. Você pode tentar novamente ou reconectar a conta.",
  [["Instituição", "{{institution}}"], ["Motivo", "{{reason}}"], ["Data", "{{date}}"]],
  ["{{finance_url}}", "Verificar conexão"],
);

export const TEMPLATES: Record<string, EmailTemplate> = {
  [welcome.key]: welcome,
  [subscriptionCreated.key]: subscriptionCreated,
  [renewalReminder.key]: renewalReminder,
  [subscriptionRenewed.key]: subscriptionRenewed,
  [paymentFailed.key]: paymentFailed,
  [subscriptionCanceled.key]: subscriptionCanceled,
  [financeNewTransaction.key]: financeNewTransaction,
  [financeUnusual.key]: financeUnusual,
  [financeBudgetNear.key]: financeBudgetNear,
  [financeBudgetExceeded.key]: financeBudgetExceeded,
  [financeRecurring.key]: financeRecurring,
  [financeWeekly.key]: financeWeekly,
  [financeMonthly.key]: financeMonthly,
  [financeGoal.key]: financeGoal,
  [financeConnection.key]: financeConnection,
  [financeSyncFailed.key]: financeSyncFailed,
};

/** Template usado por cada evento de domínio. */
export const EVENT_TEMPLATE: Record<EmailEventType, string> = {
  USER_CREATED: welcome.key,
  SUBSCRIPTION_CREATED: subscriptionCreated.key,
  SUBSCRIPTION_RENEWAL_REMINDER: renewalReminder.key,
  SUBSCRIPTION_RENEWED: subscriptionRenewed.key,
  PAYMENT_FAILED: paymentFailed.key,
  SUBSCRIPTION_CANCELED: subscriptionCanceled.key,
  FINANCE_NEW_TRANSACTION: financeNewTransaction.key,
  FINANCE_UNUSUAL_SPENDING: financeUnusual.key,
  FINANCE_BUDGET_NEAR: financeBudgetNear.key,
  FINANCE_BUDGET_EXCEEDED: financeBudgetExceeded.key,
  FINANCE_RECURRING_CHARGE: financeRecurring.key,
  FINANCE_WEEKLY_SUMMARY: financeWeekly.key,
  FINANCE_MONTHLY_SUMMARY: financeMonthly.key,
  FINANCE_GOAL_PROGRESS: financeGoal.key,
  FINANCE_CONNECTION_CREATED: financeConnection.key,
  FINANCE_SYNC_FAILED: financeSyncFailed.key,
};


export function renderEmail(
  templateKey: string,
  vars: TemplateVars,
): { subject: string; html: string } {
  const template = TEMPLATES[templateKey];
  if (!template) throw new Error(`EMAIL_TEMPLATE_NOT_FOUND: ${templateKey}`);
  const year = String(vars["current_year"] ?? new Date().getFullYear());
  const subject = template.subject(vars);
  const content = interpolate(template.content, vars);
  const html = LAYOUT.replace("__CONTENT__", content)
    .replace("__SUBJECT__", escapeHtml(subject))
    .replace("__YEAR__", escapeHtml(year));
  return { subject, html };
}

/**
 * Moldura oficial aplicada a conteúdo escrito manualmente pelo proprietário.
 * O conteúdo NÃO é reescrito: apenas recebe a estrutura de transporte do e-mail.
 */
export function renderOwnerEmail(subject: string, contentHtml: string): string {
  return LAYOUT.replace("__CONTENT__", contentHtml)
    .replace("__SUBJECT__", escapeHtml(subject))
    .replace("__YEAR__", escapeHtml(String(new Date().getFullYear())));
}

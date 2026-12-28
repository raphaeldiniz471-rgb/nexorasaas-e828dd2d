/**
 * NEXORA — APPLICATION COMPONENT BLUEPRINT.
 *
 * Aprendizado oficial de COMO devem ser os componentes de um aplicativo real
 * (referência: app mobile de barbearia — header de marca, saudação, CTA primário,
 * card de próximo evento, atalhos de ações, carrossel de pessoas, chips de horários,
 * bloco de fidelidade e bottom nav com 3–5 destinos).
 *
 * Não é template rígido: é um contrato de composição aplicado sobre as telas
 * derivadas do ApplicationSpec. Nenhum dado fictício é injetado.
 */
import type { ApplicationScreen } from "./application-ui-engine.server";

export const APPLICATION_COMPONENT_BLUEPRINT = {
  shell: {
    kind: "app-shell",
    mobile: "bottom-nav",
    desktop: "sidebar",
    maxNavItems: 5,
    minNavItems: 3,
    header: ["brand-mark", "context-title", "profile-avatar"],
  },
  home: [
    "greeting-header",      // "Bom dia, {nome}" — contexto pessoal real
    "primary-cta",          // ação principal do app, sempre acima da dobra
    "highlight-card",       // próximo evento/registro relevante (ou empty state)
    "quick-actions-grid",   // 4 atalhos das operações mais usadas
    "entity-carousel",      // lista horizontal de pessoas/itens principais
    "quick-slots",          // chips rápidos (horários, filtros, atalhos)
    "secondary-section",    // fidelidade, histórico ou resumo
  ],
  list: ["search-field", "filter-chips", "item-card-list", "empty-state", "fab-create"],
  form: ["form-header", "grouped-fields", "inline-validation", "sticky-submit"],
  detail: ["detail-header", "key-facts", "timeline", "primary-actions"],
  profile: ["avatar-header", "account-fields", "preferences", "logout-action"],
  calendar: ["month-strip", "day-view", "slot-picker", "conflict-check"],
  report: ["kpi-cards", "chart", "period-filter"],
  rules: [
    "Toda tela precisa de loading, empty, error e ready reais.",
    "Toque mínimo 44x44px e layout mobile-first.",
    "Feedback imediato (toast/inline) após cada mutação.",
    "Sem tela decorativa, sem onboarding não solicitado, sem hero de marketing.",
  ],
} as const;

type Kind = ApplicationScreen["kind"];

const BY_KIND: Record<Kind, readonly string[]> = {
  dashboard: APPLICATION_COMPONENT_BLUEPRINT.home,
  list: APPLICATION_COMPONENT_BLUEPRINT.list,
  form: APPLICATION_COMPONENT_BLUEPRINT.form,
  detail: APPLICATION_COMPONENT_BLUEPRINT.detail,
  profile: APPLICATION_COMPONENT_BLUEPRINT.profile,
  calendar: APPLICATION_COMPONENT_BLUEPRINT.calendar,
  report: APPLICATION_COMPONENT_BLUEPRINT.report,
  landing: [],
};

const AUTH_ROUTES = /^\/(login|signup|recover-password)$/;

/** Aplica o blueprint de componentes sobre as telas geradas (idempotente). */
export function applyComponentBlueprint(screens: ApplicationScreen[]): ApplicationScreen[] {
  return screens.map((screen) => {
    if (screen.kind === "landing" || AUTH_ROUTES.test(screen.route)) return screen;
    const extra = BY_KIND[screen.kind] ?? [];
    const merged = [...new Set([...screen.components, ...extra])];
    return {
      ...screen,
      components: merged,
      meta: {
        ...(screen.meta ?? {}),
        shell: APPLICATION_COMPONENT_BLUEPRINT.shell,
        componentBlueprint: screen.kind,
      },
    };
  });
}

/** Navegação mobile: 3–5 destinos, sempre com Início e Perfil quando existirem. */
export function buildMobileNav(
  navigation: Array<{ label: string; route: string; role?: string }>,
): Array<{ label: string; route: string; role?: string }> {
  const { minNavItems, maxNavItems } = APPLICATION_COMPONENT_BLUEPRINT.shell;
  const profile = navigation.find((n) => /perfil|profile/i.test(n.route));
  const rest = navigation.filter((n) => n !== profile);
  // Prioridade de uso real: início, agenda e catálogo antes de cadastros de apoio.
  const rank = (route: string) =>
    /^\/(dashboard)?$/.test(route) ? 0
    : /agenda|appointment|calendar/i.test(route) ? 1
    : /service|servico|produto|product|pacote|plano/i.test(route) ? 2
    : 3;
  const ordered = [...rest].sort((a, b) => rank(a.route) - rank(b.route));
  const primary = ordered.slice(0, maxNavItems - (profile ? 1 : 0));
  const nav = profile ? [...primary, profile] : primary;

  return nav.length >= minNavItems ? nav : navigation.slice(0, maxNavItems);
}

/**
 * NEXORA — APPLICATION UI ENGINE (Fase 9).
 * Deriva telas/navegação do Application Specification. Sem templates SaaS,
 * sem landing de marketing, sem pricing/planos/tenant selector.
 */
import type { ApplicationSpecification } from "./application-spec.server";

export type ApplicationScreen = {
  route: string;
  kind: "dashboard" | "list" | "form" | "detail" | "profile" | "report";
  entity?: string;
  states: ("loading" | "empty" | "error" | "ready")[];
  components: string[];
};

export type ApplicationUiManifest = {
  screens: ApplicationScreen[];
  navigation: { label: string; route: string }[];
  responsive: "mobile-first";
  forbidden: string[];
};

const FORBIDDEN = ["pricing", "plans", "marketing-landing", "tenant-selector", "crm-dashboard"];

export function buildApplicationUi(spec: ApplicationSpecification): ApplicationUiManifest {
  const states: ApplicationScreen["states"] = ["loading", "empty", "error", "ready"];
  const screens: ApplicationScreen[] = [
    { route: "/", kind: "dashboard", states, components: ["stat-cards", "recent-list"] },
  ];

  for (const e of spec.entities) {
    screens.push({ route: `/${e.name}`, kind: "list", entity: e.name, states, components: ["table", "filters", "empty-state"] });
    screens.push({ route: `/${e.name}/new`, kind: "form", entity: e.name, states, components: ["form", "validation"] });
    screens.push({ route: `/${e.name}/$id`, kind: "detail", entity: e.name, states, components: ["detail", "edit-form", "delete-dialog"] });
  }
  screens.push({ route: "/perfil", kind: "profile", states, components: ["profile-form"] });
  if (spec.analytics) screens.push({ route: "/relatorios", kind: "report", states, components: ["charts"] });

  return {
    screens,
    navigation: [
      { label: "Início", route: "/" },
      ...spec.entities.map((e) => ({ label: e.name, route: `/${e.name}` })),
      { label: "Perfil", route: "/perfil" },
    ],
    responsive: "mobile-first",
    forbidden: FORBIDDEN,
  };
}

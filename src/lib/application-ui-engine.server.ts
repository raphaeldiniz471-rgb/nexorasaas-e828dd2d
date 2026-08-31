/**
 * NEXORA — APPLICATION UI ENGINE (Fase 9).
 * Deriva telas/navegação do Application Specification. Sem templates SaaS,
 * sem landing de marketing, sem pricing/planos/tenant selector.
 */
import type { ApplicationSpecification } from "./application-spec.server";

export type ApplicationScreen = {
  route: string;
  kind: "dashboard" | "list" | "form" | "detail" | "profile" | "report" | "calendar";
  entity?: string;
  states: ("loading" | "empty" | "error" | "ready")[];
  components: string[];
  title?: string;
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
    { route: "/", kind: "dashboard", states, components: ["stat-cards", "recent-list"], title: "Dashboard" },
    { route: "/login", kind: "form", states, components: ["auth-form"], title: "Entrar" },
    { route: "/signup", kind: "form", states, components: ["auth-form"], title: "Criar Conta" },
    { route: "/recover-password", kind: "form", states, components: ["auth-form"], title: "Recuperar Senha" },
  ];

  for (const e of spec.entities) {
    const isConfig = e.name === "settings" || e.name === "configuracoes" || e.name === "config";
    if (isConfig) {
      screens.push({ 
        route: `/${e.name}`, 
        kind: "form", 
        entity: e.name, 
        states, 
        components: ["settings-form", "validation"], 
        title: "Configurações" 
      });
    } else {
      screens.push({ 
        route: `/${e.name}`, 
        kind: "list", 
        entity: e.name, 
        states, 
        components: ["table", "filters", "empty-state"], 
        title: e.name.charAt(0).toUpperCase() + e.name.slice(1) 
      });
      screens.push({ 
        route: `/${e.name}/new`, 
        kind: "form", 
        entity: e.name, 
        states, 
        components: ["form", "validation"], 
        title: `Novo ${e.name}` 
      });
      screens.push({ 
        route: `/${e.name}/$id`, 
        kind: "detail", 
        entity: e.name, 
        states, 
        components: ["detail", "edit-form", "delete-dialog"], 
        title: `Detalhes ${e.name}` 
      });
    }
  }
  const hasBooking = spec.entities.some((e) => e.name === "appointments");
  if (hasBooking) {
    screens.push({ route: "/agenda", kind: "calendar", entity: "appointments", states, components: ["calendar", "day-view", "slot-picker", "conflict-check"], title: "Agenda" });
    screens.push({ route: "/agenda/novo", kind: "form", entity: "appointments", states, components: ["slot-picker", "form", "validation", "conflict-check"], title: "Novo Agendamento" });
    screens.push({ route: "/disponibilidade", kind: "form", entity: "business_hours", states, components: ["settings-form", "validation"], title: "Horários e Disponibilidade" });
  }
  screens.push({ route: "/perfil", kind: "profile", states, components: ["profile-form"], title: "Perfil" });
  if (spec.analytics) screens.push({ route: "/relatorios", kind: "report", states, components: ["charts"], title: "Relatórios" });


  return {
    screens,
    navigation: [
      { label: "Início", route: "/" },
      ...(hasBooking ? [{ label: "Agenda", route: "/agenda" }] : []),
      ...spec.entities.map((e) => ({ label: e.name, route: `/${e.name}` })),
      { label: "Perfil", route: "/perfil" },
    ],
    responsive: "mobile-first",
    forbidden: FORBIDDEN,
  };
}

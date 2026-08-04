/**
 * DATA-FIRST ENFORCER — valida saída do orquestrador antes de persistir.
 * Rejeita qualquer resultado page-first (landing, marketing, UI isolada).
 */
import type { SystemSpec } from "./system-spec.server";

export type ValidationResult =
  | { ok: true; classification: "SYSTEM_FIRST" }
  | { ok: false; classification: "PAGE_FIRST"; reasons: string[] };

const REQUIRED_ENTITY_HINTS = [
  "product", "products", "order", "orders", "user", "users",
  "cart", "cart_items", "subscription", "subscriptions",
  "contact", "contacts", "deal", "deals",
  "appointment", "appointments", "service", "services",
  "listing", "listings", "post", "posts", "record", "records",
];

const PAGE_FIRST_NAMES = new Set([
  "home", "about", "contact", "sobre", "contato",
  "landing", "hero", "section", "page", "pages",
  "header", "footer", "navbar", "cta",
]);

export function validateSystemSpec(spec: SystemSpec): ValidationResult {
  const reasons: string[] = [];

  // 1. entidades
  if (!spec.entities?.length) {
    reasons.push("NO_ENTITIES");
  } else {
    const names = spec.entities.map((e) => e.name.toLowerCase());
    const allPageLike = names.every((n) => PAGE_FIRST_NAMES.has(n));
    if (allPageLike) reasons.push("ENTITIES_ARE_PAGES");
    const hasDomain = names.some((n) =>
      REQUIRED_ENTITY_HINTS.some((h) => n.includes(h)),
    );
    if (!hasDomain && spec.systemType !== "institutional" && spec.systemType !== "landing") {
      reasons.push("NO_DOMAIN_ENTITY");
    }
    // schema mínimo
    const noFields = spec.entities.some((e) => !e.fields?.length);
    if (noFields) reasons.push("ENTITY_WITHOUT_FIELDS");
  }

  // 2. máquina de estado
  const hasStates = spec.states?.some((s) => s.machine?.length >= 2);
  if (!hasStates && !["institutional", "landing", "directory"].includes(spec.systemType)) {
    reasons.push("NO_STATE_MACHINE");
  }

  // 3. fluxos (transições)
  const hasFlows = spec.flows?.length > 0;
  if (!hasFlows && !["institutional", "landing", "directory"].includes(spec.systemType)) {
    reasons.push("NO_FLOWS");
  }

  // 4. proibições page-first
  const manifestText = JSON.stringify(spec).toLowerCase();
  if (/"(hero|cta|headline|subheadline|tagline|palette|font|copy)"\s*:/.test(manifestText)) {
    reasons.push("CONTAINS_UI_FIELDS");
  }

  if (reasons.length > 0) {
    return { ok: false, classification: "PAGE_FIRST", reasons };
  }
  return { ok: true, classification: "SYSTEM_FIRST" };
}

export const REGENERATION_DIRECTIVE = `RESULTADO ANTERIOR REJEITADO PELO VALIDADOR DATA-FIRST.
Gere novamente como SISTEMA BASEADO EM DADOS, não como páginas.
OBRIGATÓRIO:
- Modele entidades reais do domínio (products, orders, users, cart_items, etc.)
- Defina máquina de estado com pelo menos 2 estados por entidade transacional
- Defina flows (from/to/trigger) cobrindo o ciclo de vida
- PROIBIDO: hero, cta, headline, copy, palette, fonts, páginas Home/Sobre/Contato como entidades
- A saída é o MANIFESTO DO SISTEMA, não do site.`;

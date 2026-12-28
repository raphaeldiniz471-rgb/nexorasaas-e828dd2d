/**
 * NEXORA — PROJECT TYPE ROUTER (Fase 9).
 * Autoridade única de roteamento: APPLICATION | SAAS | WEBSITE.
 *
 * Prioridade:
 *   1. Persistent Intent Lock (spec.projectIntent)
 *   2. Explicit Application Intent ("aplicativo", "app", "aplicação")
 *   3. Explicit SaaS Intent
 *   4. Website Intent
 *   5. fallback seguro (saas)
 */
import {
  classifyProjectIntent,
  detectExplicitApplicationIntent,
  type ProjectIntent,
} from "./project-intent-classifier";

export type ProjectTypeRoute = "application" | "saas" | "website";

export function resolveProjectType(prompt: string, existingSpec?: unknown): {
  route: ProjectTypeRoute;
  intent: ProjectIntent;
  source: "intent_lock" | "explicit_application" | "explicit_saas" | "website" | "fallback";
} {
  const spec = (existingSpec ?? {}) as Record<string, unknown>;
  const locked = (spec["projectIntent"] as ProjectIntent | undefined)
    || ((spec["intention"] as { intent?: ProjectIntent } | undefined)?.intent);
  if (locked) {
    // FASE 6 — INTENT LOCK HARDENING
    const intent = String(locked).toLowerCase() === "application" ? "application" : locked;
    
    // Log de autoridade do lock
    console.log(`[IntentLock] AUTHORITY_LOCK_ACTIVE: intent=${intent} route=${toRoute(intent)}`);
    
    return { route: toRoute(intent), intent, source: "intent_lock" };
  }

  if (detectExplicitApplicationIntent(prompt)) {
    return { route: "application", intent: "application", source: "explicit_application" };
  }

  const classified = classifyProjectIntent(prompt) ?? "saas";
  if (classified === "application") return { route: "application", intent: classified, source: "explicit_application" };
  if (classified === "website") return { route: "website", intent: classified, source: "website" };
  if (classified === "saas") return { route: "saas", intent: classified, source: "explicit_saas" };
  return { route: toRoute(classified), intent: classified, source: "fallback" };
}

function toRoute(intent: ProjectIntent): ProjectTypeRoute {
  if (intent === "application") return "application";
  if (intent === "website") return "website";
  return "saas"; // marketplace/internal/ecommerce seguem o pipeline SaaS
}

/** APPLICATION nunca executa entrevista. */
export function requiresInterview(prompt: string, existingSpec?: unknown): boolean {
  return resolveProjectType(prompt, existingSpec).route === "saas";
}

export const ProjectTypeRouter = { resolveProjectType, requiresInterview };

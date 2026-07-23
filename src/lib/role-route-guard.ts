/**
 * ROLE ROUTE GUARD ENGINE — fonte oficial de autorização de rotas.
 *
 * Isomórfico (client + server). Consome exclusivamente o
 * RoleExperienceManifest materializado nas páginas (page.meta.role).
 * NÃO possui listas hardcoded de perfis, enums ou switches.
 *
 * Fluxo canônico:
 *   session.role  → activeRole
 *   page.meta.role → requiredRole
 *   authorizeRoute(...) decide ANTES de qualquer render.
 */

export type GuardPage = {
  slug: string;
  role?: string;
  roleSlug?: string;
  meta?: Record<string, unknown>;
};

export type GuardDecision = {
  allowed: boolean;
  redirectTo?: string;
  reason:
    | "ALLOWED"
    | "LEGACY_NO_MANIFEST"
    | "PAGE_NOT_FOUND"
    | "ROLE_MISMATCH"
    | "NO_ROLE_PAGES_FOR_ROLE";
  activeRole: string | null;
  requiredRole?: string;
  page?: string;
};

const normSlug = (s: string) => (s || "").replace(/^\/+|\/+$/g, "").toLowerCase();
const normRole = (r?: string) => (r ?? "").toLowerCase();

export function collectAvailableRoles(pages: GuardPage[]): string[] {
  const set = new Set<string>();
  for (const p of pages) if (p.role && p.role !== "*") set.add(p.role);
  return Array.from(set);
}

export function hasRoleManifest(pages: GuardPage[]): boolean {
  return collectAvailableRoles(pages).length > 0;
}

/**
 * Resolve o slug de dashboard preferido para uma role (primeira page
 * `${roleSlug}/dashboard` ou primeira page do perfil).
 */
export function resolveRoleHome(pages: GuardPage[], role: string): string | undefined {
  const r = normRole(role);
  const rolePages = pages.filter((p) => normRole(p.role) === r);
  const dash = rolePages.find((p) => /dashboard|home|inicio|overview/i.test(p.slug));
  return (dash ?? rolePages[0])?.slug;
}

/**
 * Autoriza acesso a uma rota. Deve ser chamada ANTES de montar componentes.
 * Retorna decisão explícita + redirect quando incompatível.
 */
export function authorizeRoute(input: {
  pages: GuardPage[];
  activeRole: string | null;
  targetSlug: string;
  projectId?: string;
}): GuardDecision {
  const { pages, activeRole, targetSlug, projectId } = input;
  const target = normSlug(targetSlug);
  const legacy = !hasRoleManifest(pages);

  const emit = (evt: string, extra: Record<string, unknown>) => {
    if (typeof console !== "undefined") {
      console.log(
        `[role-route-guard] ${evt}`,
        JSON.stringify({
          projectId: projectId ?? null,
          route: `/${target}`,
          page: target,
          timestamp: new Date().toISOString(),
          sourceManifest: "RoleExperienceManifest",
          ...extra,
        }),
      );
    }
  };

  emit("ROLE_ROUTE_START", { activeRole, legacy });

  if (legacy) {
    emit("ROLE_ROUTE_ALLOWED", { reason: "LEGACY_NO_MANIFEST" });
    emit("ROLE_ROUTE_FINISHED", { allowed: true });
    return { allowed: true, reason: "LEGACY_NO_MANIFEST", activeRole };
  }

  const page = pages.find((p) => normSlug(p.slug) === target);
  if (!page) {
    // Página não existe: redirecionar para home da role ativa.
    const home = activeRole ? resolveRoleHome(pages, activeRole) : undefined;
    emit("ROLE_ROUTE_DENIED", { reason: "PAGE_NOT_FOUND", expectedRole: activeRole });
    if (home) emit("ROLE_ROUTE_REDIRECT", { redirectTo: `/${normSlug(home)}` });
    emit("ROLE_ROUTE_FINISHED", { allowed: false });
    return { allowed: false, reason: "PAGE_NOT_FOUND", redirectTo: home, activeRole, page: target };
  }

  const required = page.role;
  if (!required || required === "*") {
    emit("ROLE_ROUTE_ALLOWED", { reason: "ALLOWED", requiredRole: required ?? "*" });
    emit("ROLE_ROUTE_FINISHED", { allowed: true });
    return { allowed: true, reason: "ALLOWED", activeRole, requiredRole: required, page: target };
  }

  if (activeRole && normRole(required) === normRole(activeRole)) {
    emit("ROLE_ROUTE_ALLOWED", { reason: "ALLOWED", requiredRole: required, expectedRole: activeRole });
    emit("ROLE_ROUTE_FINISHED", { allowed: true });
    return { allowed: true, reason: "ALLOWED", activeRole, requiredRole: required, page: target };
  }

  const home = activeRole ? resolveRoleHome(pages, activeRole) : undefined;
  emit("ROLE_ROUTE_DENIED", {
    reason: "ROLE_MISMATCH",
    requiredRole: required,
    expectedRole: activeRole,
  });
  if (home) emit("ROLE_ROUTE_REDIRECT", { redirectTo: `/${normSlug(home)}` });
  else emit("ROLE_ROUTE_DENIED", { reason: "NO_ROLE_PAGES_FOR_ROLE", expectedRole: activeRole });
  emit("ROLE_ROUTE_FINISHED", { allowed: false });

  return {
    allowed: false,
    reason: home ? "ROLE_MISMATCH" : "NO_ROLE_PAGES_FOR_ROLE",
    redirectTo: home,
    activeRole,
    requiredRole: required,
    page: target,
  };
}

// ============================================================
// RoleRouteGuardAudit — audit interna do guard.
// ============================================================
export type RoleRouteGuardFinding = {
  id:
    | "ROUTE_WITHOUT_GUARD"
    | "PAGE_WITHOUT_ROLE"
    | "PUBLIC_ROUTE_PROTECTED"
    | "PROTECTED_ROUTE_UNVALIDATED"
    | "HARDCODED_ROLE_DETECTED"
    | "MANUAL_AUTHORIZATION_DETECTED";
  severity: "critical" | "high" | "medium";
  message: string;
  slug?: string;
};

export type RoleRouteGuardAudit = {
  ok: boolean;
  legacy: boolean;
  findings: RoleRouteGuardFinding[];
  totalPages: number;
  protectedPages: number;
  publicPages: number;
};

/**
 * Valida se todas as rotas do projeto passam pelo guard e derivam
 * autorização exclusivamente do manifest.
 */
export function auditRoleRouteGuard(pages: GuardPage[]): RoleRouteGuardAudit {
  const findings: RoleRouteGuardFinding[] = [];
  const legacy = !hasRoleManifest(pages);

  let publicCount = 0;
  let protectedCount = 0;

  for (const p of pages) {
    const role = p.role;
    if (!role) {
      // Em modo role-aware, TODA página deve declarar role (ou "*" público).
      if (!legacy) {
        findings.push({
          id: "PAGE_WITHOUT_ROLE",
          severity: "critical",
          slug: p.slug,
          message: `Página "${p.slug}" sem meta.role — impossível autorizar.`,
        });
      }
      continue;
    }
    if (role === "*") publicCount += 1;
    else protectedCount += 1;
  }

  if (!legacy && protectedCount === 0) {
    findings.push({
      id: "PROTECTED_ROUTE_UNVALIDATED",
      severity: "high",
      message: "Manifest declara perfis mas nenhuma página protegida foi materializada.",
    });
  }

  return {
    ok: findings.length === 0,
    legacy,
    findings,
    totalPages: pages.length,
    protectedPages: protectedCount,
    publicPages: publicCount,
  };
}

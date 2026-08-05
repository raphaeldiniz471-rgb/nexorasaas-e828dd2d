const norm = (s) => (s || "").toLowerCase().replace(/^\/+|\/+$/g, "");
export function auditRoleExperienceRender(spec) {
    const findings = [];
    const manifests = spec.roleExperiences ?? [];
    const blueprint = spec.blueprint;
    const pages = blueprint?.pages ?? [];
    const roles = manifests.map((m) => m.role);
    if (!manifests.length) {
        findings.push({
            id: "ROLE_EXPERIENCE_RENDER_FALLBACK",
            severity: "high",
            message: "Projeto sem RoleExperienceManifest. Fallback FrontendManifest permitido apenas para projetos legados.",
        });
        return { ok: false, legacy: true, findings, roles };
    }
    for (const m of manifests) {
        const roleSlug = m.slug || "role";
        const rolePages = pages.filter((p) => norm(p.slug).startsWith(`${roleSlug}/`));
        if (!rolePages.length) {
            findings.push({
                id: "ROLE_EXPERIENCE_NOT_MATERIALIZED",
                severity: "critical",
                role: m.role,
                message: `Perfil "${m.role}" não possui páginas namespaced (/${roleSlug}/*) no blueprint materializado.`,
            });
            continue;
        }
        const dash = rolePages.find((p) => (p.type || "").toLowerCase() === "dashboard");
        if (!dash) {
            findings.push({
                id: "ROLE_EXPERIENCE_NOT_RENDERED",
                severity: "critical",
                role: m.role,
                message: `Perfil "${m.role}" sem dashboard próprio materializado.`,
            });
        }
        for (const p of rolePages) {
            const metaRole = p.meta?.role;
            if (!metaRole || metaRole.toLowerCase() !== m.role.toLowerCase()) {
                findings.push({
                    id: "ROLE_EXPERIENCE_WRONG_ROLE",
                    severity: "high",
                    role: m.role,
                    message: `Página "${p.slug}" pertence ao namespace /${roleSlug} mas meta.role=${metaRole ?? "∅"}.`,
                });
                break;
            }
        }
    }
    const ok = findings.length === 0;
    return { ok, legacy: false, findings, roles };
}

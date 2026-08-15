export class TenantProvisioningError extends Error {
    code;
    constructor(code, message) {
        super(`TenantProvisioningError[${code}]: ${message}`);
        this.code = code;
    }
}
function slugify(input, fallback) {
    const s = (input || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40);
    return s || fallback;
}
/** Busca a organização principal do projeto (ou null). */
export async function findPrimaryOrganization(supabase, projectId) {
    const { data } = await supabase
        .from("organizations")
        .select("id, owner_id")
        .eq("project_id", projectId)
        .eq("is_primary", true)
        .maybeSingle();
    return data ?? null;
}
/**
 * Provisiona (ou recupera) o tenant principal do SaaS.
 * Seguro para execução repetida — nunca cria duas organizações principais.
 */
export async function provisionSaaSTenant(args) {
    const { supabase, projectId, ownerId } = args;
    if (!projectId)
        throw new TenantProvisioningError("PROJECT_ID_MISSING", "projectId ausente");
    if (!ownerId)
        throw new TenantProvisioningError("OWNER_ID_MISSING", "ownerId ausente");
    // 1) tenant já existe?
    let org = await findPrimaryOrganization(supabase, projectId);
    let created = false;
    // 2) cria organização principal
    if (!org) {
        const name = (args.projectName || "").trim() || "Organização principal";
        const slug = `${slugify(name, "org")}-${projectId.slice(0, 8)}`;
        const { data: inserted, error } = await supabase
            .from("organizations")
            .insert({
            project_id: projectId,
            owner_id: ownerId,
            name,
            slug,
            is_primary: true,
        })
            .select("id, owner_id")
            .maybeSingle();
        if (error) {
            // corrida: outro processo criou a org primária no meio do caminho
            org = await findPrimaryOrganization(supabase, projectId);
            if (!org)
                throw new TenantProvisioningError("ORGANIZATION_CREATE_FAILED", error.message);
        }
        else {
            org = inserted;
            created = true;
        }
    }
    const organizationId = org.id;
    // 3) membership do owner (identidade própria do tenant)
    let membershipId = null;
    const { data: existingMember } = await supabase
        .from("organization_members")
        .select("id")
        .eq("organization_id", organizationId)
        .eq("user_id", ownerId)
        .maybeSingle();
    if (existingMember) {
        membershipId = existingMember.id;
    }
    else {
        const { data: mem, error: memErr } = await supabase
            .from("organization_members")
            .insert({
            organization_id: organizationId,
            user_id: ownerId,
            role: "owner",
            permissions: ["*"],
        })
            .select("id")
            .maybeSingle();
        if (memErr) {
            const { data: retry } = await supabase
                .from("organization_members")
                .select("id")
                .eq("organization_id", organizationId)
                .eq("user_id", ownerId)
                .maybeSingle();
            if (!retry)
                throw new TenantProvisioningError("MEMBERSHIP_CREATE_FAILED", memErr.message);
            membershipId = retry.id;
        }
        else {
            membershipId = mem.id;
        }
    }
    // 3.1) C1.3 — identidade SaaS do proprietário inicial (nunca o usuário Nexora)
    const { createSaasUser } = await import("./saas-auth.server");
    const ownerSaasUser = await createSaasUser({
        supabase,
        organizationId,
        email: (args.ownerEmail || `owner+${ownerId.slice(0, 8)}@${organizationId.slice(0, 8)}.saas.local`).toLowerCase(),
        name: args.ownerName ?? "Proprietário",
        authReference: ownerId,
        metadata: { provisioned: true, isOwner: true },
    });
    // membership do owner passa a apontar para a identidade SaaS
    await supabase
        .from("organization_members")
        .update({ saas_user_id: ownerSaasUser.id, role: "owner" })
        .eq("id", membershipId);
    // 4) vincula o projeto à organização (relacionamento oficial)
    await supabase
        .from("ai_builder_projects")
        .update({ organization_id: organizationId })
        .eq("id", projectId);
    return {
        organizationId,
        ownerSaasUserId: ownerSaasUser.id,
        tenantId: organizationId,
        ownerMembershipId: membershipId,
        ownerId,
        projectId,
        created,
    };
}

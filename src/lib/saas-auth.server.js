export const SAAS_USER_ROLES = ["owner", "admin", "manager", "employee", "viewer"];
export class SaasAuthError extends Error {
    code;
    constructor(code, message) {
        super(`SaasAuthError[${code}]: ${message}`);
        this.code = code;
    }
}
function token(prefix) {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, "")}`;
}
/** Cria (ou recupera) um usuário final do SaaS dentro de uma organização. */
export async function createSaasUser(args) {
    const { supabase, organizationId } = args;
    const email = (args.email || "").trim().toLowerCase();
    if (!organizationId)
        throw new SaasAuthError("ORG_REQUIRED", "organizationId ausente");
    if (!email)
        throw new SaasAuthError("EMAIL_REQUIRED", "email ausente");
    const existing = await findSaasUserByEmail({ supabase, organizationId, email });
    if (existing)
        return existing;
    const { data, error } = await supabase
        .from("saas_users")
        .insert({
        organization_id: organizationId,
        tenant_id: organizationId,
        email,
        name: args.name ?? null,
        auth_reference: args.authReference ?? null,
        status: "active",
        metadata: args.metadata ?? {},
    })
        .select("id, organization_id, email, name, status, auth_reference, metadata")
        .maybeSingle();
    if (error || !data) {
        const retry = await findSaasUserByEmail({ supabase, organizationId, email });
        if (retry)
            return retry;
        throw new SaasAuthError("SAAS_USER_CREATE_FAILED", error?.message ?? "insert vazio");
    }
    return data;
}
export async function findSaasUserByEmail(args) {
    const { data } = await args.supabase
        .from("saas_users")
        .select("id, organization_id, email, name, status, auth_reference, metadata")
        .eq("organization_id", args.organizationId)
        .eq("email", args.email.trim().toLowerCase())
        .maybeSingle();
    return data ?? null;
}
/** Usuário SaaS atual da organização, resolvido pela referência de auth Nexora. */
export async function getCurrentSaasUser(args) {
    const { data } = await args.supabase
        .from("saas_users")
        .select("id, organization_id, email, name, status, auth_reference, metadata")
        .eq("organization_id", args.organizationId)
        .eq("auth_reference", args.authReference)
        .eq("status", "active")
        .maybeSingle();
    return data ?? null;
}
/** Abre uma sessão do usuário final (isolada da sessão Nexora). */
export async function loginSaasUser(args) {
    const user = await findSaasUserByEmail(args);
    if (!user)
        throw new SaasAuthError("SAAS_USER_NOT_FOUND", "usuário não pertence a esta organização");
    if (user.status !== "active")
        throw new SaasAuthError("SAAS_USER_DISABLED", "usuário desativado");
    const expires = new Date(Date.now() + (args.ttlSeconds ?? 60 * 60 * 8) * 1000).toISOString();
    const { data, error } = await args.supabase
        .from("saas_user_sessions")
        .insert({
        user_id: user.id,
        organization_id: user.organization_id,
        token_reference: token("sst"),
        expires_at: expires,
    })
        .select("id, user_id, organization_id, token_reference, expires_at")
        .maybeSingle();
    if (error || !data)
        throw new SaasAuthError("SESSION_CREATE_FAILED", error?.message ?? "insert vazio");
    return { user, session: data };
}
export async function logoutSaasUser(args) {
    await args.supabase
        .from("saas_user_sessions")
        .update({ revoked_at: new Date().toISOString() })
        .eq("token_reference", args.tokenReference);
}
export async function disableSaasUser(args) {
    await args.supabase
        .from("saas_users")
        .update({ status: "disabled" })
        .eq("id", args.saasUserId)
        .eq("organization_id", args.organizationId);
    await args.supabase
        .from("saas_user_sessions")
        .update({ revoked_at: new Date().toISOString() })
        .eq("user_id", args.saasUserId)
        .eq("organization_id", args.organizationId);
}
/** Convite de usuário para a organização (papel + permissões reais). */
export async function inviteSaasUser(args) {
    const expiresAt = new Date(Date.now() + (args.ttlHours ?? 72) * 3600 * 1000).toISOString();
    const inviteToken = token("inv");
    const { data, error } = await args.supabase
        .from("saas_user_invites")
        .insert({
        organization_id: args.organizationId,
        email: args.email.trim().toLowerCase(),
        role: args.role,
        permissions: args.permissions ?? {},
        token: inviteToken,
        status: "pending",
        expires_at: expiresAt,
    })
        .select("id")
        .maybeSingle();
    if (error || !data)
        throw new SaasAuthError("INVITE_CREATE_FAILED", error?.message ?? "insert vazio");
    return { id: data.id, token: inviteToken, expiresAt };
}
/** Aceite do convite: cria o usuário SaaS e a membership da organização. */
export async function acceptSaasUserInvite(args) {
    const { data: invite } = await args.supabase
        .from("saas_user_invites")
        .select("id, organization_id, email, role, permissions, status, expires_at")
        .eq("token", args.token)
        .maybeSingle();
    if (!invite)
        throw new SaasAuthError("INVITE_NOT_FOUND", "convite inexistente");
    const inv = invite;
    if (inv.status !== "pending")
        throw new SaasAuthError("INVITE_ALREADY_USED", "convite já utilizado");
    if (new Date(inv.expires_at).getTime() < Date.now())
        throw new SaasAuthError("INVITE_EXPIRED", "convite expirado");
    const user = await createSaasUser({
        supabase: args.supabase,
        organizationId: inv.organization_id,
        email: inv.email,
        name: args.name ?? null,
        authReference: args.authReference ?? null,
    });
    const membershipId = await upsertOrganizationMembership({
        supabase: args.supabase,
        organizationId: inv.organization_id,
        saasUserId: user.id,
        userId: args.authReference ?? null,
        role: inv.role,
        permissions: inv.permissions ?? {},
    });
    await args.supabase
        .from("saas_user_invites")
        .update({ status: "accepted", accepted_at: new Date().toISOString() })
        .eq("id", inv.id);
    return { user, membershipId };
}
/** Membership real da organização, ancorada na identidade SaaS. */
export async function upsertOrganizationMembership(args) {
    const { supabase, organizationId, saasUserId } = args;
    const { data: existing } = await supabase
        .from("organization_members")
        .select("id")
        .eq("organization_id", organizationId)
        .eq("saas_user_id", saasUserId)
        .maybeSingle();
    if (existing) {
        await supabase
            .from("organization_members")
            .update({ role: args.role, permissions: args.permissions })
            .eq("id", existing.id);
        return existing.id;
    }
    const { data, error } = await supabase
        .from("organization_members")
        .insert({
        organization_id: organizationId,
        saas_user_id: saasUserId,
        user_id: args.userId ?? null,
        role: args.role,
        permissions: args.permissions,
    })
        .select("id")
        .maybeSingle();
    if (error || !data)
        throw new SaasAuthError("MEMBERSHIP_CREATE_FAILED", error?.message ?? "insert vazio");
    return data.id;
}

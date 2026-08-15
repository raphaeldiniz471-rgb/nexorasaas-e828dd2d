import { captureEvent, captureError } from "./saas-observability.server";
const toRelease = (r) => ({
    id: r.id,
    releaseId: r.release_id,
    version: r.version,
    status: r.status,
    createdAt: r.created_at,
    publishedAt: r.published_at,
    gates: r.gates ?? {},
    rollbackVersion: r.rollback_version,
});
async function nextVersion(supabase, projectId) {
    const { data } = await supabase
        .from("saas_deployments")
        .select("version")
        .eq("project_id", projectId)
        .order("version", { ascending: false })
        .limit(1)
        .maybeSingle();
    return (data?.version ?? 0) + 1;
}
/** Cria um release (pending) com snapshot da spec e resultado dos gates. */
export async function createRelease(args) {
    const version = await nextVersion(args.supabase, args.projectId);
    const releaseId = `rel_${version.toString().padStart(4, "0")}_${Date.now().toString(36)}`;
    const { data, error } = await args.supabase
        .from("saas_deployments")
        .insert({
        project_id: args.projectId,
        organization_id: args.organizationId,
        release_id: releaseId,
        version,
        status: "pending",
        spec_snapshot: args.spec,
        gates: args.gates,
        actor_id: args.actorId ?? null,
    })
        .select("*")
        .single();
    if (error)
        throw new Error(`RELEASE_CREATE_FAILED: ${error.message}`);
    await captureEvent({
        supabase: args.supabase,
        projectId: args.projectId,
        organizationId: args.organizationId,
        actorId: args.actorId ?? null,
        eventType: "deployment",
        severity: "info",
        source: "deployment-engine",
        message: `release criado ${releaseId} (v${version})`,
        metadata: { releaseId, version },
    });
    return toRelease(data);
}
/** Marca o release como publicado (ou falho). */
export async function publishRelease(args) {
    const ok = args.ok !== false;
    const { data, error } = await args.supabase
        .from("saas_deployments")
        .update({
        status: ok ? "published" : "failed",
        published_at: ok ? new Date().toISOString() : null,
        rollback_reason: ok ? null : (args.reason ?? null),
    })
        .eq("project_id", args.projectId)
        .eq("release_id", args.releaseId)
        .select("*")
        .single();
    if (error)
        throw new Error(`RELEASE_PUBLISH_FAILED: ${error.message}`);
    if (ok) {
        await captureEvent({
            supabase: args.supabase,
            projectId: args.projectId,
            organizationId: args.organizationId,
            actorId: args.actorId ?? null,
            eventType: "deployment",
            severity: "info",
            source: "deployment-engine",
            message: `release publicado ${args.releaseId}`,
            metadata: { releaseId: args.releaseId },
        });
    }
    else {
        await captureError({
            supabase: args.supabase,
            projectId: args.projectId,
            organizationId: args.organizationId,
            actorId: args.actorId ?? null,
            errorCode: "RELEASE_FAILED",
            component: "deployment-engine",
            error: args.reason ?? "release rejeitado",
            metadata: { releaseId: args.releaseId },
        });
    }
    return toRelease(data);
}
/** Rollback operacional: republica o snapshot de uma versão anterior. */
export async function rollbackRelease(args) {
    const { data: target } = await args.supabase
        .from("saas_deployments")
        .select("*")
        .eq("project_id", args.projectId)
        .eq("version", args.targetVersion)
        .maybeSingle();
    if (!target)
        throw new Error(`ROLLBACK_TARGET_NOT_FOUND: v${args.targetVersion}`);
    const snapshot = target.spec_snapshot;
    await args.supabase
        .from("saas_deployments")
        .update({ status: "rolled_back", rollback_reason: args.reason })
        .eq("project_id", args.projectId)
        .eq("status", "published")
        .gt("version", args.targetVersion);
    const version = await nextVersion(args.supabase, args.projectId);
    const releaseId = `rel_${version.toString().padStart(4, "0")}_rb${args.targetVersion}`;
    const { data, error } = await args.supabase
        .from("saas_deployments")
        .insert({
        project_id: args.projectId,
        organization_id: args.organizationId,
        release_id: releaseId,
        version,
        status: "published",
        published_at: new Date().toISOString(),
        spec_snapshot: snapshot,
        gates: { rollback: true, from: args.targetVersion },
        rollback_version: args.targetVersion,
        rollback_reason: args.reason,
        actor_id: args.actorId ?? null,
    })
        .select("*")
        .single();
    if (error)
        throw new Error(`ROLLBACK_FAILED: ${error.message}`);
    await captureEvent({
        supabase: args.supabase,
        projectId: args.projectId,
        organizationId: args.organizationId,
        actorId: args.actorId ?? null,
        eventType: "deployment",
        severity: "warning",
        source: "deployment-engine",
        message: `rollback para v${args.targetVersion} → ${releaseId}`,
        metadata: { targetVersion: args.targetVersion, reason: args.reason },
    });
    return toRelease(data);
}
/** Lista o histórico de releases do projeto. */
export async function listReleases(args) {
    const { data } = await args.supabase
        .from("saas_deployments")
        .select("id, release_id, version, status, created_at, published_at, gates, rollback_version")
        .eq("project_id", args.projectId)
        .order("version", { ascending: false })
        .limit(args.limit ?? 30);
    return (data ?? []).map(toRelease);
}

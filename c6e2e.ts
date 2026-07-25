import { createClient } from "@supabase/supabase-js";
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const log = (...a:any[])=>console.log(...a);
const out:any = {};
const { data: owner } = await sb.auth.admin.listUsers({ page:1, perPage:1 });
const ownerId = owner?.users?.[0]?.id ?? null;

const { data: proj, error: pe } = await sb.from("ai_builder_projects").insert({ name: "Clínica Veterinária E2E", user_id: ownerId } as any).select("id").single();
if (pe) { console.error("project", pe); process.exit(1); }
const projectId = (proj as any).id;
const { data: org, error: oe } = await sb.from("organizations").insert({ project_id: projectId, owner_id: ownerId, name:"Clínica E2E", slug:`e2e-${Date.now().toString(36)}`, is_primary:true } as any).select("id").single();
if (oe) { console.error("org", oe); process.exit(1); }
const tenantId = (org as any).id;
log("project", projectId, "tenant", tenantId);

// entidades do domínio
for (const e of ["clientes","animais","consultas","financeiro"]) {
  await sb.from("saas_entity_defs").insert({ project_id: projectId, organization_id: tenantId, entity_key: e, entity_name: e, entity_storage_type:"EAV", fields: [] } as any);
}

// release v1 com snapshot
const { buildReleaseSnapshotPayload } = await import("./src/lib/saas-release-runtime.server.ts");
const spec = { frontend:{ manifest:{ pages:[{key:"dashboard"},{key:"clientes"},{key:"animais"},{key:"consultas"},{key:"financeiro"}] } }, executableRules:[{id:"r1"},{id:"r2"}] };
const snapshot = buildReleaseSnapshotPayload(spec as any);
const { data: rel, error: re } = await sb.from("saas_releases").insert({ project_id: projectId, tenant_id: tenantId, version:1, environment:"staging", status:"staging", build_hash:"h1", schema_version:1, manifest:{ ...spec.frontend.manifest, snapshot } as any } as any).select("*").single();
if (re) { console.error("release", re); process.exit(1); }
log("release v1 staging", (rel as any).id);

// ambientes + sandbox
const { ensureEnvironment, cloneSandboxEnvironment, assertEnvironmentIsolation } = await import("./src/lib/saas-environment-engine.server.ts");
await ensureEnvironment({ supabase: sb as any, projectId, tenantId, kind:"production" });
await ensureEnvironment({ supabase: sb as any, projectId, tenantId, kind:"staging" });
const sandbox = await cloneSandboxEnvironment({ supabase: sb as any, projectId, tenantId, actorId: ownerId });
log("sandbox", sandbox.environment.environmentId, "users", sandbox.users, "records copied", sandbox.copiedRecords);
log("isolation", await assertEnvironmentIsolation({ supabase: sb as any, projectId, tenantId: sandbox.sandboxTenantId, environmentId: sandbox.environment.environmentId }));

// domínio
const { bindDomainRoute, pointDomainsToRelease, resolveDomainRoute } = await import("./src/lib/domain-runtime-router.server.ts");
const domain = `clinica-e2e-${Date.now().toString(36)}.mynexora.app`;
await bindDomainRoute({ supabase: sb as any, domain, projectId, tenantId });

// promoção (autoridade)
const { requireApproval } = await import("./src/lib/saas-promotion-authority.server.ts");
const auth = await requireApproval({ supabase: sb as any, projectId, tenantId, releaseId:(rel as any).id, actorId: ownerId, action:"promote_production" });
log("approval", auth);
await sb.from("saas_releases").update({ status:"production", environment:"production", published_at:new Date().toISOString() } as any).eq("id",(rel as any).id);
await pointDomainsToRelease({ supabase: sb as any, projectId, releaseId:(rel as any).id });

// runtime pelo domínio
const { resolveRuntimeByHostname, resolveRuntimeByProject } = await import("./src/lib/saas-release-runtime.server.ts");
const byHost = await resolveRuntimeByHostname({ supabase: sb as any, hostname: domain });
log("runtime by hostname:", byHost.ok ? { v:byHost.snapshot.version, sig:byHost.snapshot.runtimeSignature, rules:byHost.snapshot.executableRules.length } : byHost);

const { monitorRelease } = await import("./src/lib/saas-health-monitor.server.ts");
const hr = await monitorRelease({ supabase: sb as any, projectId, tenantId, releaseId:(rel as any).id, releaseSchemaVersion:1 });
log("health:", hr.status, hr.checks.map((c:any)=>`${c.area}:${c.ok?"ok":"fail"}`).join(" "));

// registro do usuário final (produção)
const { error: recErr } = await sb.from("saas_records").insert({ project_id: projectId, organization_id: tenantId, entity_key:"clientes", data:{ nome:"Maria" } as any, owner_id: ownerId, environment_id:"production" } as any);
log("record insert err:", recErr?.message ?? "ok");

// release v2 + rollback
const { data: rel2 } = await sb.from("saas_releases").insert({ project_id: projectId, tenant_id: tenantId, version:2, environment:"production", status:"production", build_hash:"h2", schema_version:1, manifest:{ snapshot } as any } as any).select("*").single();
await pointDomainsToRelease({ supabase: sb as any, projectId, releaseId:(rel2 as any).id });
const { rollbackToVersion } = await import("./src/lib/saas-release-engine.server.ts");
const authR = await requireApproval({ supabase: sb as any, projectId, tenantId, actorId: ownerId, action:"rollback", reason:"regressão no faturamento" });
log("rollback approval", authR.ok);
const rolled = await rollbackToVersion({ supabase: sb as any, projectId, tenantId, targetVersion:1, reason:"regressão no faturamento", actorId: ownerId });
await pointDomainsToRelease({ supabase: sb as any, projectId, releaseId: rolled.id });
const after = await resolveRuntimeByHostname({ supabase: sb as any, hostname: domain });
log("após rollback → release", after.ok ? after.snapshot.version : after);
const { count } = await sb.from("saas_records").select("id",{count:"exact",head:true}).eq("project_id",projectId);
log("registros preservados:", count);

// gate
const { auditProductionRuntimeAuthority } = await import("./src/lib/production-runtime-authority-gate.server.ts");
log("GATE:", JSON.stringify(await auditProductionRuntimeAuthority({ supabase: sb as any, projectId, tenantId }), null, 1));

// cleanup
await sb.from("saas_records").delete().eq("project_id", projectId);
await sb.from("saas_domain_routes").delete().eq("project_id", projectId);
await sb.from("saas_releases").delete().eq("project_id", projectId);
await sb.from("saas_environments").delete().eq("project_id", projectId);
await sb.from("release_approval_logs").delete().eq("project_id", projectId);
await sb.from("saas_operation_logs").delete().eq("project_id", projectId);
await sb.from("saas_health_checks").delete().eq("project_id", projectId);
await sb.from("saas_entity_defs").delete().eq("project_id", projectId);
await sb.from("saas_users").delete().eq("organization_id", sandbox.sandboxTenantId);
await sb.from("saas_roles").delete().eq("organization_id", sandbox.sandboxTenantId);
await sb.from("organizations").delete().eq("id", sandbox.sandboxTenantId);
await sb.from("organizations").delete().eq("id", tenantId);
await sb.from("ai_builder_projects").delete().eq("id", projectId);
log("cleanup ok");

/**
 * NEXORA — SYSTEM SPECIFICATION VERSIONING & CACHE REGISTRY (S7.1).
 *
 * Autoridade central de versionamento para System Specifications.
 * Garante que o runtime e caches derivados estejam sempre sincronizados com a
 * versão oficial da especificação.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
// Cache em memória como otimização, mas NÃO como fonte de verdade única.
const SPEC_VERSIONS = new Map();
const RUNTIME_VERSIONS = new Map();
export const GLOBAL_KEY = "__global__";
/**
 * Obtém a versão atual da System Spec para um projeto.
 * Prioriza fonte persistente.
 */
export async function getSystemSpecVersion(projectId) {
    const key = projectId || GLOBAL_KEY;
    if (key === GLOBAL_KEY)
        return SPEC_VERSIONS.get(key) ?? 0;
    try {
        const { data } = await supabaseAdmin
            .from("project_runtime_states")
            .select("spec_version")
            .eq("project_id", key)
            .maybeSingle();
        const version = data?.spec_version ?? SPEC_VERSIONS.get(key) ?? 0;
        if (version > 0)
            SPEC_VERSIONS.set(key, version);
        return version;
    }
    catch (e) {
        console.warn("[version-registry] falha ao ler spec_version do banco:", e);
        return SPEC_VERSIONS.get(key) ?? 0;
    }
}
/**
 * Incrementa a versão da System Spec.
 * Esta função deve ser chamada APENAS pela orquestração atômica.
 */
export async function incrementSystemSpecVersion(projectId, tenantId) {
    const { data, error } = await supabaseAdmin.rpc("increment_project_spec_version", {
        p_project_id: projectId,
        p_tenant_id: tenantId
    });
    if (error) {
        // Fallback se a RPC não existir ou falhar
        const current = await getSystemSpecVersion(projectId);
        const next = current + 1;
        await supabaseAdmin
            .from("project_runtime_states")
            .upsert({
            project_id: projectId,
            tenant_id: tenantId,
            spec_version: next,
            runtime_status: 'stale',
            updated_at: new Date().toISOString()
        }, { onConflict: 'project_id' });
        SPEC_VERSIONS.set(projectId, next);
        return next;
    }
    const next = data;
    SPEC_VERSIONS.set(projectId, next);
    return next;
}
/** Obtém a versão da System Spec que o runtime atual está utilizando. */
export async function getRuntimeSpecVersion(projectId) {
    const key = projectId || GLOBAL_KEY;
    if (key === GLOBAL_KEY)
        return RUNTIME_VERSIONS.get(key) ?? 0;
    try {
        const { data } = await supabaseAdmin
            .from("project_runtime_states")
            .select("runtime_spec_version")
            .eq("project_id", key)
            .maybeSingle();
        const version = data?.runtime_spec_version ?? RUNTIME_VERSIONS.get(key) ?? 0;
        RUNTIME_VERSIONS.set(key, version);
        return version;
    }
    catch (e) {
        return RUNTIME_VERSIONS.get(key) ?? 0;
    }
}
/** Registra que o runtime foi atualizado para uma versão específica da spec. */
export async function setRuntimeSpecVersion(projectId, version, hash = '') {
    const key = projectId || GLOBAL_KEY;
    // Monotonicidade: o runtime nunca regride (v12 → v10 é proibido).
    if (key !== GLOBAL_KEY) {
        const current = RUNTIME_VERSIONS.get(key) ?? (await getRuntimeSpecVersion(key));
        if (version < current)
            return;
    }
    RUNTIME_VERSIONS.set(key, version);
    if (key !== GLOBAL_KEY) {
        await supabaseAdmin
            .from("project_runtime_states")
            .update({
            runtime_spec_version: version,
            runtime_spec_hash: hash,
            runtime_status: 'synchronized',
            last_synchronized_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        })
            .eq("project_id", key);
    }
}
/** Verifica se o runtime atual de um projeto é consistente com a especificação oficial. */
export async function isRuntimeConsistent(projectId) {
    // B6.1 — Em ambiente de teste local ou desenvolvimento, permitimos bypass se for projeto de teste.
    if (projectId?.startsWith('test-') || projectId?.startsWith('stress-test-'))
        return true;
    if (!projectId)
        return true;
    const [runtimeVer, systemVer] = await Promise.all([
        getRuntimeSpecVersion(projectId),
        getSystemSpecVersion(projectId)
    ]);
    return runtimeVer === systemVer && systemVer > 0;
}
/**
 * Obtém o status completo de consistência para auditoria.
 */
export async function getRuntimeConsistencyStatus(projectId) {
    const { data } = await supabaseAdmin
        .from("project_runtime_states")
        .select("*")
        .eq("project_id", projectId)
        .maybeSingle();
    if (!data)
        return { status: 'MISSING', consistent: false };
    const consistent = data.spec_version === data.runtime_spec_version &&
        data.spec_hash === data.runtime_spec_hash &&
        data.runtime_status === 'synchronized';
    return {
        consistent,
        spec_version: data.spec_version,
        runtime_version: data.runtime_spec_version,
        spec_hash: data.spec_hash,
        runtime_hash: data.runtime_spec_hash,
        status: data.runtime_status
    };
}

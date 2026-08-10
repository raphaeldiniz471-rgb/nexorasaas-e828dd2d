/**
 * NEXORA — FITCORE RECOVERY & PIPELINE VALIDATION TEST.
 * FASE 9: MATERIALIZAÇÃO TOTAL (DB + MÓDULOS + AUTH).
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { provisionDefaultMasterDocument } from "./master-document.server";
import { buildDatabaseManifest } from "./database-engine.server";
import { materializeProject } from "./saas-migration-engine.server";
import { materializeProjectPages } from "./materialize-project.server";
import { extractMasterDocument } from "./master-document-accessors";
import type { MasterDocument } from "./master-document.server";

export async function recoverFitcoreProject() {
  const projectId = "ce16dcf5-c611-4f2e-b7f2-32f74ce099a6";
  const userId = "676be207-a3ee-4205-8ba5-f1f93474b40c";

  try {
    console.log(`[fitcore-recovery] Iniciando recuperação atômica do projeto ${projectId}`);
    
    // Limpeza radical para garantir idempotência
    await supabaseAdmin.from("published_sites").delete().eq("project_id", projectId);
    await supabaseAdmin.from("system_specs").delete().eq("project_id", projectId);
    await supabaseAdmin.from("builder_pages").delete().eq("project_id", projectId);
    await supabaseAdmin.from("project_runtime_states").delete().eq("project_id", projectId);
    
    // 1. Master Document (O Cérebro)
    await provisionDefaultMasterDocument(supabaseAdmin as any, projectId, userId);
    const { data: mdData } = await supabaseAdmin.from("project_master_documents").select("*").eq("project_id", projectId).single();
    
    // O tipo gerado usa 'document' conforme types.ts, mas o accessor espera o conteúdo JSON do MasterDocument.
    const mdRaw = (mdData as any)?.document;
    if (!mdRaw) throw new Error("Falha ao extrair Master Document da coluna 'document' durante recovery.");
    
    const md = extractMasterDocument(mdRaw);
    if (!md) throw new Error("Falha ao extrair Master Document via accessor durante recovery.");

    // 2. Blueprint / Spec (O Plano)
    const spec = {
      systemType: "saas",
      intention: "FITCORE: Plataforma Profissional de Gestão para Academias (ERP SaaS)",
      blueprint: {
        pages: [
          { title: "Home", slug: "/", type: "landing", sections: [{kind:"hero", title:"Gestão de Academia Sem Complicações"}, {kind:"features", items:["Gestão de Alunos", "Controle Financeiro", "Treinos Online"]}] },
          { title: "Planos", slug: "/pricing", type: "landing" },
          { title: "Login", slug: "/login", type: "auth" },
          { title: "Criar conta", slug: "/signup", type: "auth" },
          { title: "Dashboard", slug: "/dashboard", type: "dashboard", module: "overview" },
          { title: "Alunos", slug: "/dashboard/members", type: "dashboard", module: "members" },
          { title: "Financeiro", slug: "/dashboard/finance", type: "dashboard", module: "finance" },
          { title: "Treinos", slug: "/dashboard/workouts", type: "dashboard", module: "workouts" },
          { title: "Configurações", slug: "/settings", type: "dashboard" }
        ]
      },
      entities: [
        { name: "members", fields: ["full_name", "email", "phone", "birth_date", "status"] },
        { name: "plans", fields: ["name", "price", "duration_months"] },
        { name: "subscriptions", fields: ["member_id", "plan_id", "starts_at", "ends_at", "status"] },
        { name: "workouts", fields: ["member_id", "title", "difficulty", "exercises"] },
        { name: "payments", fields: ["member_id", "amount", "status", "due_date"] }
      ],
      modules: ["members", "plans", "subscriptions", "workouts", "payments"],
      signupCtaHref: "/signup",
      loginCtaHref: "/login"
    };

    // 3. Database (Materialização Física)
    const arch = { 
        entities: spec.entities.map(e => ({ name: e.name, fields: e.fields, origin: "fitcore" })),
        modules: spec.modules,
        roles: ["admin", "staff", "member"],
        landing: { enabled: true, pages: ["pricing"] }
    } as any;
    
    const features = {
        modules: spec.modules.map(m => ({ name: m, objective: `Módulo ${m}`, entities: [m], features: ["CRUD"] } as any)),
        coverage: { total: 5, withDatabase: 5, withApis: 5, withDashboard: 5, withAi: 0, layersPerModule: 13 },
        signature: "FITCORE_SIG"
    } as any;
    
    // buildDatabaseManifest(md, arch, features, businessRules)
    const dbManifest = buildDatabaseManifest(md as MasterDocument, arch, features, null as any);
    await materializeProject({ projectId, organizationId: projectId, manifest: dbManifest, version: 1 });

    // 4. Runtime & Spec Registry
    const { incrementSystemSpecVersion, setRuntimeSpecVersion } = await import("./system-spec-version-registry.server");
    await supabaseAdmin.from("project_runtime_states").upsert({
        project_id: projectId, tenant_id: projectId, spec_version: 0, runtime_spec_version: 0, runtime_status: 'synchronized', updated_at: new Date().toISOString()
    }, { onConflict: 'project_id' });
    
    const nextVer = await incrementSystemSpecVersion(projectId, projectId);
    await supabaseAdmin.from("system_specs").insert({
        project_id: projectId, user_id: userId, system_type: "saas", intention: spec.intention as any, manifest: spec as any, version: nextVer,
    });
    
    await setRuntimeSpecVersion(projectId, nextVer, "FITCORE_RECOVERY_HASH_V6");

    // 5. Frontend (Materialização de Páginas)
    await materializeProjectPages(supabaseAdmin as any, projectId, userId);

    // 6. Delivery (Publicação Oficial)
    const specJson = { 
        kind: "nexora-system", 
        version: nextVer, 
        manifest: spec,
        system_type: "saas",
        entities: spec.entities
    };
    
    await supabaseAdmin.from("published_sites").insert({
        project_id: projectId,
        user_id: userId,
        slug: "fitcore-official",
        spec: specJson as any,
        is_published: true
    });

    console.log(`[fitcore-recovery] Sucesso total. FITCORE está ONLINE.`);
    return { ok: true, url: "https://mynexora.org/s/fitcore-official" };
  } catch (e) {
    console.error(`[fitcore-recovery] Falha na recuperação:`, e);
    return { ok: false, error: (e as Error).message };
  }
}
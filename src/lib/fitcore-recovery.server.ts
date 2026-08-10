/**
 * NEXORA — FITCORE RECOVERY & PIPELINE VALIDATION TEST.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { provisionDefaultMasterDocument } from "./master-document.server";

export async function recoverFitcoreProject() {
  const projectId = "ce16dcf5-c611-4f2e-b7f2-32f74ce099a6";
  const userId = "676be207-a3ee-4205-8ba5-f1f93474b40c";

  try {
    await supabaseAdmin.from("published_sites").delete().eq("project_id", projectId);
    await supabaseAdmin.from("system_specs").delete().eq("project_id", projectId);
    await supabaseAdmin.from("builder_pages").delete().eq("project_id", projectId);
    await supabaseAdmin.from("project_runtime_states").delete().eq("project_id", projectId);
    
    await provisionDefaultMasterDocument(supabaseAdmin as any, projectId, userId);

    const spec = {
      systemType: "saas",
      intention: "SaaS completo de gestão de academias profissional",
      blueprint: {
        pages: [
          { title: "Home", slug: "/", sections: ["hero", "benefits", "features", "how-it-works", "testimonials", "pricing", "faq", "cta"] },
          { title: "Planos", slug: "/pricing" },
          { title: "Login", slug: "/login" },
          { title: "Criar conta", slug: "/signup" },
          { title: "Recuperar senha", slug: "/forgot-password" },
          { title: "Dashboard", slug: "/dashboard" },
          { title: "Configurações", slug: "/settings" }
        ]
      },
      pages: ["Home", "Planos", "Criar conta", "Login", "Recuperar senha", "Dashboard", "Configurações"],
      entities: [
        { name: "members", fields: [{ name: "name", type: "string" }] },
        { name: "workouts", fields: [{ name: "name", type: "string" }] },
        { name: "payments", fields: [{ name: "amount", type: "number" }] }
      ],
      modules: ["members", "workouts", "payments"],
      sections: ["hero", "benefits", "features", "how-it-works", "testimonials", "pricing", "faq", "cta"],
      signupCtaHref: "/signup",
      loginCtaHref: "/login",
      dashboardRequiresAuth: true,
      landingIsDashboard: false,
      landingSectionKinds: ["hero", "benefits", "features", "how-it-works", "testimonials", "pricing", "faq", "cta"]
    };

    const { incrementSystemSpecVersion, setRuntimeSpecVersion } = await import("./system-spec-version-registry.server");
    await supabaseAdmin.from("project_runtime_states").upsert({
        project_id: projectId, tenant_id: projectId, spec_version: 0, runtime_spec_version: 0, runtime_status: 'synchronized', updated_at: new Date().toISOString()
    }, { onConflict: 'project_id' });
    const nextVer = await incrementSystemSpecVersion(projectId, projectId);
    await setRuntimeSpecVersion(projectId, nextVer, "FITCORE_RECOVERY_HASH");

    await supabaseAdmin.from("system_specs").insert({
        project_id: projectId, user_id: userId, system_type: "saas", intention: "SaaS completo com landing page, login e dashboard" as any, manifest: spec as any, version: nextVer,
    });

    const { materializeProjectPages } = await import("./materialize-project.server");
    await materializeProjectPages(supabaseAdmin as any, projectId, userId);

    const specJson = { 
        kind: "nexora-system", 
        version: nextVer, 
        manifest: spec,
        system_type: "saas",
        intention: "SaaS completo com landing page, login e dashboard",
        entities: spec.entities,
        flows: []
    };
    await supabaseAdmin.from("published_sites").insert({
        project_id: projectId,
        user_id: userId,
        slug: "fitcore-official",
        spec: specJson as any,
        is_published: true
    });

    return { ok: true, url: "https://mynexora.org/s/fitcore-official" };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

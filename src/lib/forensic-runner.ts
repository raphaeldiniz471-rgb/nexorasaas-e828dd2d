import { runForensicAuditFinal } from "./forensic-audit-final.server";
import { supabaseAdmin } from "../integrations/supabase/client.server";

async function main() {
  const { data: projects } = await supabaseAdmin
    .from('ai_builder_projects')
    .select('id, name')
    .eq('category', 'saas')
    .order('created_at', { ascending: false })
    .limit(1);

  if (!projects || projects.length === 0) {
    console.log(JSON.stringify({ 
      ROOT_CAUSE: "Nenhum projeto SaaS encontrado para auditoria real.",
      DATABASE_VERIFIED: false,
      QUALITY_GATE: "FAIL"
    }));
    return;
  }

  const projectId = projects[0].id;
  const result = await runForensicAuditFinal(projectId);
  console.log(JSON.stringify(result, null, 2));
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});

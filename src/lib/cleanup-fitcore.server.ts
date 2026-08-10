import { supabaseAdmin } from "@/integrations/supabase/client.server";

export async function cleanupFitcore() {
  console.log("[CLEANUP] Iniciando limpeza FITCORE...");
  
  const { data: projs } = await supabaseAdmin
    .from("ai_builder_projects")
    .select("id")
    .ilike("name", "%FITCORE%");

  if (projs && projs.length > 0) {
    const ids = projs.map(p => p.id);
    console.log("[CLEANUP] Deletando projetos:", ids);
    
    // As deleções em cascata devem cuidar do resto se as FKs estiverem corretas
    await supabaseAdmin.from("published_sites").delete().in("project_id", ids);
    await supabaseAdmin.from("ai_builder_projects").delete().in("id", ids);
  }
  
  console.log("[CLEANUP] Limpeza concluída.");
}

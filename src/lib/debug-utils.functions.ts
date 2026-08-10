import { supabase } from "@/integrations/supabase/client";

export async function debugProjectState(projectId: string) {
  const { data: project } = await supabase.from("ai_builder_projects").select("*").eq("id", projectId).single();
  const { data: spec } = await supabase.from("system_specs").select("*").eq("project_id", projectId).order("version", { ascending: false }).limit(1);
  const { data: pages } = await supabase.from("builder_pages").select("*").eq("project_id", projectId);
  const { data: published } = await supabase.from("published_sites").select("*").eq("project_id", projectId);

  return {
    project: !!project,
    spec: spec?.[0]?.version,
    pagesCount: pages?.length,
    pagesSlugs: pages?.map(p => p.slug),
    published: published?.length ? published[0].slug : null
  };
}

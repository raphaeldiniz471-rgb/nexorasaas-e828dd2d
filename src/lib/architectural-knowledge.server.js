import { supabase } from "@/integrations/supabase/client";
export async function getArchitecturalKnowledge(intent, version = 3) {
    const { data, error } = await supabase
        .from("architectural_knowledge")
        .select("*")
        .eq("intent", intent)
        .eq("version", version);
    if (error) {
        console.error("[ArchitecturalKnowledge] Error fetching rules:", error);
        return [];
    }
    return data;
}
export const NEXORA_V3_POLICY_VERSION = 3;

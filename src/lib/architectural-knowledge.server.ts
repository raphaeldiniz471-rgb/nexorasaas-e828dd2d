import { supabase } from "@/integrations/supabase/client";

export type ArchitecturalRule = {
  intent: "application" | "saas" | "website";
  category: string;
  rule_name: string;
  rule_level: "REQUIRED" | "OPTIONAL" | "FORBIDDEN" | "ALLOWED";
  description: string;
  examples: string[];
  constraints: string[];
  origin?: string;
};

export async function getArchitecturalKnowledge(intent: string, version: number = 3) {
  const { data, error } = await supabase
    .from("architectural_knowledge")
    .select("*")
    .eq("intent", intent as any)
    .eq("version", version);

  if (error) {
    console.error("[ArchitecturalKnowledge] Error fetching rules:", error);
    return [];
  }

  return data as ArchitecturalRule[];
}

export const NEXORA_V3_POLICY_VERSION = 3;

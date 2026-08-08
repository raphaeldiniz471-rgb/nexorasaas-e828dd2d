import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * NEXORA — PROJECT MEMORY (Autonomous Conversational Brain).
 * 
 * Camada de memória persistente e estruturada do projeto que evolui por conversa.
 */

export const getProjectMemory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ projectId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: memory, error } = await context.supabase
      .from("project_memory" as any)
      .select("*")
      .eq("project_id", data.projectId)
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return (memory || []) as any[];
  });

export const addProjectKnowledge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    projectId: z.string().uuid(),
    category: z.enum(["decision", "design", "business", "feature", "integration", "user_preference"]),
    content: z.string(),
    metadata: z.record(z.string(), z.any()).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: record, error } = await context.supabase
      .from("project_memory" as any)
      .insert({
        project_id: data.projectId,
        category: data.category,
        content: data.content,
        metadata: data.metadata || {},
        user_id: context.userId
      })
      .select()
      .single();
      
    if (error) throw error;
    return record as any;
  });

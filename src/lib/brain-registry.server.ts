/**
 * NEXORA — BRAIN REGISTRY (FASE 4.5)
 *
 * CRUD leve sobre nexora_brain_registry — catálogo de cérebros de IA.
 * Puramente informativo. Não altera geração.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export interface BrainRegistryRow {
  id: string;
  brain_name: string;
  flow: string;
  purpose: string;
  input_type: string;
  output_type: string;
  quality_profile: string;
  active: boolean;
  meta: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export async function registerBrain(input: {
  brainName: string;
  flow: string;
  purpose: string;
  inputType?: string;
  outputType?: string;
  qualityProfile?: string;
  active?: boolean;
  meta?: Record<string, unknown>;
}): Promise<BrainRegistryRow> {
  const payload = {
    brain_name: input.brainName,
    flow: input.flow,
    purpose: input.purpose,
    input_type: input.inputType ?? "text",
    output_type: input.outputType ?? "text",
    quality_profile: input.qualityProfile ?? "normal",
    active: input.active ?? true,
    meta: (input.meta ?? {}) as unknown,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await supabaseAdmin
    .from("nexora_brain_registry" as never)
    .upsert(payload as never, { onConflict: "brain_name,flow" })
    .select("*")
    .single();
  if (error) throw error;
  return data as unknown as BrainRegistryRow;
}

export async function listBrains(opts?: { flow?: string; activeOnly?: boolean }): Promise<BrainRegistryRow[]> {
  let q = supabaseAdmin.from("nexora_brain_registry" as never).select("*").order("flow", { ascending: true });
  if (opts?.flow) q = q.eq("flow", opts.flow);
  if (opts?.activeOnly) q = q.eq("active", true);
  const { data, error } = await q.limit(500);
  if (error) throw error;
  return (data ?? []) as unknown as BrainRegistryRow[];
}

export async function setBrainActive(brainName: string, flow: string, active: boolean): Promise<void> {
  const { error } = await supabaseAdmin
    .from("nexora_brain_registry" as never)
    .update({ active, updated_at: new Date().toISOString() } as never)
    .eq("brain_name", brainName)
    .eq("flow", flow);
  if (error) throw error;
}

export const BrainRegistry = { registerBrain, listBrains, setBrainActive };

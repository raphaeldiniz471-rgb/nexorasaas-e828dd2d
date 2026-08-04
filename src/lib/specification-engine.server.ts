/**
 * NEXORA — SPECIFICATION ENGINE (server-only).
 * 
 * Motor determinístico que materializa o SystemSpec a partir do 
 * ProjectBlueprint e Niche Intelligence, sem chamadas externas.
 */
import type { SystemSpec } from "./system-spec.server";
import { generateSystemSpecLocal } from "./system-spec-local-engine.server";
import type { ProjectBlueprint } from "./project-blueprint-resolver";

export async function runSpecificationEngine(
  prompt: string,
  userId: string,
  blueprint: ProjectBlueprint,
  category?: string
): Promise<SystemSpec> {
  console.log(`[specification-engine] starting deterministic generation for userId=${userId}`);
  
  // O engine local já possui a lógica de materialização baseada em módulos, 
  // entidades e nicho do blueprint.
  // Corrigindo assinatura: (prompt, category?, blueprint?)
  const spec = generateSystemSpecLocal(prompt, category, blueprint);
  
  // Garantimos que o blueprint original seja preservado no spec
  if (blueprint) {
    (spec as any).blueprint = blueprint;
  }
  
  return spec;
}


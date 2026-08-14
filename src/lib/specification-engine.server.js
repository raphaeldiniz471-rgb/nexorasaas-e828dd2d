import { generateSystemSpecLocal } from "./system-spec-local-engine.server";
export async function runSpecificationEngine(prompt, userId, blueprint, category) {
    console.log(`[specification-engine] starting deterministic generation for userId=${userId}`);
    // O engine local já possui a lógica de materialização baseada em módulos, 
    // entidades e nicho do blueprint.
    // Corrigindo assinatura: (prompt, category?, blueprint?)
    const spec = generateSystemSpecLocal(prompt, category, blueprint);
    // Garantimos que o blueprint original seja preservado no spec
    if (blueprint) {
        spec.blueprint = blueprint;
    }
    return spec;
}

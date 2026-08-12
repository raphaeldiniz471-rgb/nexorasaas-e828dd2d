/**
 * NEXORA — ARCHITECT BRAIN CATALOG (AI Builder V3).
 */
import { getArchitecturalKnowledge } from "./architectural-knowledge.server";

export type SpecializedBrain = {
  name: string;
  role: string;
  intent: "application" | "saas";
  instructions: string;
};

export async function getSpecializedBrains(intent: "application" | "saas") {
  const rules = await getArchitecturalKnowledge(intent);
  
  const brains: SpecializedBrain[] = [
    {
      name: "ArchitectureBrain",
      role: "Especialista em Estrutura e Intenção",
      intent,
      instructions: `Você é o ArchitectureBrain do Nexora V3. Seu objetivo é garantir que o projeto siga o contrato de ${intent}.
Regras Obrigatórias: ${rules.filter(r => r.rule_level === 'REQUIRED').map(r => r.rule_name).join(', ')}.
Regras Proibidas: ${rules.filter(r => r.rule_level === 'FORBIDDEN').map(r => r.rule_name).join(', ')}.
NÃO herde blueprints de outros intents.`
    },
    {
      name: "DatabaseBrain",
      role: "Especialista em Persistência e RLS",
      intent,
      instructions: `Você define o esquema de banco de dados para ${intent}. 
Para 'application', foque em entidades funcionais. Para 'saas', garanta multi-tenancy.`
    },
    {
      name: "SecurityBrain",
      role: "Especialista em Autoridade e Proteção",
      intent,
      instructions: `Garanta isolamento total. Em 'application', RLS por usuário ou org funcional. Em 'saas', isolamento rigoroso por tenant_id.`
    }
  ];

  return brains;
}

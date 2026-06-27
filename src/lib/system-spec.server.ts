/**
 * NEXORA — DATA-FIRST ORCHESTRATOR (server-only).
 *
 * Substitui o fluxo "IA → páginas" pelo fluxo:
 *   PROMPT → IntentionParser → EntityBuilder → StateEngine → SystemSpec(JSON)
 *
 * O SystemSpec é o manifesto canônico do SISTEMA (não do site). O frontend
 * passa a interpretar entidades/estados/dados em vez de renderizar HTML estático.
 */
import { z } from "zod";
import { aiGateway } from "@/lib/ai/gateway.server";

export type SystemType =
  | "ecommerce" | "saas" | "marketplace" | "crm" | "erp"
  | "booking" | "directory" | "social" | "landing" | "institutional";

export const FieldSchema = z.object({
  name: z.string().min(1),
  type: z.enum(["string", "text", "number", "boolean", "date", "image", "url", "json", "ref"]),
  required: z.boolean().optional(),
  label: z.string().optional(),
  ref: z.string().optional(), // entidade referenciada quando type='ref'
});

export const EntitySchema = z.object({
  name: z.string().min(1),                         // products, orders, cart_items
  label: z.string().optional(),
  fields: z.array(FieldSchema).min(1),
  relations: z.array(z.object({
    to: z.string(),
    kind: z.enum(["belongs_to", "has_many", "many_to_many"]),
  })).optional().default([]),
});

export const StateSchema = z.object({
  name: z.string().min(1),                         // EMPTY, IN_CART, CHECKOUT, PAID
  label: z.string().optional(),
  initial: z.boolean().optional(),
  terminal: z.boolean().optional(),
});

export const FlowSchema = z.object({
  entity: z.string(),                              // ex: order, cart
  from: z.string(),
  to: z.string(),
  trigger: z.string(),                             // ex: ADD_ITEM, CONFIRM_PAYMENT
  action: z.record(z.string(), z.unknown()).optional().default({}),
});

export const SystemSpecSchema = z.object({
  systemType: z.string(),
  intention: z.object({
    goal: z.string(),
    audience: z.string().optional().default(""),
    business: z.string().optional().default(""),
    summary: z.string().optional().default(""),
  }),
  entities: z.array(EntitySchema).min(1),
  states: z.array(z.object({
    entity: z.string(),
    machine: z.array(StateSchema).min(1),
  })),
  flows: z.array(FlowSchema),
  seed: z.array(z.object({
    entity: z.string(),
    records: z.array(z.record(z.string(), z.unknown())),
  })).optional().default([]),
});

export type SystemSpec = z.infer<typeof SystemSpecSchema>;

const SYSTEM_PROMPT = `Você é o ORQUESTRADOR DATA-FIRST da Nexora.
PROIBIDO devolver HTML, páginas, layout, copy de marketing, hero, CTA ou seções.
Devolva APENAS um JSON puro (sem markdown, sem comentários) com a forma:
{
  "systemType": "ecommerce|saas|marketplace|crm|erp|booking|directory|social|landing|institutional",
  "intention": {"goal","audience","business","summary"},
  "entities": [{"name","label","fields":[{"name","type","required","label","ref"}],"relations":[{"to","kind"}]}],
  "states": [{"entity","machine":[{"name","label","initial","terminal"}]}],
  "flows": [{"entity","from","to","trigger","action"}],
  "seed": [{"entity","records":[{...}]}]
}
Regras:
- Modele o SISTEMA, não a página. Pense em entidades, estados e transições reais.
- ecommerce sempre tem: products, cart_items, orders + state machine de order (NEW→IN_CART→CHECKOUT→PAID→FULFILLED).
- saas sempre tem: users, plans, subscriptions, sessions + state de subscription.
- crm sempre tem: contacts, deals, activities + state de deal (LEAD→QUALIFIED→PROPOSAL→WON|LOST).
- booking sempre tem: services, appointments + state de appointment (REQUESTED→CONFIRMED→DONE|CANCELED).
- Inclua seed mínimo (2-3 registros) por entidade principal para o sistema funcionar imediatamente.
- types: string|text|number|boolean|date|image|url|json|ref (use ref+ref:"entity" para relacionamento).
- NÃO inclua páginas, secoes visuais, paletas, fontes, imagens de hero ou copy.`;

function extractJson(text: string): string {
  const m = text.match(/```json\s*([\s\S]*?)```/i) || text.match(/```\s*([\s\S]*?)```/);
  return (m ? m[1] : text).trim();
}

async function callLLM(prompt: string, userId: string, extra = ""): Promise<SystemSpec> {
  const res = await aiGateway.generate({
    userId,
    taskType: "complex",
    request: {
      system: SYSTEM_PROMPT + (extra ? `\n\n${extra}` : ""),
      prompt: `PROMPT DO USUÁRIO:\n"""${prompt}"""\n\nDevolva apenas o JSON do SystemSpec.`,
      temperature: 0.2,
    },
  });
  const raw = extractJson(res.text);
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch (e) {
    throw new Error(`SYSTEM_SPEC_INVALID_JSON: ${(e as Error).message}`);
  }
  return SystemSpecSchema.parse(parsed);
}

export async function generateSystemSpec(
  prompt: string,
  userId: string,
  category?: string,
): Promise<SystemSpec> {
  const { validateSystemSpec, REGENERATION_DIRECTIVE } = await import("./system-spec-validator.server");
  const categoryDirective = category
    ? `CATEGORIA OBRIGATÓRIA: "${category}". O systemType DEVE ser coerente com essa categoria. Proibido devolver landing page se categoria != "web/landing".`
    : "";
  let spec = await callLLM(prompt, userId, categoryDirective);
  let verdict = validateSystemSpec(spec);
  if (!verdict.ok) {
    spec = await callLLM(
      prompt,
      userId,
      `${categoryDirective}\n${REGENERATION_DIRECTIVE}\nMotivos da rejeição anterior: ${verdict.reasons.join(", ")}`,
    );
    verdict = validateSystemSpec(spec);
    if (!verdict.ok) {
      throw new Error(`SYSTEM_SPEC_REJECTED_PAGE_FIRST: ${verdict.reasons.join(",")}`);
    }
  }
  return spec;
}

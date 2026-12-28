/**
 * Nexora — Hard Enforcement de regras (global e por área).
 *
 * enforceRules() é chamado antes de qualquer ação de IA/subcérebro.
 * - Carrega regras ativas com escopo 'global' OU com scope=category.
 * - Regras com enforcement='block' que tenham keywords casando o texto → lança.
 * - Regras 'warn'/'log' apenas registram violação em nexora_rule_violations.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export interface EnforceInput {
  category: string;
  text: string;
  userId?: string | null;
  action?: string;
}

export class RuleViolationError extends Error {
  code = "NEXORA_RULE_BLOCKED";
  rule: { id: string; title: string; keyword: string; category: string };
  constructor(rule: EnforceInput["category"] extends string ? { id: string; title: string; keyword: string; category: string } : never) {
    super(`Ação bloqueada pela regra "${rule.title}" (palavra: ${rule.keyword})`);
    this.rule = rule;
  }
}

export async function enforceRules(input: EnforceInput): Promise<void> {
  if (!input.text) return;
  const lower = input.text.toLowerCase();

  const { data: rules } = await supabaseAdmin
    .from("nexora_brain_rules")
    .select("id, title, category, scope, enforcement, keywords, active")
    .eq("active", true)
    .or(`scope.eq.global,scope.eq.${input.category}`);

  for (const r of rules ?? []) {
    const kws: string[] = Array.isArray((r as any).keywords) ? (r as any).keywords : [];
    if (!kws.length) continue;
    const hit = kws.find((k) => k && lower.includes(String(k).toLowerCase()));
    if (!hit) continue;

    await supabaseAdmin.from("nexora_rule_violations").insert({
      rule_id: (r as any).id,
      category: input.category,
      scope: (r as any).scope,
      actor_id: input.userId ?? null,
      matched_keyword: hit,
      excerpt: input.text.slice(0, 400),
      action: input.action ?? null,
    });

    if ((r as any).enforcement === "block") {
      const err = new Error(`Ação bloqueada pela regra "${(r as any).title}" (palavra: ${hit})`);
      (err as any).code = "NEXORA_RULE_BLOCKED";
      throw err;
    }
  }
}

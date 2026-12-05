/**
 * Quem pode abrir cada tela interna (puro). Os registros já são privados por conta, então
 * isto decide só visibilidade. Uma tela é exclusiva do dono apenas quando o pedido restringe
 * com palavras ("só o dono", "apenas administrador", "restrito ao gestor") na mesma frase que
 * cita a tela — nomes como "Admin" ou "Painel" sozinhos nunca restringem, porque em SaaS
 * vendido para vários clientes cada cliente é o administrador da própria conta.
 */
import type { SemanticContract } from "./semantic-contract";

type Screen = SemanticContract["screens"][number];
const plain = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const OWNER = "(?:don[oa]s?|proprietari[oa]s?|administrador(?:es|as?)?|admins?|gestor(?:es|as?)?)";
const ONLY = "(?:so|somente|apenas|unicamente|exclusiv[oa](?:mente)?|restrit[oa]s?)";
const RESTRICT = new RegExp(`\\b${ONLY}\\b[^.;\\n]{0,28}\\b(?:${OWNER}|eu)\\b|\\b${OWNER}\\b[^.;\\n]{0,10}\\b${ONLY}\\b`);
const word = (text: string, label: string) => new RegExp(`(?:^|[^a-z0-9])${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:$|[^a-z0-9])`).test(text);

/** Ids das telas internas que o pedido reserva ao dono (marca explícita no contrato também vale). */
export function ownerOnlyScreens(screens: Screen[], prompt: string): Set<string> {
  const clauses = plain(prompt).split(/[\n.;]+/).filter((c) => RESTRICT.test(c));
  const out = new Set<string>();
  for (const s of screens) {
    if (s.access !== "authenticated" || s.kind === "auth") continue;
    const label = plain(s.label).trim();
    if (s.audience === "owner" || RESTRICT.test(label) || (label.length >= 3 && clauses.some((c) => word(c, label)))) out.add(s.id);
  }
  return out;
}

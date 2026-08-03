/**
 * NEXORA — ROLE AUTHORITY: derivação de perfis baseline.
 *
 * Único lugar autorizado a decidir quais perfis existem quando a
 * arquitetura (Documento Mestre) ainda não declarou nenhum. Consumidores
 * (pipeline, blueprints) NUNCA podem declarar listas de perfis próprias.
 *
 * Ordem de autoridade:
 *   1. perfis declarados na arquitetura (MD);
 *   2. perfis declarados pelo pack de nicho (biblioteca de conhecimento);
 *   3. perfis derivados semanticamente do setor/módulos.
 */

export type RoleDerivationInput = {
  /** Perfis vindos do Documento Mestre / arquitetura. */
  declared?: string[] | null;
  /** Perfis sugeridos pelo pack de nicho. */
  packRoles?: string[] | null;
  /** Setor/nicho resolvido. */
  sector?: string | null;
  /** Módulos do produto — usados para inferir o operador. */
  modules?: string[] | null;
};

export type RoleDerivation = {
  roles: string[];
  source: "master_document" | "niche_pack" | "semantic";
  why: string;
};

const OPERATOR = "operador";
const MANAGER = "gestor";
const CONSUMER = "cliente";

function clean(list?: string[] | null): string[] {
  return Array.from(
    new Set((list ?? []).map((r) => String(r).trim()).filter((r) => r.length > 1)),
  );
}

/** Deriva os perfis oficiais do projeto. Nunca retorna lista vazia. */
export function deriveBaselineRoles(input: RoleDerivationInput): RoleDerivation {
  const declared = clean(input.declared);
  if (declared.length) {
    return { roles: declared, source: "master_document", why: "perfis declarados no Documento Mestre" };
  }

  const pack = clean(input.packRoles);
  if (pack.length) {
    return { roles: pack, source: "niche_pack", why: "perfis declarados pelo pack de nicho" };
  }

  const sector = String(input.sector ?? "").trim().toLowerCase();
  const modules = clean(input.modules);
  const anchor = sector || modules[0]?.toLowerCase() || "";
  const roles = [
    anchor ? `${MANAGER} ${anchor}`.trim() : MANAGER,
    anchor ? `${OPERATOR} ${anchor}`.trim() : OPERATOR,
    CONSUMER,
  ];
  return {
    roles,
    source: "semantic",
    why: anchor
      ? `perfis inferidos do setor/módulo "${anchor}" (gestão, operação, consumo)`
      : "perfis inferidos das camadas mínimas de operação (gestão, operação, consumo)",
  };
}

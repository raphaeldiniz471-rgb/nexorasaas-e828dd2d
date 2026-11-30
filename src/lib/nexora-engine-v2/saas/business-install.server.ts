import { businessBindings } from "./business-execution";
import type { BusinessContract } from "./business-contract";
import type { Requirements } from "../structure";

/** Called only by the existing authorized job after its schema migration has succeeded. */
export async function installBusiness(project: string, req: Requirements, contract: BusinessContract, tables: Record<string, string>) {
  const bindings = businessBindings(contract, req);
  const column = (name: string) => /^[a-z]/.test(name) ? name : `f_${name}`;
  const resolved = { ...bindings,
    relations: bindings.relations.map((r) => ({ ...r, column: column(r.field) })),
    rules: bindings.rules.map((r) => ({ ...r, column: column(r.left), right_column: r.field ? column(r.field) : null })),
  };
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { error } = await db.rpc("nx_saas_install_business", { _project: project, _bindings: resolved, _tables: tables });
  return error ? { ok: false as const, error: "Não foi possível confirmar vínculos e regras no banco." } : { ok: true as const };
}
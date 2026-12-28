import type { AppAccount } from "./accounts";

/**
 * Cria/garante as contas pedidas no prompt e grava o papel no app.
 * Conta existente: NÃO troca a senha (evita sequestro de conta alheia) — só concede o papel neste app.
 */
export async function provisionAppAccountsV2(appId: string, accounts: AppAccount[]): Promise<Array<{ email: string; role: string; status: string }>> {
  if (!accounts.length) return [];
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const res: Array<{ email: string; role: string; status: string }> = [];
  for (const a of accounts) {
    let userId: string | null = null;
    let status = "existente";
    if (a.password) {
      const { data, error } = await supabaseAdmin.auth.admin.createUser({ email: a.email, password: a.password, email_confirm: true });
      if (data?.user) { userId = data.user.id; status = "criada"; }
      else if (error && !/already|registered|exists/i.test(error.message)) { res.push({ email: a.email, role: a.role, status: "erro" }); continue; }
    }
    if (!userId) {
      const { data } = await supabaseAdmin.rpc("nx_app_user_id_by_email" as never, { _email: a.email } as never);
      userId = (data as unknown as string) ?? null;
    }
    if (!userId) { res.push({ email: a.email, role: a.role, status: "sem_senha" }); continue; }
    const { error } = await supabaseAdmin.from("nx_app_roles" as never).upsert({ app_id: appId, user_id: userId, email: a.email, role: a.role } as never, { onConflict: "app_id,user_id" } as never);
    res.push({ email: a.email, role: a.role, status: error ? "erro" : status });
  }
  return res;
}

/** Quem criou o projeto vira dono do app (idempotente; nunca rebaixa outro papel já dado). */
export async function grantCreatorOwnerV2(appId: string, userId: string): Promise<void> {
  if (!appId || !userId) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: u } = await supabaseAdmin.auth.admin.getUserById(userId);
  await supabaseAdmin.from("nx_app_roles" as never).upsert({ app_id: appId, user_id: userId, email: u?.user?.email ?? null, role: "owner" } as never, { onConflict: "app_id,user_id" } as never);
}

import { supabaseAdmin } from "@/integrations/supabase/client.server";

const OWNER_EMAIL = "raphaeldiniz471@gmail.com";

/** Mesma regra do ownerCheck: role 'owner' OU e-mail soberano do dono. */
export async function assertOwnerAccess(userId: string) {
  const { data: roleData } = await supabaseAdmin
    .from("user_roles").select("role").eq("user_id", userId).eq("role", "owner").maybeSingle();
  if (roleData) return;
  const { data: user } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (user?.user?.email === OWNER_EMAIL) return;
  throw new Error("OWNER_ONLY");
}

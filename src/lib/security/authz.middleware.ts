/**
 * NEXORA — CAMADA DE AUTORIZAÇÃO SOBERANA (server-side).
 *
 * Nunca confie em role/flag vindos do frontend: a identidade real é o token
 * validado e o papel é lido do banco (public.user_roles via has_role).
 *
 * Request → Authentication → Authorization → Ownership → Validation → Lógica
 */
import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Erro genérico: nunca revela existência do recurso nem detalhes internos. */
export function forbidden(): never {
  throw new Response("Forbidden", { status: 403 });
}

/** Erro para recurso inexistente OU sem permissão (indistinguível de propósito). */
export function notFoundOrForbidden(): never {
  throw new Response("Not Found", { status: 404 });
}

/** Exige usuário autenticado + papel administrativo (owner ou admin). */
export const requireAdminAuth = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ next, context }) => {
    const { supabase, userId } = context;
    const [owner, admin] = await Promise.all([
      supabase.rpc("has_role", { _user_id: userId, _role: "owner" }),
      supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
    ]);
    const isAdmin = owner.data === true || admin.data === true;
    if (!isAdmin) forbidden();
    return next({ context: { ...context, isAdmin: true as const } });
  });

/** Exige o dono da plataforma (role owner). */
export const requireOwnerAuth = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ next, context }) => {
    const { supabase, userId } = context;
    const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "owner" });
    if (data !== true) forbidden();
    return next({ context: { ...context, isOwner: true as const } });
  });

/**
 * Ownership real de projeto: valida no banco, com o cliente do usuário (RLS),
 * que o projeto pertence de fato ao chamador. IDs do frontend são só palpites.
 */
export async function assertProjectOwnership(
  supabase: { from: (t: string) => any },
  projectId: string,
  userId: string,
): Promise<void> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(projectId)) {
    notFoundOrForbidden();
  }
  const { data } = await supabase
    .from("ai_builder_projects")
    .select("id")
    .eq("id", projectId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!data) notFoundOrForbidden();
}

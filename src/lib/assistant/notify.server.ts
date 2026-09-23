/**
 * Notificações do Assistente — reaproveita o sistema de notificações existente
 * (`nx_ws_notifications`) e nunca cria um canal paralelo. Quando o usuário não
 * tem workspace, o registro permanece apenas na atividade (auditoria).
 */

export async function notifyAssistant(
  supabase: any,
  userId: string,
  payload: { title: string; body?: string; category?: string; link?: string },
): Promise<boolean> {
  try {
    const { data: ws } = await supabase
      .from("nx_ws_members")
      .select("workspace_id")
      .eq("user_id", userId)
      .limit(1)
      .maybeSingle();
    if (!ws?.workspace_id) return false;
    const { error } = await supabase.from("nx_ws_notifications").insert({
      workspace_id: ws.workspace_id,
      user_id: userId,
      title: payload.title.slice(0, 160),
      body: payload.body ? payload.body.slice(0, 2000) : null,
      category: payload.category ?? "assistant",
      link: payload.link ?? "/assistente",
    });
    return !error;
  } catch {
    return false;
  }
}

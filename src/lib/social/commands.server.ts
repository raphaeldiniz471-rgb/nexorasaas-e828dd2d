import { nextSocialRun, parseSocialCommand, PLATFORM_LABEL, type Platform } from "./social";

const STATUS: Record<string, string> = { published: "Publicado", failed: "Falhou", pending_manual: "Aguardando publicação manual", pending: "Pendente" };

/** Executa comandos do chat sobre automações sociais. Null quando a mensagem não é sobre isso. */
export async function handleSocialCommand(sb: any, userId: string, message: string) {
  const cmd = parseSocialCommand(message);
  if (!cmd) return null;
  const done = (reply: string) => ({ reply, intent: "automacao_social", actions: [], suggestions: ["Abrir Automações"] });
  const { data: current } = await sb.from("social_automations").select("*").eq("user_id", userId).order("updated_at", { ascending: false }).limit(1).maybeSingle();
  const { data: accounts } = await sb.from("social_accounts").select("*").eq("user_id", userId);
  const accFor = (ps: Platform[]) => (accounts ?? []).filter((a: any) => ps.includes(a.platform));
  const save = async (patch: any) => {
    const merged = { ...current, ...patch };
    const next = merged.status === "active" ? nextSocialRun(merged) : null;
    await sb.from("social_automations").update({ ...patch, next_run_at: next, updated_at: new Date().toISOString() }).eq("id", current.id).eq("user_id", userId);
    return next;
  };
  const when = (n: string | null) => (n ? new Date(n).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }) : "sem próxima execução");

  if (cmd.kind === "create") {
    const accs = accFor(cmd.platforms.length ? cmd.platforms : ["tiktok", "instagram", "kwai"]);
    const { data: creatives } = await sb.from("assistant_artifacts").select("id").eq("user_id", userId).like("mime_type", "video/%").limit(100);
    const ready = accs.length && (creatives ?? []).length;
    const row = {
      user_id: userId, name: "Conteúdo para redes sociais", account_ids: accs.map((a: any) => a.id),
      creative_ids: (creatives ?? []).map((c: any) => c.id), same_config: true, config: { shared: {} },
      frequency: cmd.frequency, weekdays: cmd.frequency === "weekly" ? [new Date().getDay()] : [], times: cmd.times,
      status: ready ? "active" : "draft",
    };
    const next = ready ? nextSocialRun(row as never) : null;
    await sb.from("social_automations").insert({ ...row, next_run_at: next });
    const missing = [!accs.length && "conectar suas contas", !(creatives ?? []).length && "escolher os vídeos"].filter(Boolean).join(" e ");
    return done(ready
      ? `Automação criada e **ativa**: ${cmd.frequency === "daily" ? "todos os dias" : "conforme combinado"} às ${cmd.times.join(", ")}. Próxima execução: ${when(next)}.`
      : `Criei a automação como rascunho às ${cmd.times.join(", ")}. Falta ${missing} em **Automações** para ativá-la.`);
  }
  if (!current) return cmd.kind === "set_time" ? null : done("Você ainda não tem automação de redes sociais. Diga, por exemplo: \"cria uma automação para postar meus vídeos todos os dias às 19h\".");

  switch (cmd.kind) {
    case "pause": await save({ status: "paused" }); return done(`Automação "${current.name}" pausada. Configurações e histórico foram mantidos.`);
    case "resume": { const n = await save({ status: "active" }); return done(`Automação reativada. Próxima execução: ${when(n)}.`); }
    case "set_time": { const n = await save({ times: cmd.times }); return done(`Horário alterado para ${cmd.times.join(", ")}. Próxima execução: ${when(n)}.`); }
    case "add_platform": {
      const add = accFor(cmd.platforms);
      const names = cmd.platforms.map((p) => PLATFORM_LABEL[p]).join(" e ");
      if (!add.length) return done(`Ainda não há conta de ${names} conectada. Conecte em **Automações → Contas** e eu adiciono.`);
      await save({ account_ids: [...new Set([...(current.account_ids ?? []), ...add.map((a: any) => a.id)])] });
      return done(`Adicionei ${add.map((a: any) => `${PLATFORM_LABEL[a.platform as Platform]} ${a.handle}`).join(", ")} à automação "${current.name}".`);
    }
    case "remove_platform": {
      const rm = new Set(accFor(cmd.platforms).map((a: any) => a.id));
      await save({ account_ids: (current.account_ids ?? []).filter((id: string) => !rm.has(id)) });
      return done(`Removi ${cmd.platforms.map((p) => PLATFORM_LABEL[p]).join(" e ")} da automação.`);
    }
    case "history": {
      const { data: runs } = await sb.from("social_publish_runs").select("*").eq("user_id", userId).eq("automation_id", current.id).order("scheduled_for", { ascending: false }).limit(12);
      if (!runs?.length) return done(`A automação "${current.name}" ainda não executou.`);
      return done(`**Histórico — ${current.name}**\n\n` + runs.map((r: any) => `- ${when(r.scheduled_for)} · ${PLATFORM_LABEL[r.platform as Platform]} ${r.handle ?? ""}: ${STATUS[r.status]}${r.error ? ` (${r.error})` : ""}`).join("\n"));
    }
  }
  return null;
}

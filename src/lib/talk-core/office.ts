/** Escritório do proprietário: mapeia fontes reais do monitor em especialistas. Puro, sem dados inventados. */
export type ModuleRow = { id: string; status: string; at: string; ms: number | null };
export type MonitorModule = { name: string; available: boolean; rows: ModuleRow[] };
export type Execution = { id: string; at: string; guardian: string; kind: string; units: number; verified: number; failed: number; ms: number };
export type AvatarState = "trabalhando" | "investigando" | "vigilante" | "indisponível" | "planejado";
export type Avatar = {
  id: string; name: string; role: string; area: string; source: string | null; hue: string;
  state: AvatarState; total: number; failures: number; running: number; lastAt: string | null; avgMs: number | null;
  recent: ModuleRow[]; collaborators: string[];
};
export const SPECIALISTS = [
  { id: "nexus", name: "Nexus", role: "Orquestração central do Assistente e da Talk", area: "Cérebro Principal", source: "Assistente e Talk", hue: "var(--primary)" },
  { id: "forge", name: "Forge", role: "Pipeline de projetos e sites", area: "Criador de Projetos", source: "Projetos e sites", hue: "var(--chart-1)" },
  { id: "atlas", name: "Atlas", role: "Compilação de código e aplicações", area: "Desenvolvimento", source: "Código e aplicações", hue: "var(--chart-2)" },
  { id: "beacon", name: "Beacon", role: "Publicações e automações sociais", area: "Marketing & Automações", source: "Automações sociais", hue: "var(--chart-3)" },
  { id: "aegis", name: "Aegis", role: "Saúde e disponibilidade dos módulos", area: "Infraestrutura & Saúde", source: "Saúde dos módulos", hue: "var(--chart-4)" },
  { id: "sentinel", name: "Sentinel", role: "Registro e resposta a incidentes", area: "Segurança & Monitoramento", source: "Incidentes", hue: "var(--destructive)" },
  { id: "flux", name: "Flux", role: "Chamadas de APIs e IA", area: "Pesquisa & Inteligência", source: "APIs e IA", hue: "var(--chart-5)" },
  { id: "canvas", name: "Canvas", role: "Design e experiência — sem telemetria própria ainda", area: "Design & UX", source: null, hue: "var(--accent)" },
] as const;
export type Pose = "testando" | "trabalhando" | "alerta" | "descansando" | "ausente";
/** Postura animada derivada só do estado real (ou de um teste em execução). */
export function poseOf(a: Pick<Avatar, "state">, testing = false): Pose {
  if (testing) return "testando";
  return a.state === "trabalhando" ? "trabalhando" : a.state === "investigando" ? "alerta"
    : a.state === "vigilante" ? "descansando" : "ausente";
}
/** Novas falhas desde a leitura anterior (base de notificações e chamadas). Urgente = segurança/saúde ou ≥3 falhas novas. */
export function newAlerts(prev: Avatar[], next: Avatar[]) {
  const before = new Map(prev.map((a) => [a.id, a.failures]));
  const list = next.filter((a) => before.has(a.id) && a.failures > (before.get(a.id) ?? 0)).map((a) => ({ id: a.id, name: a.name, area: a.area, added: a.failures - (before.get(a.id) ?? 0) }));
  return { list, urgent: list.some((x) => x.id === "sentinel" || x.id === "aegis" || x.added >= 3) };
}
export function buildOffice(modules: MonitorModule[], executions: Execution[]): Avatar[] {
  const byName = new Map(modules.map((m) => [m.name, m]));
  const failing = new Set<string>();
  const avatars = SPECIALISTS.map((s) => {
    const mod = s.source ? byName.get(s.source) : undefined;
    const rows = mod?.rows ?? [];
    const failures = rows.filter((r) => r.status === "falha").length;
    const running = rows.filter((r) => r.status === "em andamento").length;
    const timed = rows.filter((r) => r.ms !== null);
    const state: AvatarState = !s.source ? "planejado" : !mod?.available ? "indisponível"
      : failures ? "investigando" : running ? "trabalhando" : "vigilante";
    if (failures) failing.add(s.id);
    return { ...s, state, total: rows.length, failures, running, recent: rows.slice(0, 5), collaborators: [] as string[],
      lastAt: rows[0]?.at || null, avgMs: timed.length ? Math.round(timed.reduce((a, r) => a + (r.ms ?? 0), 0) / timed.length) : null };
  });
  // Colaboração só quando há evidência: Sentinel registra incidentes enquanto outro especialista tem falhas.
  const sentinel = avatars.find((a) => a.id === "sentinel")!;
  if (sentinel.total) for (const a of avatars) if (a.id !== "sentinel" && failing.has(a.id)) { a.collaborators.push("sentinel"); sentinel.collaborators.push(a.id); }
  // Nexus coordena apenas execuções supervisionadas registradas.
  if (executions.length) avatars.find((a) => a.id === "nexus")!.state = executions.some((e) => e.failed) ? "investigando" : "trabalhando";
  return avatars;
}
export function platformStatus(avatars: Avatar[]): "operacional" | "degradado" | "sem dados" {
  const observed = avatars.filter((a) => a.state !== "planejado" && a.state !== "indisponível");
  if (!observed.length) return "sem dados";
  return avatars.some((a) => a.state === "investigando" || a.state === "indisponível") ? "degradado" : "operacional";
}
const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** Responde perguntas do proprietário só com o estado observado. Rótulos: Confirmado / Recomendação. */
export function answerOwner(question: string, avatars: Avatar[]): string {
  const q = norm(question);
  const target = avatars.find((a) => q.includes(norm(a.name)) || q.includes(norm(a.area)));
  const describe = (a: Avatar) => a.state === "planejado" ? `${a.name} (${a.area}) ainda é planejado: não há telemetria conectada.`
    : a.state === "indisponível" ? `${a.name} (${a.area}): a fonte de dados não respondeu, estado desconhecido.`
    : `${a.name} (${a.area}) está ${a.state}: ${a.total} registros nas últimas 24 horas, ${a.failures} falhas, ${a.running} em andamento${a.avgMs !== null ? `, média de ${a.avgMs} milissegundos` : ""}.`;
  if (target) {
    const rec = target.failures ? ` Recomendação: revisar as ${target.failures} falhas registradas.` : "";
    return `Confirmado pelos registros: ${describe(target)}${target.collaborators.length ? ` Colaborando com ${target.collaborators.join(", ")}.` : ""}${rec}`;
  }
  const problems = avatars.filter((a) => a.state === "investigando" || a.state === "indisponível");
  const status = platformStatus(avatars);
  if (/(problema|falha|erro|incidente)/.test(q)) return problems.length ? `Confirmado: ${problems.map(describe).join(" ")}` : "Confirmado: nenhuma falha registrada nas últimas 24 horas.";
  return `Estado geral: ${status}. ${problems.length ? `Pontos de atenção: ${problems.map((a) => a.name).join(", ")}.` : "Nenhum ponto de atenção."} Pergunte por um especialista, como Forge ou Aegis.`;
}

// Panorama do dono (puro): janela no horário de Brasília, reconhecimento do pedido e textos de voz/e-mail.
// Os números vêm de linhas reais lidas no servidor; aqui nada é estimado.
export type Panorama = {
  since: string; until: string;
  visitors: number; newVisitors: number; signups: number;
  activeUsers: number; assistantTurns: number; projects: number; published: number;
  aiCalls: number; aiFailures: number;
  creditsUsed: number; creditUsers: number;
  usage: { label: string; count: number }[];
  partial: boolean;
};
export type PanoramaWindow = { since: string; until: string; label: string };

const BRT_MS = 3 * 3_600_000; // Brasília é UTC-3 o ano todo
const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// Meia-noite de Brasília do dia de `now` (ou de dias anteriores).
export function brtMidnight(now: Date, daysBack = 0): Date {
  const local = new Date(now.getTime() - BRT_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - daysBack) + BRT_MS);
}
export const brtHour = (now: Date) => new Date(now.getTime() - BRT_MS).getUTCHours();
export const brtDay = (now: Date) => new Date(now.getTime() - BRT_MS).toISOString().slice(0, 10);

// Pedido do dono por voz/texto: hoje (padrão), ontem ou últimas 24 horas.
export function panoramaWindow(text: string, now: Date): PanoramaWindow {
  const t = norm(text);
  if (/\bontem\b/.test(t)) return { since: brtMidnight(now, 1).toISOString(), until: brtMidnight(now).toISOString(), label: "ontem" };
  if (/\b24\s*(h|horas)\b/.test(t)) return { since: new Date(now.getTime() - 86_400_000).toISOString(), until: now.toISOString(), label: "nas últimas 24 horas" };
  return { since: brtMidnight(now).toISOString(), until: now.toISOString(), label: "hoje" };
}

// E-mail das 9h: da meia-noite até as 9h de Brasília. Só vale entre 9h e 11h59 (recupera uma hora perdida).
export function dailyEmailWindow(now: Date): PanoramaWindow | null {
  const h = brtHour(now);
  if (h < 9 || h > 11) return null;
  const since = brtMidnight(now);
  return { since: since.toISOString(), until: new Date(since.getTime() + 9 * 3_600_000).toISOString(), label: "da meia-noite às 9h" };
}

export function isPanoramaAsk(text: string): boolean {
  const t = norm(text);
  if (t.length > 160) return false;
  if (/\bpanorama\b/.test(t)) return true;
  if (/\b(resumo|visao|situacao|balanco|relatorio) (geral|do sistema|da plataforma|da nexora)\b/.test(t)) return true;
  if (/\bcomo (esta|anda|vai|foi) a (nexora|plataforma)\b/.test(t)) return true;
  return /\b(quant[oa]s|quem)\b.*\b(usuarios?|visitantes?|pessoas|clientes|contas?|creditos)\b.*\b(entr|us|visit|acess|cadastr|gast|consum)\w*/.test(t) && /\b(nexora|plataforma|pagina de apresentacao|site|hoje|ontem|madrugada)\b/.test(t);
}

const n = (v: number, one: string, many: string) => `${v} ${v === 1 ? one : many}`;

export function speakPanorama(p: Panorama, label: string): string {
  const quiet = !p.visitors && !p.signups && !p.activeUsers && !p.creditsUsed && !p.projects;
  if (quiet) return `Panorama da Nexora ${label}: sem movimento registrado. Nenhuma visita, cadastro ou uso até agora.`;
  const how = p.usage.slice(0, 3).map((u) => `${u.label} ${n(u.count, "vez", "vezes")}`).join(", ");
  return [
    `Panorama da Nexora ${label}.`,
    `${n(p.visitors, "pessoa passou", "pessoas passaram")} pela página de apresentação, ${p.newVisitors} pela primeira vez, e ${n(p.signups, "conta nova foi criada", "contas novas foram criadas")}.`,
    `${n(p.activeUsers, "usuário usou", "usuários usaram")} a Nexora${how ? `: ${how}` : ""}.`,
    p.creditsUsed ? `Foram gastos ${n(p.creditsUsed, "crédito", "créditos")} por ${n(p.creditUsers, "usuário", "usuários")}.` : "Nenhum crédito foi gasto.",
    p.aiFailures ? `Atenção: ${p.aiFailures} de ${p.aiCalls} chamadas de inteligência artificial falharam.` : "",
    p.partial ? "O volume passou do limite de leitura, então o uso por pessoa é parcial." : "",
  ].filter(Boolean).join(" ");
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

export function panoramaEmail(p: Panorama, day: string): { subject: string; content: string } {
  const [y, m, d] = day.split("-");
  const row = (k: string, v: string) => `<tr><td style="padding:8px 0;border-bottom:1px solid #e5e7eb">${esc(k)}</td><td style="padding:8px 0;border-bottom:1px solid #e5e7eb;text-align:right;font-weight:600">${esc(v)}</td></tr>`;
  const usage = p.usage.length
    ? `<p style="margin:20px 0 6px;font-weight:600">Como usaram</p><table style="width:100%;border-collapse:collapse">${p.usage.slice(0, 8).map((u) => row(u.label, String(u.count))).join("")}</table>`
    : `<p style="margin:20px 0 0">Nenhum uso registrado no período.</p>`;
  return {
    subject: `Panorama da Nexora — ${d}/${m}/${y}, da meia-noite às 9h`,
    content: `<h1 style="margin:0 0 6px;font-size:20px">Panorama da madrugada</h1><p style="margin:0 0 16px">${d}/${m}/${y}, da meia-noite às 9h (horário de Brasília).</p>
<table style="width:100%;border-collapse:collapse">
${row("Visitantes na página de apresentação", String(p.visitors))}
${row("Visitantes pela primeira vez", String(p.newVisitors))}
${row("Contas novas", String(p.signups))}
${row("Usuários que usaram a Nexora", String(p.activeUsers))}
${row("Conversas com o Assistente", String(p.assistantTurns))}
${row("Projetos criados (publicados)", `${p.projects} (${p.published})`)}
${row("Créditos gastos", `${p.creditsUsed} por ${n(p.creditUsers, "usuário", "usuários")}`)}
${row("Chamadas de IA (falhas)", `${p.aiCalls} (${p.aiFailures})`)}
</table>${usage}${p.partial ? `<p style="margin:16px 0 0">Aviso: o volume passou do limite de leitura; o uso por pessoa é parcial.</p>` : ""}`,
  };
}

const INTENTS: Record<string, string> = {
  conhecimento_geral: "perguntas ao Assistente", pesquisa_web: "pesquisas na internet", calcular: "cálculos", calculo_codigo: "cálculos exatos",
  analisar_imagem: "análises de imagem", consultar_conhecimento: "consultas à base", escrever_texto: "textos escritos", "site.create": "criações de projeto",
};
// Agrupa o uso real por tipo, do mais usado para o menos usado.
export function usageBreakdown(keys: string[]): { label: string; count: number }[] {
  const map = new Map<string, number>();
  for (const k of keys) { const label = INTENTS[k] ?? k.replace(/[._]/g, " "); map.set(label, (map.get(label) ?? 0) + 1); }
  return [...map].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
}

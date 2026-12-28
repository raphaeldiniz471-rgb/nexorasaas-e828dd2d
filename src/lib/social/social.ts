// Regras puras da automação de redes sociais (sem rede/banco) — testáveis.
export type Platform = "tiktok" | "instagram" | "kwai";
export const PLATFORMS: Platform[] = ["tiktok", "instagram", "kwai"];
export const PLATFORM_LABEL: Record<Platform, string> = { tiktok: "TikTok", instagram: "Instagram", kwai: "Kwai" };

/** Campos oficialmente utilizáveis em cada rede. */
export const PLATFORM_FIELDS: Record<Platform, { key: string; label: string; max: number }[]> = {
  tiktok: [
    { key: "title", label: "Título", max: 150 },
    { key: "description", label: "Descrição", max: 2200 },
    { key: "hashtags", label: "Hashtags", max: 300 },
  ],
  instagram: [
    { key: "caption", label: "Legenda", max: 2200 },
    { key: "hashtags", label: "Hashtags", max: 300 },
  ],
  kwai: [
    { key: "description", label: "Descrição", max: 1000 },
    { key: "hashtags", label: "Hashtags", max: 300 },
  ],
};

/** Como cada rede publica de fato hoje. */
export const PLATFORM_MODE: Record<Platform, { auto: boolean; note: string }> = {
  tiktok: { auto: true, note: "Publicação automática após você conectar sua conta pelo botão Conectar." },
  instagram: { auto: true, note: "Publicação automática após conectar uma conta Profissional/Criador pelo botão Conectar." },
  kwai: { auto: false, note: "O Kwai não oferece publicação oficial por integração; a Nexora deixa vídeo e texto prontos para você publicar." },
};

export type Frequency = "now" | "once" | "daily" | "weekly" | "days";
export type ScheduleInput = { frequency: Frequency; weekdays: number[]; times: string[]; run_at?: string | null; timezone?: string };

function parts(d: Date, tz: string) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return { date: `${p.year}-${p.month}-${p.day}`, weekday: wd };
}
function offsetMs(d: Date, tz: string) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - d.getTime();
}
function zoned(date: string, time: string, tz: string) {
  const guess = new Date(`${date}T${time}:00Z`);
  return new Date(guess.getTime() - offsetMs(guess, tz));
}

/** Próxima execução; null quando não há mais (uma vez já passou / imediata). */
export function nextSocialRun(s: ScheduleInput, from = new Date()): string | null {
  const tz = s.timezone || "America/Sao_Paulo";
  if (s.frequency === "now") return null;
  if (s.frequency === "once") return s.run_at && new Date(s.run_at) > from ? new Date(s.run_at).toISOString() : null;
  const times = [...new Set(s.times.filter((t) => /^\d{2}:\d{2}$/.test(t)))].sort();
  if (!times.length) return null;
  const days = s.frequency === "daily" ? [0, 1, 2, 3, 4, 5, 6] : s.weekdays;
  if (!days.length) return null;
  for (let i = 0; i < 9; i++) {
    const p = parts(new Date(from.getTime() + i * 86400000), tz);
    if (!days.includes(p.weekday)) continue;
    for (const t of times) {
      const c = zoned(p.date, t, tz);
      if (c > from) return c.toISOString();
    }
  }
  return null;
}

export function idempotencyKey(automationId: string, scheduledFor: string, accountId: string) {
  return `${automationId}:${scheduledFor}:${accountId}`;
}

export type SocialCommand =
  | { kind: "create"; times: string[]; frequency: Frequency; platforms: Platform[] }
  | { kind: "add_platform"; platforms: Platform[] }
  | { kind: "remove_platform"; platforms: Platform[] }
  | { kind: "pause" } | { kind: "resume" }
  | { kind: "set_time"; times: string[] }
  | { kind: "history" };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function findTimes(t: string): string[] {
  const out: string[] = [];
  for (const m of t.matchAll(/\b(\d{1,2})(?:[:h](\d{2}))?\s*(?:h|horas?)\b|\b(\d{1,2}):(\d{2})\b/g)) {
    const h = Number(m[1] ?? m[3]); const mi = Number(m[2] ?? m[4] ?? 0);
    if (h < 24 && mi < 60) out.push(`${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`);
  }
  return [...new Set(out)];
}
function findPlatforms(t: string): Platform[] {
  return PLATFORMS.filter((p) => t.includes(p) || (p === "instagram" && /\binsta\b/.test(t)));
}

/** Interpreta comandos sobre automações sociais. Null = não é sobre isso. */
export function parseSocialCommand(message: string): SocialCommand | null {
  const t = norm(message);
  const social = /(automac|postar|publicar|post|video|criativ|horario)/.test(t) || findPlatforms(t).length > 0;
  const aboutAutomation = /automac/.test(t) || /\bessa\b|\bdessa\b|\bnessa\b/.test(t);
  if (!social) return null;
  const platforms = findPlatforms(t);
  const times = findTimes(t);
  if (/(cri[ae]|monta|faz|quero).*(automac)/.test(t) && /(post|public|video|criativ|rede|tiktok|instagram|kwai)/.test(t)) {
    const frequency: Frequency = /semana/.test(t) ? "weekly" : /uma vez|amanha|hoje/.test(t) && !/todo/.test(t) ? "once" : "daily";
    return { kind: "create", times: times.length ? times : ["19:30"], frequency, platforms };
  }
  if (/horario/.test(t) && /(muda|altera|troca|coloca|passa)/.test(t) && times.length) return { kind: "set_time", times };
  if (!aboutAutomation && !platforms.length) return null;
  if (/\b(pausa|pause|para|desativa)\b/.test(t) && aboutAutomation) return { kind: "pause" };
  if (/\b(reativa|retoma|ativa|volta)\b/.test(t) && aboutAutomation) return { kind: "resume" };
  if (/historic/.test(t) && aboutAutomation) return { kind: "history" };
  if (/(muda|altera|troca|coloca).*(horario|hora|para)/.test(t) && times.length && aboutAutomation) return { kind: "set_time", times };
  if (platforms.length && /(remove|tira)/.test(t)) return { kind: "remove_platform", platforms };
  if (platforms.length && /(adiciona|coloca|inclui|bota|tambem)/.test(t)) return { kind: "add_platform", platforms };
  return null;
}

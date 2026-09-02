/**
 * Automation Wizard — diálogo nativo de criação de automações.
 * Faz perguntas (o quê, nome, frequência, dia, horário) e só cria ao final.
 */
import type { AssistantPlan, AssistantActionInput } from "./agent.server";

export const WIZARD_MARK = "**Nova automação**";
/** Resposta final do wizard (automação criada) — encerra o fluxo. */
const DONE_RE = /^Automação \*\*.+\*\* criada —/;


const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const TRIGGER = /(criar|cria|nova|montar|configurar|quero|fazer) (uma )?automacao|automatizar/;

const WEEKDAYS: [RegExp, number][] = [
  [/domingo/, 0], [/segunda/, 1], [/terca/, 2], [/quarta/, 3],
  [/quinta/, 4], [/sexta/, 5], [/sabado/, 6],
];

const KINDS: [RegExp, string][] = [
  [/lembr|avis|notific/, "reminder"],
  [/organiz|rotina|dia a dia|meu dia/, "daily_organization"],
  [/revis|balanc|resumo da semana/, "weekly_review"],
  [/planej|plano/, "planning"],
  [/tarefa|follow|acompanh|cobran/, "task_followup"],
];

export type Slots = {
  purpose?: string;
  action_kind?: string;
  name?: string;
  schedule_kind?: "daily" | "weekly" | "once" | "manual";
  weekday?: number;
  run_time?: string;
};

function parseTime(t: string): string | undefined {
  const m =
    t.match(/\bdas?\s+(\d{1,2})(?:\s*[:h]\s*(\d{2}))?\b/) ||
    t.match(/\b(\d{1,2})\s*[:h]\s*(\d{2})?\b/) ||
    t.match(/\bas (\d{1,2})\b/) ||
    t.match(/\b(\d{1,2}) horas\b/);
  if (!m) return undefined;
  const h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (h > 23 || min > 59) return undefined;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

function parseFreq(t: string): Slots["schedule_kind"] | undefined {
  if (/(todo dia|diar|todos os dias|diariamente)/.test(t)) return "daily";
  if (/(semanal|toda semana|toda |todas as )/.test(t) || WEEKDAYS.some(([r]) => r.test(t))) return "weekly";
  if (/(uma vez|so uma|unica vez|apenas uma)/.test(t)) return "once";
  if (/(manual|quando eu pedir|sob demanda)/.test(t)) return "manual";
  return undefined;
}

/** Extrai os dados já informados a partir das mensagens do usuário no diálogo. */
export function collectSlots(userMsgs: string[]): Slots {
  const s: Slots = {};
  for (const raw of userMsgs) {
    const t = norm(raw);
    if (!s.action_kind) {
      const k = KINDS.find(([r]) => r.test(t));
      if (k) s.action_kind = k[1];
    }
    if (!s.purpose) {
      const cleaned = raw
        .replace(/^(eu )?(quero|gostaria de|preciso|vou|pode|poderia)\s+/i, "")
        .replace(/^(criar|cria|montar|configurar|fazer|nova)\s+(uma\s+)?automa[cç][aã]o\s*(para|que|de)?\s*/i, "")
        .replace(/^automatizar\s*/i, "")
        .replace(/^(ela|ele|isso)\s+(deve|vai|precisa)\s+/i, "")
        .trim();
      // remove trechos de agendamento para checar se sobra um objetivo real
      const rest = cleaned
        .replace(/\b(de\s+)?(segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|domingo)(\s*-?\s*feira)?\b/gi, " ")
        .replace(/\b(todo dia|todos os dias|diariamente|diario|semanal|toda semana|uma vez|manual|sob demanda)\b/gi, " ")
        .replace(/\b(das?|[aà]s?|entre|e)\s*\d{1,2}(\s*[:h]\s*\d{2})?\b/gi, " ")
        .replace(/\b\d{1,2}(\s*[:h]\s*\d{2})?\s*(horas?)?\b/gi, " ")
        .replace(/[^\p{L}\s]/gu, " ")
        .trim();
      if (rest.replace(/\s+/g, " ").split(" ").filter((w) => w.length > 2).length >= 2) {
        s.purpose = cleaned;
      }
    }
    const f = parseFreq(t);
    if (f && !s.schedule_kind) s.schedule_kind = f;
    const wd = WEEKDAYS.find(([r]) => r.test(t));
    if (wd && s.weekday == null) s.weekday = wd[1];
    const tm = parseTime(t);
    if (tm && !s.run_time) s.run_time = tm;
    const nameM = raw.match(/nome[:\s]+(.{2,60})/i);
    if (nameM && !s.name) s.name = nameM[1].trim();
  }
  if (!s.action_kind && s.purpose) s.action_kind = "custom_prompt";
  if (!s.name && s.purpose) {
    s.name = s.purpose
      .split(/\s+(?:de\s+)?(?:segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|domingo|todo dia|todos os dias|diariamente|das?\s*\d|[aà]s\s*\d)/i)[0]
      .slice(0, 60)
      .replace(/[.?!,\s]+$/, "");
  }
  return s;
}

const ask = (q: string, intent = "criar_automacao"): AssistantPlan => ({
  reply: `${WIZARD_MARK}\n\n${q}`,
  intent,
  actions: [],
  suggestions: [],
  needsClarification: intent,
});

/**
 * Retorna o próximo passo do diálogo de automação, ou null se a mensagem
 * não faz parte desse fluxo.
 */
export function automationTurn(
  message: string,
  history: { role: string; content: string }[],
): AssistantPlan | null {
  const t = norm(message);
  const starting = TRIGGER.test(t);

  // janela do diálogo: mensagens do usuário desde o início do fluxo
  let start = 0;
  let hasTrigger = false;
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].role === "user" && TRIGGER.test(norm(history[i].content))) { start = i; hasTrigger = true; break; }
  }

  // fluxo já concluído (ou cancelado) depois do último gatilho → não reabrir
  const finished = history
    .slice(hasTrigger ? start : 0)
    .some((h) => h.role === "assistant" && (DONE_RE.test(h.content) || h.content.startsWith("Ok, cancelei a criação")));

  const inFlow =
    !finished &&
    history.slice(hasTrigger ? start : 0).some((h) => h.role === "assistant" && h.content.includes(WIZARD_MARK));

  if (!starting && !inFlow) return null;
  if (inFlow && /(cancelar|deixa pra la|esquece)/.test(t)) {
    return { reply: "Ok, cancelei a criação da automação.", intent: "cancelar_automacao", actions: [], suggestions: [] };
  }

  const userMsgs = (starting && !inFlow ? [] : history.slice(start).filter((h) => h.role === "user").map((h) => h.content));
  userMsgs.push(message);


  const s = collectSlots(userMsgs);

  if (!s.purpose || !s.action_kind) {
    return ask("O que essa automação deve fazer? Descreva o objetivo (ex.: lembrar de confirmar consultas, organizar meu dia, revisar a semana).");
  }
  if (!s.schedule_kind) {
    return ask(`Entendi: **${s.name}**.\n\nCom que frequência ela deve rodar? (todo dia, semanal, uma vez ou manual)`);
  }
  if (s.schedule_kind === "weekly" && s.weekday == null) {
    return ask("Em qual dia da semana ela deve rodar? (segunda a domingo)");
  }
  if (s.schedule_kind !== "manual" && !s.run_time) {
    return ask("Em que horário ela deve rodar? (ex.: 08:00)");
  }

  const action: AssistantActionInput = {
    type: "create_automation",
    name: s.name!,
    description: s.purpose,
    action_kind: s.action_kind,
    schedule_kind: s.schedule_kind,
    weekday: s.weekday ?? null,
    run_time: s.run_time ?? "08:00",
    action_payload: { prompt: s.purpose },
  };

  const when =
    s.schedule_kind === "manual"
      ? "execução manual"
      : s.schedule_kind === "weekly"
        ? `toda ${["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][s.weekday ?? 0]} às ${s.run_time}`
        : s.schedule_kind === "once"
          ? `uma vez às ${s.run_time}`
          : `todo dia às ${s.run_time}`;

  return {
    reply: `Automação **${s.name}** criada — ${when}.`,
    intent: "criar_automacao",
    actions: [action],
    suggestions: [{ label: "Ver automações", prompt: "Quais automações eu tenho ativas?" }],
  };
}

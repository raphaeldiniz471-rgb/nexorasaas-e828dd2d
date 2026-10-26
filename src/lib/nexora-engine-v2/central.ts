/** Central de Inteligência do dono (pura): calibração por nicho, abas da equipe e regras do dia. */
import { nicheOf, type NicheId } from "./niche-vocab";

export type CentralQ = { k: string; q: string; t: "num" | "text" | "yn" };
export type CentralSpec = { niche: NicheId; staff: string[]; ask: CentralQ[] };

const BASE: CentralQ[] = [
  { k: "wa", q: "WhatsApp que recebe os pedidos", t: "text" },
  { k: "radius", q: "Raio de entrega (km)", t: "num" },
];
const BY: Partial<Record<NicheId, { staff: string[]; ask: CentralQ[] }>> = {
  food: { staff: ["Pedidos", "Cozinha", "Entregas", "Caixa"], ask: [{ k: "tables", q: "Quantas mesas o salão tem? (0 se só delivery)", t: "num" }, { k: "service", q: "Cobrar taxa de serviço de 10% no salão?", t: "yn" }] },
  pharmacy: { staff: ["Pedidos", "Separação", "Entregas", "Estoque"], ask: [{ k: "rx", q: "Aceita envio de receita pelo WhatsApp?", t: "yn" }, { k: "duty", q: "Horário de plantão (ex: 23h às 07h)", t: "text" }] },
  pet: { staff: ["Pedidos", "Separação", "Entregas", "Estoque"], ask: [{ k: "grooming", q: "Faz banho e tosa?", t: "yn" }] },
  drinks: { staff: ["Pedidos", "Separação", "Entregas", "Estoque"], ask: [{ k: "ice", q: "Vende gelo junto?", t: "yn" }] },
  flowers: { staff: ["Pedidos", "Montagem", "Entregas"], ask: [{ k: "card", q: "Inclui cartão com mensagem?", t: "yn" }] },
  gas: { staff: ["Pedidos", "Entregas", "Estoque"], ask: [{ k: "swap", q: "Exige casco para troca?", t: "yn" }] },
};

export function centralSpec(prompt: string): CentralSpec {
  const niche = nicheOf(prompt);
  const n = BY[niche] ?? { staff: ["Pedidos", "Separação", "Entregas"], ask: [] };
  return { niche, staff: n.staff, ask: [...n.ask, ...BASE] };
}

export type CentralState = { ans: Record<string, string>; peak: boolean; paused: string[] };

/** Perguntas que o dono ainda não respondeu — a Central só pergunta o que falta. */
export function pendingQuestions(spec: CentralSpec, st: CentralState): CentralQ[] {
  return spec.ask.filter((q) => !String(st.ans?.[q.k] ?? "").trim());
}

/** Janela de entrega efetiva: modo pico soma 15 min. */
export function effectiveEta(eta: { min: number; max: number }, peak: boolean): { min: number; max: number } {
  return peak ? { min: eta.min + 15, max: eta.max + 15 } : eta;
}

export function isPaused(st: CentralState, name: string): boolean {
  return (st.paused ?? []).includes(name);
}

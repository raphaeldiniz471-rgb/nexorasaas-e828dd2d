/**
 * Nexora Talk Core — camada pura que finaliza cada turno de voz.
 * Garante: fala limpa (sem markdown/links), tamanho falável, status real das
 * ações (intenção ≠ execução confirmada) e explicação honesta quando a IA
 * está indisponível, em vez de uma resposta genérica.
 */
import type { AiHealth } from "./gateway-health";

export type ActionStage = "intent" | "planned" | "attempted" | "confirmed" | "verified";
export type ExecutedLike = { type?: string; ok: boolean; error?: string | null; verified?: boolean; label?: string };

export function actionStage(a: ExecutedLike): ActionStage {
  if (!a.ok) return "attempted";
  return a.verified ? "verified" : "confirmed";
}

const MAX_SENTENCES = 4;
const MAX_CHARS = 520;

/** Texto pronto para síntese de voz. */
export function toSpeech(text: string): string {
  let t = String(text ?? "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/^>\s?/gm, "")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/^\s*\d+[.)]\s+/gm, "")
    .replace(/[*_`~|]/g, "")
    .replace(/\s*\n+\s*/g, ". ")
    .replace(/\.\s*\./g, ".")
    .replace(/\s{2,}/g, " ")
    .trim();
  const sentences = t.match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? [];
  let out = "";
  for (const s of sentences.slice(0, MAX_SENTENCES)) {
    if (out && (out + " " + s).length > MAX_CHARS) break;
    out = out ? `${out} ${s}` : s;
  }
  t = out || t.slice(0, MAX_CHARS);
  return t.length > MAX_CHARS ? t.slice(0, MAX_CHARS).replace(/\s+\S*$/, "") + "." : t;
}

const UNAVAILABLE_NO_CREDITS =
  "Minha inteligência de respostas abertas está sem créditos agora, então não consigo responder isso com segurança. Ainda faço saudações, contas, tarefas e lembretes.";
const UNAVAILABLE_ERROR =
  "Não consegui acessar minha inteligência de respostas agora. Tente de novo em instantes.";

export type VoiceTurnInput = {
  reply: string;
  intent: string;
  executed: ExecutedLike[];
  aiHealth: AiHealth;
};

export type VoiceTurnOutput = { speech: string; reason: "answer" | "ai_no_credits" | "ai_error"; stages: ActionStage[] };

export function finalizeVoiceTurn(i: VoiceTurnInput): VoiceTurnOutput {
  const stages = i.executed.map(actionStage);
  if (i.intent === "sem_resposta" && i.aiHealth !== "ok") {
    return {
      speech: i.aiHealth === "no_credits" ? UNAVAILABLE_NO_CREDITS : UNAVAILABLE_ERROR,
      reason: i.aiHealth === "no_credits" ? "ai_no_credits" : "ai_error",
      stages,
    };
  }
  let speech = toSpeech(i.reply);
  const failedActs = i.executed.filter((a) => !a.ok);
  if (failedActs.length) speech += " " + recoveryLine(failedActs[0]!);
  return { speech, reason: "answer", stages };
}

/** Falha vira conversa: diz o que não deu certo e oferece 2 caminhos. */
export function recoveryLine(a: ExecutedLike): string {
  const what = (a.label ?? "concluir essa ação").replace(/^(Criou|Criar)\s*/i, "criar ").trim();
  const why = a.error && a.error.length < 80 && !/[{}<>]/.test(a.error) ? ` (${a.error.toLowerCase()})` : "";
  return `Olha, não consegui ${what}${why}. Posso tentar de novo agora, ou você prefere me passar mais detalhes?`;
}

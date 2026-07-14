import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { aiGateway } from "@/lib/ai/gateway.server";
import { runWithQualityGate, evaluateChatbotResponse, QualityGateFailure, logQualityFallback } from "@/lib/quality-gate.server";
import { NEXORA_KB } from "./nexora-knowledge";

const MessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().max(4000),
});

const KbItem = z.object({
  title: z.string().max(200),
  type: z.string().max(60).optional(),
  content: z.string().max(4000).optional(),
  keywords: z.string().max(400).optional(),
});

const CfgSchema = z.object({
  displayName: z.string().max(80).default("Assistente Nexora"),
  personality: z.string().max(200).optional(),
  tone: z.string().max(80).optional(),
  goal: z.string().max(400).optional(),
  commStyle: z.string().max(200).optional(),
  language: z.string().max(20).optional(),
  emojisAllowed: z.boolean().optional(),
  slangAllowed: z.boolean().optional(),
  maxLength: z.number().int().min(0).max(4000).optional(),
  transferHuman: z.boolean().optional(),
  hours: z.string().max(200).optional(),
  kb: z.array(KbItem).max(200).optional(),
});

const Input = z.object({
  message: z.string().min(1).max(2000),
  history: z.array(MessageSchema).max(20).default([]),
  cfg: CfgSchema,
});

function buildKnowledgeSnippet(cfgKb: z.infer<typeof KbItem>[] | undefined): string {
  const owner = (cfgKb ?? [])
    .filter((k) => k.title && (k.content || k.keywords))
    .slice(0, 30)
    .map((k) => `• ${k.title}${k.content ? `: ${k.content}` : ""}`)
    .join("\n");
  const official = NEXORA_KB.slice(0, 40)
    .map((k) => `• ${k.title}: ${k.content}`)
    .join("\n");
  return [
    owner ? `Base do owner:\n${owner}` : "",
    `Base oficial Nexora:\n${official}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export const nxChatbotSmartReply = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");
    const gateway = createLovableAiGatewayProvider(key);

    const { cfg, history, message } = data;
    const kb = buildKnowledgeSnippet(cfg.kb);

    const system = [
      `Você é ${cfg.displayName}, assistente oficial da plataforma Nexora.`,
      cfg.personality ? `Personalidade: ${cfg.personality}.` : "",
      cfg.tone ? `Tom: ${cfg.tone}.` : "",
      cfg.commStyle ? `Estilo de comunicação: ${cfg.commStyle}.` : "",
      cfg.goal ? `Objetivo: ${cfg.goal}.` : "",
      `Idioma: ${cfg.language || "português brasileiro"}.`,
      `Regras de resposta:`,
      `- Responda SEMPRE com educação, profissionalismo e clareza.`,
      `- Foque em ajudar o cliente, mesmo quando a pergunta não está na base.`,
      `- Use no máximo ${cfg.maxLength && cfg.maxLength > 0 ? Math.min(cfg.maxLength, 800) : 600} caracteres.`,
      `- ${cfg.emojisAllowed ? "Emojis são permitidos, com moderação." : "Não use emojis."}`,
      `- ${cfg.slangAllowed ? "Linguagem informal é permitida." : "Evite gírias."}`,
      `- Nunca invente recursos que não existam na Nexora.`,
      `- Se a dúvida for sobre cobrança sensível ou algo fora do seu alcance, ofereça ${cfg.transferHuman ? "transferir para um atendente humano" : "registrar a solicitação para retorno posterior"}.`,
      cfg.hours ? `- Horário de atendimento humano: ${cfg.hours}.` : "",
      `- Se o cliente cumprimentar, retribua brevemente e pergunte como pode ajudar.`,
      `- Se realmente não souber responder algo específico, seja honesto e ofereça caminhos.`,
      ``,
      `Base de conhecimento (use como fonte principal quando útil):`,
      kb,
    ]
      .filter(Boolean)
      .join("\n");

    const transcript = history
      .slice(-10)
      .map((m) => `${m.role === "user" ? "Cliente" : cfg.displayName}: ${m.content}`)
      .join("\n");

    const prompt = [
      transcript ? `Histórico da conversa:\n${transcript}` : "",
      `Mensagem atual do cliente: "${message}"`,
      `\nResponda agora, de forma útil e profissional.`,
    ]
      .filter(Boolean)
      .join("\n\n");

    try {
      const { text } = await generateText({
        model: gateway("google/gemini-3-flash-preview"),
        system,
        prompt,
      });
      const reply = (text || "").trim();
      if (!reply) {
        return {
          text: `Desculpe, não consegui formular uma resposta agora. Pode reformular sua pergunta? Se preferir, ${cfg.transferHuman ? "posso te transferir para um atendente humano" : "registro sua solicitação para retorno"}.`,
        };
      }
      const max = cfg.maxLength && cfg.maxLength > 0 ? cfg.maxLength : 0;
      return { text: max > 0 && reply.length > max ? reply.slice(0, max - 1) + "…" : reply };
    } catch (err) {
      console.error("[nxChatbotSmartReply] error", err);
      return {
        text: `Estou com uma instabilidade momentânea para consultar minha base agora. Pode tentar reformular a pergunta em instantes? Se preferir, ${cfg.transferHuman ? "posso encaminhar para um atendente humano" : "registro sua dúvida para retorno"}.`,
      };
    }
  });

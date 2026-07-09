import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { aiGateway } from "@/lib/ai/gateway.server";

const MsgSchema = z.object({ role: z.enum(["user", "assistant"]), content: z.string() });

const InputSchema = z.object({
  message: z.string().min(1).max(4000),
  history: z.array(MsgSchema).max(20).default([]),
  config: z.object({
    displayName: z.string().default("Assistente Nexora"),
    personality: z.string().default("Profissional"),
    tone: z.string().default("Profissional e amigável"),
    goal: z.string().default(""),
    commStyle: z.string().default("Educado"),
    greeting: z.string().default(""),
    language: z.string().default("pt-BR"),
    bannedWords: z.string().default(""),
    requiredWords: z.string().default(""),
    emojisAllowed: z.boolean().default(true),
    slangAllowed: z.boolean().default(false),
    maxLength: z.number().default(500),
    creativity: z.number().default(60),
    precision: z.number().default(80),
    rules: z.array(z.object({ name: z.string(), active: z.boolean(), priority: z.string().optional() })).default([]),
  }),
});

export const simulateChatbot = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) => InputSchema.parse(d))
  .handler(async ({ data, context }) => {
    const c = data.config;
    const rules = c.rules.filter((r) => r.active).map((r) => `- ${r.name}${r.priority ? ` (prioridade: ${r.priority})` : ""}`).join("\n");
    const system = [
      `Você é ${c.displayName}, um chatbot de atendimento.`,
      `Personalidade: ${c.personality}. Tom: ${c.tone}. Estilo: ${c.commStyle}.`,
      c.goal ? `Objetivo: ${c.goal}.` : "",
      `Idioma: ${c.language}.`,
      `Emojis ${c.emojisAllowed ? "permitidos com moderação" : "proibidos"}. Gírias ${c.slangAllowed ? "permitidas" : "proibidas"}.`,
      `Resposta máx ~${c.maxLength} caracteres.`,
      c.bannedWords ? `NUNCA use estas palavras: ${c.bannedWords}.` : "",
      c.requiredWords ? `Sempre que apropriado mencione: ${c.requiredWords}.` : "",
      rules ? `Regras de negócio ativas:\n${rules}` : "",
    ].filter(Boolean).join("\n");

    const messages = [
      { role: "system" as const, content: system },
      ...data.history.map((m) => ({ role: m.role, content: m.content })),
      { role: "user" as const, content: data.message },
    ];

    const temp = Math.max(0.1, Math.min(1, c.creativity / 100));
    const { text } = await aiGateway.generate({
      userId: context.userId,
      taskType: "simple",
      request: { messages, temperature: temp } as Parameters<typeof aiGateway.generate>[0]["request"],
    });
    return { reply: text };
  });

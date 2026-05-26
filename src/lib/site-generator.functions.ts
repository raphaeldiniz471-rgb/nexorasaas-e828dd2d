import { createServerFn } from "@tanstack/react-start";
import { generateText, Output } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";

const SiteSchema = z.object({
  brand: z.string(),
  tagline: z.string(),
  palette: z.object({
    bg: z.string().describe("hex dark background"),
    surface: z.string().describe("hex elevated surface"),
    text: z.string().describe("hex primary text"),
    muted: z.string().describe("hex muted text"),
    accent: z.string().describe("hex vibrant accent"),
    accent2: z.string().describe("hex second accent for gradients"),
  }),
  font: z.string().describe("Inter | Manrope | Plus Jakarta Sans | Space Grotesk | Sora"),
  hero: z.object({
    eyebrow: z.string(),
    headline: z.string(),
    sub: z.string(),
    ctaPrimary: z.string(),
    ctaSecondary: z.string(),
  }),
  features: z.array(z.object({ title: z.string(), desc: z.string(), icon: z.string().describe("1 emoji") })).min(4).max(8),
  stats: z.array(z.object({ value: z.string(), label: z.string() })).min(2).max(4),
  testimonials: z.array(z.object({ quote: z.string(), name: z.string(), role: z.string() })).min(2).max(4),
  pricing: z.array(z.object({ name: z.string(), price: z.string(), features: z.array(z.string()).min(2).max(6), highlight: z.boolean() })).min(2).max(4),
  faq: z.array(z.object({ q: z.string(), a: z.string() })).min(3).max(6),
  cta: z.object({ headline: z.string(), sub: z.string(), button: z.string() }),
  footer: z.string(),
});

export type SiteSpec = z.infer<typeof SiteSchema>;

export const generateSite = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ prompt: z.string().min(3).max(500) }).parse(d))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("LOVABLE_API_KEY missing");

    const gateway = createLovableAiGatewayProvider(key);
    const { output } = await generateText({
      model: gateway("google/gemini-3-flash-preview"),
      output: Output.object({ schema: SiteSchema }),
      system:
        "Você é um designer sênior + copywriter de classe mundial. Crie sites premium estilo Apple, Linear, Stripe, Vercel. " +
        "Copywriting em PORTUGUÊS, forte, direto, sem clichês de IA ('revolucionário', 'inovador', 'descubra o poder'). " +
        "Paletas dark mode sofisticadas com 1 cor accent vibrante. Headlines curtas (max 8 palavras). " +
        "Features focadas em benefícios reais do nicho. Preços coerentes com o mercado brasileiro em R$.",
      prompt: `Gere a especificação completa do site para: "${data.prompt}". Tom premium, autoridade, conversão. Use vocabulário específico do nicho.`,
    });

    return output as SiteSpec;
  });

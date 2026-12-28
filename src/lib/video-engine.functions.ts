import { createServerFn } from "@tanstack/react-start";
import { Output } from "ai";
import { z } from "zod";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { aiGateway } from "./ai/gateway.server";
import { runWithQualityGate, QualityGateFailure, evaluateVideoSpec, logQualityFallback } from "./quality-gate.server";
import { TASTE_SKILLS_CREATIVE_DIRECTIVE } from "./taste-skills";

/**
 * Video Generation Engine — módulo nativo do Cérebro do Criador de Criativos.
 *
 * Motor oficial: `npx create-video@latest` (Remotion). Este serviço produz a
 * SPEC completa de composição (roteiro, cenas, timeline, animações, transições,
 * legendas, CTA, formato) pronta para ser renderizada por um projeto Remotion
 * gerado via create-video. O cérebro decide TUDO automaticamente — duração,
 * ritmo, transições, textos, timing, enquadramento, resolução e proporção —
 * sem perguntar ao usuário qual motor usar.
 */

const AspectSchema = z.enum(["9:16", "16:9", "1:1", "4:5"]);
const VideoKindSchema = z.enum([
  "tiktok", "reels", "shorts", "stories", "ads",
  "landing", "saas-demo", "apresentacao", "motion",
  "institucional", "ugc", "vsl", "conversao",
]);

const SceneSchema = z.object({
  index: z.number().int().min(0),
  durationSec: z.number().min(0.5).max(20),
  visual: z.string(),
  narration: z.string(),
  onScreenText: z.string(),
  animation: z.string(),
  transitionIn: z.string(),
  transitionOut: z.string(),
  effects: z.array(z.string()),
  captions: z.array(z.object({
    start: z.number().min(0),
    end: z.number().min(0),
    text: z.string(),
  })),
});

const VideoSpecSchema = z.object({
  engine: z.literal("create-video"),
  renderer: z.literal("remotion"),
  kind: VideoKindSchema,
  aspect: AspectSchema,
  resolution: z.literal("2160p"),
  fps: z.number().int().min(24).max(60),
  totalDurationSec: z.number().min(3).max(120),
  hook: z.string(),
  bigIdea: z.string(),
  audience: z.string(),
  angle: z.string(),
  copy: z.object({
    title: z.string(),
    caption: z.string(),
    hashtags: z.array(z.string()),
  }),
  cta: z.object({
    text: z.string(),
    placement: z.enum(["start", "middle", "end", "sticky"]),
    style: z.string(),
  }),
  timeline: z.array(z.object({
    at: z.number().min(0),
    action: z.string(),
  })),
  scenes: z.array(SceneSchema).min(2).max(10),
  motion: z.object({
    pace: z.enum(["slow", "medium", "fast", "hyper"]),
    transitionSpeed: z.enum(["soft", "snappy", "cut"]),
    textSize: z.enum(["s", "m", "l", "xl"]),
    animationStyle: z.string(),
    framing: z.string(),
  }),
  createVideoCommand: z.string(),
});

export type NexoraVideoSpec = z.infer<typeof VideoSpecSchema>;

export const generateVideoSpec = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({
      prompt: z.string().min(3).max(4000),
      kind: VideoKindSchema.optional(),
      aspect: AspectSchema.optional(),
      product: z.string().optional(),
      audience: z.string().optional(),
      tone: z.string().optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context;
    const { data: adminRole } = await supabase
      .from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
    const unlimited =
      adminRole?.role === "admin" ||
      String(claims?.email ?? "").toLowerCase() === "raphaeldiniz471@gmail.com";
    // CREDIT ENGINE CENTRAL
    const { OPERATION } = await import("@/lib/credit-engine/policy");
    const { reserveCredits, confirmCredits, buildIdempotencyKey } = await import(
      "@/lib/credit-engine/engine.server"
    );
    const videoReservation = await reserveCredits({
      userId,
      operation: OPERATION.TEXT_SMALL_EDIT,
      idempotencyKey: buildIdempotencyKey(["video-spec", userId, Date.now()]),
      correlationId: `video-spec:${userId}:${Date.now()}`,
      metadata: { surface: "video-engine" },
    });
    if (!videoReservation.ok) throw new Error(videoReservation.message);
    await confirmCredits(videoReservation.operationId);

    const prompt = `Você é o Video Generation Engine do Cérebro do Criador de Criativos da Nexora.
Motor oficial de composição e renderização: npx create-video@latest (Remotion).
Você decide TUDO automaticamente — duração, ritmo, transições, tamanho de texto,
timing de legendas, posicionamento de CTA, enquadramento, resolução e proporção.
Nunca peça confirmação. Nunca ofereça alternativas de motor.

BRIEFING DO USUÁRIO:
${data.prompt}

${data.product ? `Produto/oferta: ${data.product}` : ""}
${data.audience ? `Público: ${data.audience}` : ""}
${data.tone ? `Tom: ${data.tone}` : ""}
${data.kind ? `Tipo solicitado: ${data.kind}` : "Tipo: decidir automaticamente"}
${data.aspect ? `Proporção: ${data.aspect}` : "Proporção: decidir automaticamente"}

Regras de decisão:
- TikTok/Reels/Shorts/Stories/UGC → 9:16, 15–30s, ritmo fast/hyper.
- Ads de conversão → 9:16 ou 1:1, 15–45s, hook nos primeiros 2s.
- VSL → 16:9 ou 9:16, 45–90s, storytelling.
- Landing/SaaS demo/Institucional/Apresentação → 16:9, 20–60s, ritmo medium.
- Motion graphics → 1:1 ou 16:9, 10–20s, animação forte.
- fps padrão: 30. Resolução OBRIGATÓRIA: 2160p (4K Ultra HD, 3840x2160). Se o motor não entregar 4K nativo, aplicar upscale para 4K antes da entrega. Aparência cinematográfica, texturas realistas, color grading premium, movimento de câmera natural — nível Apple/Nike/Netflix. Proibido aspecto de IA barata ou baixa resolução.
- 3 a 8 cenas. Legendas SEMPRE (auto-caption por cena, 1–4 palavras por bloco).
- CTA final obrigatório, com uma prévia sticky quando o vídeo passar de 20s.
- transitionIn/Out: nomes válidos (fade, slide-left, slide-right, wipe, zoom-in, clock-wipe, flip, cut).
- animation: descreva o motion (ex.: "spring-in bounce", "kinetic-typography", "parallax", "mask-reveal").
- effects: lista curta (glow, grain, chromatic, blur, particles, light-leak, etc.).
- createVideoCommand: sempre "npx create-video@latest nexora-video --template remotion --yes".
${TASTE_SKILLS_CREATIVE_DIRECTIVE}`;

    const startedAt = Date.now();
    try {
      const gate = await runWithQualityGate<NexoraVideoSpec>({
        flow: "video-engine",
        userId,
        minScore: 70,
        maxAttempts: 2,
        meta: { kind: data.kind, aspect: data.aspect },
        generate: async (attempt, previous) => {
          const reinforcement = previous
            ? `\n\n⚠ QUALITY GATE — tentativa ${attempt}. Reprovado (score ${previous.report.score}). Corrigir: ${previous.report.issues.map((i) => i.message).slice(0, 6).join("; ")}.`
            : "";
          const { output } = await aiGateway.generate({
            userId,
            taskType: "medium",
            ruleCategory: "brain:creatives",
            costCredits: unlimited ? 0 : 2,
            request: {
              output: Output.object({ schema: VideoSpecSchema }),
              prompt: prompt + reinforcement,
            } as Parameters<typeof aiGateway.generate>[0]["request"],
          });
          return output as NexoraVideoSpec;
        },
        evaluate: (spec) => evaluateVideoSpec(spec, { requireCta: true }),
      });
      return gate.output;
    } catch (err) {
      if (err instanceof QualityGateFailure) {
        await logQualityFallback({
          flow: "video-engine",
          userId,
          reason: "quality-gate-failed",
          attempts: err.attempts,
          score: err.report.score,
          issues: err.report.issues,
          startedAt,
          meta: { kind: data.kind, aspect: data.aspect },
        });
      }
      throw err;
    }
  });

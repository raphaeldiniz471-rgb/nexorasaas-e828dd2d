import { createServerFn } from "@tanstack/react-start";
import { Output } from "ai";
import { z } from "zod";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { aiGateway } from "./ai/gateway.server";
import { TASTE_SKILLS_CREATIVE_DIRECTIVE } from "./taste-skills";
import { runWithQualityGate, evaluateCreatives, QualityGateFailure, buildSemanticRetryDirective } from "./quality-gate.server";

const CreativeSchema = z.object({
  platform: z.enum(["tiktok", "instagram"]),
  format: z.string(),
  hook: z.string(),
  script: z.array(z.object({ scene: z.string(), narration: z.string(), onScreenText: z.string() })),
  caption: z.string(),
  cta: z.string(),
  hashtags: z.array(z.string()),
});

const OutputSchema = z.object({
  bigIdea: z.string(),
  audience: z.string(),
  angle: z.string(),
  creatives: z.array(CreativeSchema),
});

export const generateCreatives = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        product: z.string().min(3).max(2000),
        platforms: z.array(z.enum(["tiktok", "instagram"])).min(1),
        tone: z.string().optional(),
        variations: z.number().int().min(1).max(6).default(3),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context;
    const { data: adminRole } = await supabase
      .from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
    const unlimited =
      adminRole?.role === "admin" ||
      String(claims?.email ?? "").toLowerCase() === "raphaeldiniz471@gmail.com";
    // CREDIT ENGINE CENTRAL — reserva antes de qualquer processamento de IA.
    const { OPERATION } = await import("@/lib/credit-engine/policy");
    const { reserveCredits, buildIdempotencyKey } = await import("@/lib/credit-engine/engine.server");
    const creativesReservation = await reserveCredits({
      userId,
      operation: OPERATION.AI_QUESTION,
      idempotencyKey: buildIdempotencyKey(["creatives", userId, Date.now()]),
      correlationId: `creatives:${userId}:${Date.now()}`,
      metadata: { surface: "creatives" },
    });
    if (!creativesReservation.ok) throw new Error(creativesReservation.message);
    const creativesOperationId = creativesReservation.operationId;

    const prompt = `Você é o Cérebro de Criativos da Nexora — diretor criativo sênior especialista em ads de alta conversão para TikTok e Instagram (Reels/Stories/Feed).

PRODUTO/OFERTA:
${data.product}

PLATAFORMAS: ${data.platforms.join(", ")}
TOM: ${data.tone || "moderno, direto, persuasivo"}
VARIAÇÕES POR PLATAFORMA: ${data.variations}

Crie ${data.variations} criativos COMPLETOS para CADA plataforma solicitada. Cada criativo deve conter:
- platform: "tiktok" ou "instagram"
- format: ex. "Reel 9:16 / 15s", "Stories 9:16 / 7s", "TikTok orgânico 9:16 / 20s", "Feed 4:5 estático"
- hook: gancho dos primeiros 3 segundos (PT-BR, viral, padrão de interrupção, sem clickbait barato)
- script: roteiro cena a cena (3 a 6 cenas) com {scene: descrição visual, narration: fala do narrador, onScreenText: texto na tela}
- caption: legenda completa pronta para postar (PT-BR, com quebras de linha, emojis sutis)
- cta: 1 CTA forte e específico
- hashtags: 5-10 hashtags estratégicas (sem # no início, só a palavra)

Também devolva:
- bigIdea: conceito-mãe da campanha em 1 frase
- audience: público-alvo em 1 frase
- angle: ângulo de copywriting principal (dor, desejo, prova social, autoridade, etc.)

Regras: sem clichês de IA, sem "imagine que…", sem "no mundo atual…". Linguagem brasileira real. Hooks específicos ao produto. Diferencie cada variação por ângulo (não repita ideia).
${TASTE_SKILLS_CREATIVE_DIRECTIVE}`;

    try {
      const gate = await runWithQualityGate<z.infer<typeof OutputSchema>>({
        flow: "creatives",
        userId,
        minScore: 70,
        maxAttempts: 2,
        meta: { platforms: data.platforms, variations: data.variations },
        semantic: {
          brain: "creative-creator",
          objective: (data.product ?? "").slice(0, 800),
          serialize: (o) => {
            const out = o as z.infer<typeof OutputSchema>;
            const cs = (out.creatives ?? []).slice(0, 6)
              .map((c, i) => `#${i + 1} [${c.platform}/${c.format}] hook="${c.hook}" cta="${c.cta}" caption="${(c.caption ?? "").slice(0, 120)}"`).join("\n");
            return `bigIdea=${out.bigIdea ?? ""}\naudience=${out.audience ?? ""}\nangle=${out.angle ?? ""}\ncreatives=\n${cs}`;
          },
        },
        generate: async (attempt, previous) => {
          const semDir = previous?.semantic ? "\n\n" + buildSemanticRetryDirective(previous.semantic) : "";
          const reinforcement =
            previous
              ? `\n\nATENÇÃO: geração anterior REPROVADA (score ${previous.report.score}). Corrija: ${previous.report.issues.map((i) => i.message).join("; ")}.${semDir}`
              : "";
          const { output } = await aiGateway.generate({
            userId,
            taskType: "medium",
            ruleCategory: "brain:creatives",
            brainName: "creative_creator",
            flow: "creative_generation",
            useMemory: true,
            costCredits: unlimited ? 0 : attempt === 1 ? 1 : 0,
            request: {
              output: Output.object({ schema: OutputSchema }),
              prompt: prompt + reinforcement,
            } as Parameters<typeof aiGateway.generate>[0]["request"],
          });
          return output as z.infer<typeof OutputSchema>;
        },
        evaluate: (o) => evaluateCreatives(o, { platforms: data.platforms, variations: data.variations }),
      });

      return {
        ...gate.output,
        qualityStatus: "passed" as const,
        quality: { score: gate.report.score, attempts: gate.attempts, durationMs: gate.durationMs },
      };
    } catch (err) {
      if (err instanceof QualityGateFailure) {
        // Falha controlada: nunca entregar criativos reprovados.
        // Estorna o crédito consumido para não penalizar o usuário.
        {
          try {
            const { releaseCredits } = await import("@/lib/credit-engine/engine.server");
            await releaseCredits(creativesOperationId, "quality_gate_rejected");
          } catch (e) {
            console.warn("[creatives][refund] falhou", (e as Error)?.message);
          }
        }
        throw new Error(
          `NEXORA_QUALITY_GATE_FAILED: não foi possível gerar criativos com qualidade suficiente (score ${err.report.score}, ${err.attempts} tentativas). Ajuste o briefing e tente novamente.`,
        );
      }
      throw err;
    }
  });

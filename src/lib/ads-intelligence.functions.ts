import { createServerFn } from "@tanstack/react-start";
import { Output } from "ai";
import { z } from "zod";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { aiGateway } from "./ai/gateway.server";


export const adsConsult = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({
      question: z.string().min(2).max(2000),
      context: z.string().max(8000).optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context;
    const { data: adminRole } = await supabase
      .from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
    const unlimited =
      adminRole?.role === "admin" ||
      String(claims?.email ?? "").toLowerCase() === "raphaeldiniz471@gmail.com";
    if (!unlimited) {
      await supabase.rpc("nexora_consume_credits", {
        _user_id: userId, _amount: 1, _kind: "ads_consult",
        _description: "Consulta IA tráfego",
        _project_id: undefined as unknown as string,
      });
    }

    const prompt = `Você é o Consultor de Tráfego Nexora — especialista sênior em Meta Ads, Google Ads, CRO e copy.
${data.context ? `CONTEXTO DA CONTA:\n${data.context}\n` : ""}
PERGUNTA: ${data.question}

Responda em PT-BR de forma direta, prática e acionável. Use bullets quando ajudar. Sem rodeios, sem clichês de IA.`;

    const { output } = await aiGateway.generate({
      userId,
      taskType: "medium",
      costCredits: unlimited ? 0 : 1,
      request: {
        output: Output.object({ schema: z.object({ answer: z.string() }) }),
        prompt,
      } as Parameters<typeof aiGateway.generate>[0]["request"],
    });

    return output as { answer: string };
  });

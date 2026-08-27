/**
 * NEXORA V40 — tradução do contexto semântico em diretiva de geração.
 *
 * O gerador deixa de receber "um texto" e passa a receber informação
 * classificada por função. A diretiva NUNCA contém raciocínio interno —
 * apenas classificação factual e regras de execução.
 */
import type { SemanticContext } from "./types";

export function buildSemanticDirective(ctx: SemanticContext): string {
  const L: string[] = [];
  L.push("\n\n═══ CONTEXTO SEMÂNTICO (V40 — PROMPT INTELLIGENCE) ═══");
  L.push(
    "Este bloco é a interpretação estruturada do pedido. Fatos têm prioridade sobre inferências; restrições têm prioridade máxima.",
  );

  // 1. Identidade — nunca vira copy descritiva.
  if (ctx.brand.value) {
    L.push(`IDENTIDADE: brand_name = "${ctx.brand.value}" (fonte: ${ctx.brand.source}). É nome próprio: use como marca no logo, título e rodapé; nunca traduza nem transforme em slogan.`);
  } else {
    L.push("IDENTIDADE: brand_name = unknown. Use o nome do projeto como marca; não invente nome fantasia adicional.");
  }
  if (ctx.business.value) L.push(`NEGÓCIO: ${ctx.business.value}`);
  if (ctx.audience.value) L.push(`PÚBLICO (${ctx.audience.source}): ${ctx.audience.value}`);
  if (ctx.positioning.value) L.push(`POSICIONAMENTO (${ctx.positioning.source}): ${ctx.positioning.value}`);
  if (ctx.tone.value) L.push(`TOM: ${ctx.tone.value}`);
  if (ctx.location.value) L.push(`LOCALIZAÇÃO: ${ctx.location.value}`);
  if (ctx.conversionGoal.value) L.push(`OBJETIVO DE CONVERSÃO: ${ctx.conversionGoal.value}`);

  // 2. Fatos.
  if (ctx.facts.length) {
    L.push(`FATOS EXPLÍCITOS (obrigatórios no HTML, sem alteração de sentido):\n${ctx.facts.map((f) => `- ${f.key}: ${f.value}`).join("\n")}`);
  }
  if (ctx.services.length) L.push(`SERVIÇOS: ${ctx.services.join(", ")}`);
  if (ctx.products.length) L.push(`PRODUTOS: ${ctx.products.join(", ")}`);
  if (ctx.features.length) L.push(`FUNCIONALIDADES PEDIDAS: ${ctx.features.join(", ")}`);
  if (ctx.differentials.length) L.push(`DIFERENCIAIS: ${ctx.differentials.join(", ")}`);

  // 3. Intenções.
  if (ctx.intent.length) {
    L.push(`INTENÇÕES DO USUÁRIO: ${ctx.intent.map((i) => `${i.action}(${i.priority})`).join(", ")}`);
  }
  L.push(`TIPO DE PEDIDO: ${ctx.promptKinds.join(" + ")}${ctx.hybrid ? " (híbrido — atenda cada parte separadamente)" : ""}`);

  // 4. Preferências (nunca tratadas como fato comercial).
  const vd = ctx.visualDirection;
  if (vd.styles.length || vd.colors.length || vd.mood.length || vd.references.length) {
    L.push(
      `PREFERÊNCIAS VISUAIS (não são fatos do negócio; guiam estética):${vd.styles.length ? ` estilo=${vd.styles.join("/")};` : ""}${vd.colors.length ? ` cores=${vd.colors.join("/")};` : ""}${vd.mood.length ? ` sensação=${vd.mood.join("/")};` : ""}${vd.references.length ? ` referências=${vd.references.join("/")};` : ""}`,
    );
  }

  // 5. Restrições (prioridade máxima).
  if (ctx.constraints.length) {
    L.push(
      `RESTRIÇÕES (prioridade máxima, sobrepõem qualquer preferência):\n${ctx.constraints
        .map((c) => `- ${c.kind === "forbid" ? "PROIBIDO" : "OBRIGATÓRIO"} [${c.target}] — "${c.quote}"`)
        .join("\n")}`,
    );
  }

  // 6. Ausências.
  const missing = Object.keys(ctx.missingInformation);
  if (missing.length) {
    L.push(
      ctx.demoContent
        ? `INFORMAÇÕES NÃO FORNECIDAS (= unknown): ${missing.join(", ")}. Em MODO DEMONSTRAÇÃO, preencha esses campos com dados fictícios coerentes de exemplo, sinalizando no rodapé que são dados de demonstração.`
        : `INFORMAÇÕES NÃO FORNECIDAS (= unknown): ${missing.join(", ")}. Ausência de informação NÃO autoriza invenção: não crie endereço, telefone, preço, avaliação, nota, prêmio, estatística, quantidade de clientes, anos de mercado nem depoimento.`,
    );
  }

  // 7. Inferências separadas dos fatos.
  if (ctx.inferences.length) {
    L.push(
      `INFERÊNCIAS (não são fatos — use apenas para tom e direção, nunca como afirmação): ${ctx.inferences
        .map((i) => `${i.key}=${i.value} (${i.confidence.toFixed(2)})`)
        .join(", ")}`,
    );
  }

  // 8. Prova social condicionada ao dado real.
  if (ctx.socialProof.testimonials.length) {
    L.push(
      `DEPOIMENTOS REAIS FORNECIDOS (use literalmente, sem adicionar outros):\n${ctx.socialProof.testimonials
        .map((t) => `- ${t.author ?? "Cliente"}: "${t.content}"`)
        .join("\n")}`,
    );
  } else {
    L.push(
      ctx.demoContent
        ? "testimonial_data = unavailable → renderize depoimentos FICTÍCIOS de demonstração (nomes plausíveis), pois o usuário não forneceu dados reais e aceitou conteúdo de exemplo."
        : "testimonial_data = unavailable → NÃO renderize seção de depoimentos, avaliações, estrelas ou contagem de clientes.",
    );
  }
  if (ctx.socialProof.numbers.length) L.push(`NÚMEROS REAIS: ${ctx.socialProof.numbers.join(" | ")}`);
  if (ctx.socialProof.prices.length) L.push(`PREÇOS REAIS: ${ctx.socialProof.prices.join(" | ")}`);

  // 9. Componente ≠ conteúdo.
  const render = ctx.sections.filter((s) => s.decision === "render").map((s) => s.section);
  const adapt = ctx.sections.filter((s) => s.decision === "adapt").map((s) => s.section);
  const remove = ctx.sections.filter((s) => s.decision === "remove").map((s) => s.section);
  L.push(
    `DECISÃO DE SEÇÕES (componente disponível ≠ conteúdo disponível):\n- RENDERIZAR: ${render.join(", ") || "—"}\n- ADAPTAR (só com o que existe): ${adapt.join(", ") || "—"}\n- NÃO CRIAR: ${remove.join(", ") || "—"}`,
  );
  L.push(
    "A ordem e a quantidade de seções emergem deste contexto: não use sequência fixa e não force seções iguais em todos os projetos.",
  );
  if (ctx.demoContent) {
    L.push(
      [
        "MODO DEMONSTRAÇÃO (o pedido é simples e nenhum dado real foi fornecido):",
        "- Preencha TODAS as seções com conteúdo fictício realista de exemplo: serviços, preços de exemplo, horários, endereço genérico da cidade, telefone/WhatsApp de exemplo, depoimentos com nomes fictícios e números plausíveis.",
        "- O site NUNCA pode ficar vazio ou com placeholders do tipo \"lorem ipsum\", \"[inserir]\" ou \"em breve\".",
        "- Use dados claramente substituíveis pelo dono do site (ex.: (00) 00000-0000 ou números fictícios) e mantenha coerência entre as seções.",
        "- Se o usuário depois informar dados reais, eles substituem integralmente o conteúdo de exemplo.",
      ].join("\n"),
    );
  }
  L.push(
    [
      "CONTEÚDO DESCRITIVO x FATO VERIFICÁVEL (regra central):",
      "- Você PODE escrever livremente descrição do negócio, serviços típicos do ramo, benefícios, como funciona, FAQ, convites de contato e agendamento — isso é linguagem, não fato.",
      ctx.demoContent
        ? "- Em modo demonstração, fatos de exemplo são permitidos e devem ser marcados como conteúdo de demonstração no rodapé."
        : "- Você NÃO PODE inventar fato verificável: preço, telefone, e-mail, endereço, CEP, horário, promoção, anos de mercado, número de clientes, notas, prêmios, certificados, nomes de pessoas ou depoimentos.",
      "- Sem esses dados, use chamadas neutras (\"fale com a gente para agendar\") em vez de omitir a seção inteira.",
      "- Um site enxuto e verdadeiro é melhor que um site vazio: nunca entregue apenas hero + rodapé por falta de dados.",
      "- Toda seção marcada como ADAPTAR DEVE ser renderizada com texto descritivo completo (título, subtítulo e 2-4 blocos), nunca vazia e nunca com placeholder.",
      "- Escreva textos longos e específicos do negócio; a ausência de fato verificável limita o QUE se afirma, nunca o QUANTO se escreve.",
    ].join("\n"),
  );


  return L.join("\n");
}

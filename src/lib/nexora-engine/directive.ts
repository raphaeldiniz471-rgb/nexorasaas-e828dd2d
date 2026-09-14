/**
 * DIRETIVA — tradução das decisões da engine para o gerador de HTML (LLM).
 * A LLM NÃO decide arquitetura, copy, paleta ou composição: ela implementa
 * decisões já tomadas. Inteligência ≠ renderização.
 */
import type { ArchitecturePlan, AssetPlan, Briefing, CompositionTree, CopyBrief, DesignSystem, Strategy } from "./types";
import { buildRequirementGraph, graphDirective } from "./requirement-graph";

export function buildEngineDirective(args: {
  briefing: Briefing;
  strategy: Strategy;
  copy: CopyBrief;
  architecture: ArchitecturePlan;
  design: DesignSystem;
  composition: CompositionTree;
  assets: AssetPlan;
}): string {
  const { briefing: b, strategy: s, copy: c, design: ds, composition, assets } = args;
  const page = composition.pages[0];

  const sections = (page?.sections ?? [])
    .map(
      (sec, i) =>
        `${i + 1}. ${sec.type.toUpperCase()} — composição obrigatória: ${sec.variant}. Função: ${sec.purpose}. Papel na conversão: ${sec.conversionRole}. Papel visual: ${sec.visualRole}. Densidade: ${sec.density}. Imagens designadas: ${(sec.media ?? []).length}.`,
    )
    .join("\n");

  return `${graphDirective(buildRequirementGraph(b.rawPrompt))}

## NEXORA GENERATIVE ENGINE V1 — DECISÕES JÁ TOMADAS (IMPLEMENTE, NÃO REDECIDA)
As decisões abaixo são orientação de execução. Se qualquer uma contrariar o pedido
explícito do cliente acima, o cliente vence.

### BRIEFING
- Nome: ${b.businessName ?? "(não informado — use o placeholder editável, nunca invente)"}
- Nicho/subnicho: ${b.niche}${b.subniche ? ` / ${b.subniche}` : ""}
- Local: ${b.location ?? "não informado"} | Público: ${b.audience ?? "não informado"}
- Fatos informados (VALORES COMPLETOS, use exatamente assim): ${b.factsProvided.map((f) => `${f.key} = ${f.value}`).join(" | ") || "nenhum"}
- Fatos AUSENTES (PROIBIDO INVENTAR): ${b.factsMissing.join(", ") || "nenhum"}
- Restrições do usuário: ${b.constraints.join("; ") || "nenhuma"}

### ESTRATÉGIA
- Objetivo: ${s.primaryGoal} | Secundário: ${s.secondaryGoal}
- Proposta de valor: ${s.valueProposition}
- Argumento principal: ${s.mainArgument}
- Jornada: ${s.journey.join(" → ")}
- CTA: "${c.ctaPrimary}" (secundário: "${c.ctaSecondary}")

### COPY (USE ESTES TEXTOS, NÃO REESCREVA O SENTIDO)
- Conceito: ${c.concept}
- H1: ${c.headline}
- Sub: ${c.subheadline}
- Ganchos: ${c.hooks.join(" | ")}
- Benefícios: ${c.benefits.map((x) => `${x.h}: ${x.p}`).join(" | ")}
- Objeções respondidas: ${c.objections.map((o) => o.q).join(" | ")}
- Copy por seção: ${Object.entries(c.sectionCopy).map(([type, text]) => `${type} => abertura: ${text.lead || "—"}; fechamento: ${text.closing || "—"}`).join(" | ")}

### DESIGN SYSTEM (EXCLUSIVO DESTE PROJETO)
- Modo ${ds.mode}; primária ${ds.color.primary}; acento ${ds.color.accent}; fundo ${ds.color.background}; superfície ${ds.color.surface}; texto ${ds.color.text}
- Tipografia: display ${ds.typography.display}, corpo ${ds.typography.body}, H1 ${ds.typography.headingScale}
- Grid ${ds.grid.strategy} (${ds.grid.columns} col), densidade ${ds.density}, hierarquia ${ds.hierarchy}, ritmo ${ds.rhythm}
- Botões ${ds.button.style} raio ${ds.button.radius}; cards ${ds.card.style}; imagens ${ds.imageTreatment.ratio} raio ${ds.imageTreatment.radius}
- Movimento: ${ds.motion.profile} (${ds.motion.duration})

### ARQUITETURA E COMPOSIÇÃO
${sections}

### IMAGENS
Fonte: ${assets.source}. Pool designado por seção; NUNCA repetir a mesma imagem em duas seções diferentes.

### REGRAS INEGOCIÁVEIS
1. Nenhuma seção sem função. Nenhum espaço vazio decorativo.
2. Não inventar depoimento, preço, endereço, horário, número, equipe, certificação ou resultado.
3. RESPONSIVIDADE ESTRUTURAL: crie primeiro a composição desktop pensando em telas largas. Depois projete a composição mobile como ADAPTAÇÃO ESTRUTURAL INDEPENDENTE, reorganizando ordem, colunas, alinhamento, espaçamento, tipografia e posição das imagens quando necessário. NUNCA trate mobile como desktop reduzido. Antes de definir o mobile, avalie: quantidade de conteúdo, hierarquia, tipo da seção, prioridade dos elementos, interação, largura disponível, legibilidade e conversão. No mobile: nada estoura a tela; CTA principal sempre visível; toque mínimo 48px; sem largura fixa em px.
4. Use os tokens acima — nenhuma cor ou fonte fora do design system.
5. A composição de cada seção é obrigatória (variante indicada), não substitua por cards genéricos.`;
}

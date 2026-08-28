/**
 * NEXORA — RENDER DIRECTIVE.
 *
 * Converte o plano (intenção → direção → arquitetura) em diretiva executável
 * para o renderer atual (gerador de HTML). O plano é LEI: o renderer não pode
 * cair em ordem canônica nem em template de nicho.
 */
import type { VisualGenerationPlan } from "./types";

const ROLE_PT: Record<string, string> = {
  value: "proposta de valor",
  gallery: "galeria/prova visual",
  offer: "o que é entregue",
  catalog: "catálogo/produtos",
  scheduling: "agendamento/reserva",
  story: "narrativa",
  people: "quem faz",
  proof: "prova social",
  pricing: "valores",
  faq: "objeções",
  editorialFeed: "conteúdo publicado",
  contact: "contato",
  conversion: "fechamento de conversão",
};

const OPENING_PT: Record<string, string> = {
  image: "abertura por imagem em destaque (sem hero clássico)",
  statement: "abertura por frase-manifesto tipográfica, sem imagem",
  manifesto: "abertura por manifesto de posicionamento",
  product: "abertura pelo produto em evidência",
  demo: "abertura por demonstração/preview do produto",
  gallery: "abertura direto na galeria",
  editorial: "abertura como capa editorial",
  interface: "abertura mostrando a interface do sistema",
  commercial: "abertura comercial com oferta e ação imediata",
  immersive: "abertura imersiva em tela cheia",
  navigation: "abertura por índice/navegação protagonista",
  hero: "hero clássico com título, subtítulo e ação",
};

export function buildRenderDirective(plan: Omit<VisualGenerationPlan, "directive" | "traceability">): string {
  const { interpretation: i, direction: d, architecture: a } = plan;
  const sections = a.sections
    .map((s, idx) => `${idx + 1}. ${ROLE_PT[s.kind] ?? s.kind} — variante "${s.variant}", largura ${s.width}, ${s.columns} coluna(s)${s.asymmetric ? ", composição assimétrica" : ""}${s.overlap ? ", com sobreposição" : ""} · por que: ${s.why}`)
    .join("\n");

  const forbid = i.constraints.filter((c) => c.kind === "forbid").map((c) => c.target);
  const require = i.constraints.filter((c) => c.kind === "require").map((c) => c.target);

  return [
    "",
    "",
    "═══ DIREÇÃO DE ARTE NEXORA (LEI DESTE PROJETO — nasce do prompt, não de template de nicho) ═══",
    `Linguagem visual: ${d.visualLanguage}.`,
    `Arquitetura da experiência: ${d.architecture}. Ritmo ${d.rhythm}, composição ${d.composition}, hierarquia ${d.hierarchy}.`,
    `Abertura da página: ${OPENING_PT[a.opening] ?? a.opening}.${a.hasHero ? "" : " PROIBIDO usar hero padrão de landing page."}`,
    `Navegação: ${a.navigation}. Rodapé: ${a.footer}.`,
    `Tipografia: ${d.typography.family} (${d.typography.feel}), escala de títulos ${d.typography.headingScale}.`,
    `Cor: modo ${d.colors.mode}; acentos obrigatórios ${d.colors.accents.join(", ")}; superfícies: ${d.colors.surfaceStrategy}.`,
    `Imagem: ${d.imageTreatment}. Proporção texto/imagem ≈ ${Math.round(d.textToImageRatio * 100)}% texto.`,
    `Densidade: ${d.density}. Container ${a.container.maxWidth}px, respiro ${a.container.gutter}.`,
    `Componentes: ${a.cardsAllowed ? "cards permitidos" : "SEM cards — use blocos editoriais, listas, divisores e espaço"}; bordas ${d.componentStyle.borders}; raio ${d.componentStyle.radius}; botões ${d.componentStyle.buttons}; acento ${d.componentStyle.accent}.`,
    `Movimento: ${d.motion}${d.behavior.length ? ` (${d.behavior.join(", ")})` : ""}.`,
    `Conversão: ${d.ctaStrategy.strategy}, intensidade ${d.ctaStrategy.intensity}, rótulo principal "${d.ctaStrategy.label}".`,
    i.goalIntent?.primary
      ? `Objetivo central do projeto: ${i.goalIntent.primary}${i.goalIntent.channel ? ` via ${i.goalIntent.channel}` : ""} — toda a página conduz a esse objetivo.`
      : "",
    "",
    "ESTRUTURA OBRIGATÓRIA (esta ordem e estas variantes substituem qualquer sequência canônica):",
    sections,
    "",
    (i.explicitSectionRequests ?? []).length
      ? `SEÇÕES PEDIDAS EXPLICITAMENTE (todas DEVEM existir, com conteúdo real): ${i.explicitSectionRequests.join(", ")}.`
      : "",
    i.requestedSectionCount
      ? `QUANTIDADE DE SEÇÕES PEDIDA PELO USUÁRIO: no mínimo ${i.requestedSectionCount} seções distintas — densidade visual NUNCA reduz esse número.`
      : "",
    (i.negativeStructureHints ?? []).length
      ? `NEGAÇÕES ESTRUTURAIS DO USUÁRIO (proibido reintroduzir): ${i.negativeStructureHints.join(", ")}.`
      : "",
    forbid.length ? `PROIBIÇÕES EXPLÍCITAS DO USUÁRIO (nunca violar): ${forbid.join(", ")}.` : "",
    require.length ? `EXIGÊNCIAS EXPLÍCITAS DO USUÁRIO: ${require.join(", ")}.` : "",

    i.references.length
      ? `REFERÊNCIAS CITADAS: ${i.references.map((r) => `${r.kind}:${r.value}`).join(" · ")} — extraia estrutura, hierarquia, densidade e ritmo. PROIBIDO copiar textos, marca, logo ou identidade dessas referências.`
      : "",
    `Fingerprint estrutural deste projeto: ${plan.fingerprint.hash}. Se a composição parecer com um site padrão de nicho, está errada.`,
    "Regra final: nada entra na página sem justificativa vinda do pedido do usuário. Não invente dados, não use placeholder, não use lorem.",
    "═══ FIM DA DIREÇÃO DE ARTE ═══",
  ]
    .filter((l) => l !== "")
    .join("\n");
}

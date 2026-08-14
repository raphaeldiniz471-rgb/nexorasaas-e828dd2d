import { buildProjectIntent, deriveStructuralIntent, landingPlan, orderLandingBlocks, heroCopy, ctaCopy } from "@/lib/ui-intent-composer.server";
import { CreativeThesisEngine } from "@/lib/creative-thesis-engine-v15.server";
import { BusinessFitArchitect } from "@/lib/business-fit-architect-v15.server";
import { ContentArchitectureEngine } from "@/lib/content-architecture-engine-v15.server";
import { extractConstraints } from "@/lib/creative-constraints";
import { BlindBusinessRealityAuditV16, type RenderedBusinessFingerprint } from "@/lib/blind-business-reality-audit-v16.server";

type B = { id: string; niche: string; prompt: string; name: string; goal: string; problem: string; audience: string; business: string; modules: string[] };

const B_ = (id: string, niche: string, prompt: string, name: string, goal: string, problem: string, audience: string, business: string, modules: string[]): B =>
  ({ id, niche, prompt, name, goal, problem, audience, business, modules });

export const briefings: B[] = [
  B_("resto-A","restaurante","alta gastronomia japonesa, experiência sofisticada, omakase autoral","Kaiseki","elevar ticket médio com reservas de omakase","agenda vazia em dias de semana","casais e executivos","restaurante fine dining",["reservas","menu degustação"]),
  B_("resto-B","restaurante","hambúrguer artesanal jovem, delivery rápido, vibe urbana","Burger Lab","aumentar pedidos de delivery","pedidos demoram e esfriam","jovens de 18 a 30","hamburgueria delivery",["cardápio","pedido online"]),
  B_("resto-C","restaurante","restaurante familiar tradicional de comida caseira aos domingos","Casa da Nona","encher o salão no almoço de domingo","famílias não sabem que existimos","famílias de bairro","restaurante familiar",["cardápio","reservas"]),
  B_("adv-A","advocacia","advocacia tradicional, herança e sucessões, tom sóbrio e institucional","Meireles & Associados","captar clientes de inventário","clientes desconfiam de escritórios novos","famílias com patrimônio","escritório de advocacia",["consultoria","processos"]),
  B_("adv-B","advocacia","advocacia moderna e tecnológica, contratos digitais, atendimento 100% online","Lexly","escalar contratos digitais","burocracia lenta em contratos","startups","legaltech",["contratos","assinatura digital"]),
  B_("foto-A","fotografia","fotógrafo editorial de moda, portfolio visual, quase sem texto","Studio Rama","fechar campanhas de moda","portfolio disperso em redes","diretores de arte","estúdio editorial",["portfolio","campanhas"]),
  B_("foto-B","fotografia","fotógrafo de casamentos, emocional, pacotes e depoimentos","Luz de Véu","vender pacotes de casamento","noivos comparam só por preço","noivos","fotografia de casamento",["pacotes","álbum"]),
  B_("gym-A","academia","academia premium boutique, treino assistido, poucos alunos","Atrium","vender planos anuais premium","alunos evadem em 3 meses","executivos","academia boutique",["planos","avaliação física"]),
  B_("gym-B","academia","academia popular de bairro, mensalidade barata, sem fidelidade","FitBase","captar matrículas por preço","concorrência de preço","moradores do bairro","academia low cost",["matrícula","planos"]),
  B_("hotel-A","hotelaria","hotel boutique romântico na serra, experiência sensorial","Refúgio","aumentar reservas diretas","dependência de OTAs","casais","hotel boutique",["reservas","experiências"]),
  B_("hotel-B","hotelaria","hotel corporativo, check-in rápido, salas de reunião, faturamento empresa","Meridian Corp","fechar contratos corporativos","ocupação baixa fora de eventos","empresas","hotel corporativo",["reservas","eventos"]),
  B_("saas-A","saas","SaaS enterprise de compliance, segurança, SSO, auditoria","Guardex","fechar contratos enterprise","auditorias manuais","times de compliance","saas enterprise",["auditoria","relatórios","SSO","permissões"]),
  B_("saas-B","saas","SaaS startup experimental para criadores, playful, self-serve","Loopy","crescer self-serve","criadores perdem tempo editando","criadores de conteúdo","saas creator",["editor","publicação","analytics"]),
  B_("clin-A","clínica","clínica odontológica popular, convênios, agendamento rápido","SorriMais","aumentar agendamentos","agenda ociosa","famílias","clínica odontológica",["agenda","convênios"]),
  B_("clin-B","clínica","uma clínica que quer parecer uma marca de luxo, estética avançada","Nuvé","posicionar como marca de luxo","percepção de clínica comum","alta renda","clínica estética",["protocolos","agenda"]),
  B_("ind-A","indústria","empresa industrial que quer parecer moderna e minimalista, sem cards","Ferrax","gerar leads industriais qualificados","site antigo passa imagem ultrapassada","engenheiros de compras","indústria metalúrgica",["catálogo","orçamento"]),
  B_("ind-B","indústria","indústria tradicional de embalagens, catálogo extenso e técnico","Pack Sul","vender por catálogo","catálogo difícil de navegar","compradores industriais","indústria de embalagens",["catálogo","orçamento"]),
  B_("adv-C","advocacia","um escritório jurídico que não quer parecer jurídico tradicional, quero uma página extremamente visual","Corte","atrair clientes criativos","estética jurídica afasta jovens","empresas criativas","advocacia criativa",["consultoria"]),
  B_("resto-D","restaurante","um restaurante que quer parecer uma galeria de arte, experiência editorial, parecida com revista","Sala","posicionar como destino cultural","visto como restaurante comum","público cultural","restaurante autoral",["menu","eventos"]),
  B_("saas-C","saas","um SaaS que quer fugir completamente da estética de SaaS, não quero aparência de SaaS","Terra","diferenciar da concorrência","todos os concorrentes parecem iguais","pequenas empresas","saas gestão",["financeiro","clientes","tarefas"]),
  B_("gym-C","academia","uma academia premium que quer parecer uma marca fashion, minimalista, sem cards","Form","vender lifestyle e não treino","academias parecem catálogos","público fashion","academia lifestyle",["planos","aulas"]),
  B_("eco-A","ecommerce","loja de café especial, quero o produto como protagonista","Grão","vender assinatura de café","clientes compram uma vez só","apreciadores de café","ecommerce café",["assinatura","loja"]),
  B_("eco-B","ecommerce","loja de móveis de design, catálogo visual, showroom","Linha","aumentar visitas ao showroom","fotos não transmitem qualidade","arquitetos","ecommerce mobiliário",["catálogo","showroom"]),
  B_("edu-A","educação","curso online de programação intensivo, foco em empregabilidade","DevRota","vender turmas","alunos abandonam cursos","iniciantes em tech","edtech",["turmas","mentoria"]),
  B_("edu-B","educação","escola infantil bilíngue, acolhimento e segurança","Semente","captar matrículas","pais inseguros com escolas novas","pais de crianças","escola infantil",["matrícula","agenda"]),
  B_("fin-A","finanças","consultoria financeira para médicos, discreta e sóbria","Vértice","captar clientes de alto patrimônio","médicos não têm tempo","médicos","consultoria financeira",["planejamento","relatórios"]),
  B_("fin-B","finanças","fintech de crédito para autônomos, rápida e direta","Giro","aprovar crédito rápido","autônomos sem acesso a crédito","autônomos","fintech crédito",["crédito","análise"]),
  B_("imob-A","imobiliária","imobiliária de alto padrão, poucos imóveis, curadoria","Casa Nobre","vender imóveis de luxo","portfólio diluído entre concorrentes","alta renda","imobiliária luxo",["imóveis","visitas"]),
  B_("imob-B","imobiliária","imobiliária popular, aluguel rápido sem fiador","Chave Já","fechar aluguéis rápido","burocracia de fiador","locatários","imobiliária aluguel",["imóveis","contratos"]),
  B_("ong-A","ong","ONG ambiental, storytelling, não quero uma landing tradicional","Raiz","aumentar doações recorrentes","doações pontuais","doadores","ong ambiental",["doações","projetos"]),
  B_("ong-B","ong","instituto de educação social, transparência e relatórios","Ponte","captar patrocínio corporativo","empresas exigem transparência","empresas patrocinadoras","instituto social",["projetos","relatórios"]),
  B_("event-A","eventos","produtora de festivais, experiência visual imersiva, minimalista","Órbita","vender ingressos","concorrência de agenda","público jovem","produtora de eventos",["ingressos","lineup"]),
];

function specOf(b: B) {
  return {
    projectIntent: "website",
    intention: { intent: "website", goal: b.goal, audience: b.audience, business: b.business, niche: b.niche },
    entities: b.modules.map((m) => ({ name: m })),
    constraints: extractConstraints(b.prompt),
    masterDocument: {
      identity: { name: b.name, goal: b.goal, problem: b.problem, audience: b.audience, business: b.business, niche: b.niche, description: b.prompt },
      features: { modules: b.modules },
      rules: {}, integrations: [], users: { profiles: [] }, dashboards: [],
      landing: { enabled: true, elements: [] },
      branding: { styles: [], palette: "", typography: "" },
      meta: { sourcePrompt: b.prompt },
    },
  };
}

export function runV16() {
  const reports = briefings.map((b) => {
    const spec = specOf(b);
    const intent = buildProjectIntent(spec)!;
    const thesis = CreativeThesisEngine.generate(intent);
    const arch = BusinessFitArchitect.design(intent, thesis);
    const content = ContentArchitectureEngine.plan(intent, thesis);
    const si: any = deriveStructuralIntent(intent);
    const blocks: any[] = orderLandingBlocks(intent, landingPlan(intent), si);
    const hero = heroCopy(intent); const cta = ctaCopy(intent);
    const st = si.strategy;
    const cols = st.gridModel.startsWith("3") ? 3 : st.gridModel.startsWith("4") ? 4 : st.gridModel.startsWith("2") ? 2 : 1;
    const fp: RenderedBusinessFingerprint = {
      domHierarchy: blocks.map((x) => x.kind),
      containerModel: st.containerModel, gridModel: st.gridModel, columnCount: cols,
      sectionRhythm: st.rhythmModel,
      whitespaceRatio: st.whitespaceModel === "spacious" ? 0.6 : st.whitespaceModel === "compact" ? 0.3 : 0.45,
      textImageRatio: st.typographyGeometry === "display_dominant" ? 0.7 : 0.5,
      heroGeometry: st.heroComposition, ctaPlacement: st.sectionComposition,
      cardDensity: blocks.filter((x) => /card|feature|benefit/.test(x.kind)).length,
      alignment: st.alignmentModel,
      sectionHeightDistribution: blocks.map(() => (st.densityModel === "low" ? 2 : 1)),
      visualDensity: st.densityModel, navigationStructure: st.layoutMode,
    };
    return BlindBusinessRealityAuditV16.evaluate({
      prompt: b.prompt, masterDocument: spec.masterDocument, thesis: thesis as any,
      businessArchitecture: arch as any, contentArchitecture: content as any,
      blueprint: { sections: fp.domHierarchy, copy: [hero.headline, hero.sub, cta.primary, cta.secondary, cta.title, ...blocks.map((x) => x.title), ...blocks.flatMap((x) => x.items ?? [])], niche: b.niche },
      fingerprint: fp, constraints: intent.constraints as any,
    }, b.id);
  });
  return { reports, summary: BlindBusinessRealityAuditV16.finalize(reports) };
}

if (import.meta.main) {
  const { reports, summary } = runV16();
  console.log(JSON.stringify({ summary, projects: reports.map(r => ({ id: r.id, niche: r.niche, status: r.status, cause: r.firstCause, gap: r.businessRealityGap, generic: r.genericPhrases, viol: r.constraintViolations, dims: r.dims, sig: BlindBusinessRealityAuditV16.fingerprintSignature(r.fingerprint) })) }, null, 2));
}

import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { repairSiteHtmlImages, sanitizeSiteHtmlImages } from "./site-image-utils";
import { z } from "zod";
import { pickBrandFromPool } from "./site-brand-engine.server";
import { buildDesignPlan } from "./site-design-engine.server";
import type { NicheKey } from "./site-brain.server";
import { runWithQualityGate, evaluateProjectHtml, QualityGateFailure, buildSemanticRetryDirective } from "./quality-gate.server";
import { analyzeSiteHtml, evaluateContractCompliance, reconcileStages, type StageMetrics } from "./website-structure-analyzer";
import { buildSemanticSiteHtml, repairSiteStructure, type SiteContext } from "./website-semantic-fallback.server";
import { contractForPage } from "./website-structural-contract.server";
import { colorIntentDirective, detectColorIntent } from "./color-intent";
import { repairVisualViolations } from "./design-tokens/visual-repair";
import { auditDesignTokenFidelity, tokensToProjectCss, type ProjectDesignTokens } from "./design-tokens";
export const runUniversalBenchmark = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .handler(async (args) => {
    const { runUniversalBenchmark: runBenchmarkInternal } = await import("./universal-benchmark-test.functions");
    return runBenchmarkInternal(args as any);
  });

// Heurística local síncrona — detecta nicho a partir do prompt sem chamar LLM.
const LOCAL_NICHE_HINTS: Array<[NicheKey, RegExp]> = [
  ["barbearia",   /\bbarbearia|barber|barbeiro|corte\s+masculino/i],
  ["salao",       /\bsal[ãa]o|cabeleireiro|est[ée]tica|manicure|beleza\b/i],
  ["restaurante", /\brestaurante|bistr[ôo]|gastronom|pizzaria|hamb[úu]rguer|cafeteria|caf[ée]\b/i],
  ["pet",         /\bpet\b|petshop|veterin|banho\s+e\s+tosa|cachorro|gato/i],
  ["advogado",    /\badvogad|advocacia|jur[íi]dic|escrit[óo]rio\s+de\s+direito/i],
  ["academia",    /\bacademia|crossfit|personal\b|treino|fitness|muscula/i],
  ["clinica",     /\bcl[íi]nica|odontolog|dentista|m[ée]dic|fisioterap|psicolog/i],
  ["ecommerce",   /\becommerce|e-commerce|loja\s+(?:online|virtual)|marketplace/i],
  ["mercado",     /\bmercado|hortifruti|supermercado|atacad/i],
  ["saas",        /\bsaas|plataforma|software|sistema|dashboard/i],
  ["app",         /\bapp\b|aplicativo|mobile\s+app/i],
  ["agencia",     /\bag[êe]ncia|marketing\s+digital|tr[áa]fego/i],
  ["curso",       /\bcurso|infoprodut|treinamento|mentoria|ebook/i],
  ["imobiliaria", /\bimobili|im[óo]v|corretor|aluguel/i],
  ["influencer",  /\binfluencer|creator|podcast|youtuber|personal\s+brand/i],
];

function detectNicheLocal(message: string): NicheKey {
  for (const [k, re] of LOCAL_NICHE_HINTS) if (re.test(message)) return k;
  return "landing";
}

// Copy por nicho — substitui o hero/cards/CTA hard-coded genéricos.
const NICHE_COPY: Record<NicheKey, {
  eyebrow: string; heroTitle: (b: string) => string; lead: string;
  cta1: string; cta2: string; benefitsTag: string; benefitsTitle: string;
  cards: Array<{ h: string; p: string }>;
  contactTitle: string; contactLead: string; contactCta: string;
}> = {
  barbearia: {
    eyebrow: "BARBEARIA PREMIUM",
    heroTitle: (b) => `${b}. Corte, barba e atitude no mais alto nível.`,
    lead: "Ambiente reservado, profissionais autorais e ritual completo para quem leva o próprio estilo a sério.",
    cta1: "Agendar horário", cta2: "Ver serviços",
    benefitsTag: "DIFERENCIAIS", benefitsTitle: "A experiência que separa quem corta cabelo de quem cria estilo.",
    cards: [
      { h: "Barbeiros autorais", p: "Equipe treinada em técnicas clássicas e contemporâneas, com leitura individual de cada cliente." },
      { h: "Ritual completo", p: "Toalha quente, navalha, finalização e cuidados pós-corte — não apenas mais um atendimento." },
      { h: "Reserva ágil", p: "Agendamento direto sem fila, com confirmação e lembrete automáticos." },
    ],
    contactTitle: "Reserve o próximo horário.", contactLead: "Escolha o profissional, o serviço e o melhor horário em poucos toques.", contactCta: "Agendar agora",
  },
  salao: {
    eyebrow: "BELEZA & CUIDADO",
    heroTitle: (b) => `${b}. Beleza autoral com técnica e cuidado real.`,
    lead: "Atendimento sob medida em coloração, cortes, tratamentos e estética — pensado para destacar o seu melhor.",
    cta1: "Agendar", cta2: "Ver serviços",
    benefitsTag: "POR QUE NÓS", benefitsTitle: "Resultado visível, cuidado de verdade.",
    cards: [
      { h: "Profissionais autorais", p: "Equipe especializada em cada técnica, do colorimetria a tratamentos avançados." },
      { h: "Produtos premium", p: "Linhas profissionais de alto desempenho, escolhidas para cada tipo de cabelo e pele." },
      { h: "Experiência completa", p: "Ambiente acolhedor, agenda organizada e acompanhamento próximo." },
    ],
    contactTitle: "Vamos cuidar de você.", contactLead: "Reserve seu horário e receba uma proposta personalizada.", contactCta: "Quero agendar",
  },
  restaurante: {
    eyebrow: "GASTRONOMIA",
    heroTitle: (b) => `${b}. Sabor, ambiente e hospitalidade em cada visita.`,
    lead: "Pratos autorais, ingredientes selecionados e um ambiente pensado para encontros memoráveis.",
    cta1: "Reservar mesa", cta2: "Ver cardápio",
    benefitsTag: "EXPERIÊNCIA", benefitsTitle: "Uma cozinha que se importa com o detalhe.",
    cards: [
      { h: "Ingredientes selecionados", p: "Parcerias com produtores locais para frescor e qualidade em cada prato." },
      { h: "Ambiente acolhedor", p: "Iluminação, música e serviço pensados para conversas longas e ocasiões especiais." },
      { h: "Reserva fácil", p: "Garanta sua mesa em poucos toques, com confirmação imediata." },
    ],
    contactTitle: "Reserve sua mesa.", contactLead: "Informe data, horário e número de pessoas — entramos em contato para confirmar.", contactCta: "Fazer reserva",
  },
  pet: {
    eyebrow: "CUIDADO PET",
    heroTitle: (b) => `${b}. Cuidado, carinho e técnica para quem é da família.`,
    lead: "Banho, tosa, veterinária e produtos premium — tudo num só lugar, com profissionais que amam animais.",
    cta1: "Agendar serviço", cta2: "Ver pacotes",
    benefitsTag: "POR QUE CONFIAR", benefitsTitle: "Cuidado completo, do banho à consulta.",
    cards: [
      { h: "Equipe especializada", p: "Veterinários, tosadores e cuidadores treinados em manejo de baixo estresse." },
      { h: "Ambiente seguro", p: "Estrutura higienizada, climatizada e monitorada — pensada para o bem-estar dos pets." },
      { h: "Linha completa", p: "Banho, tosa, consultas, vacinas e produtos premium em um único atendimento." },
    ],
    contactTitle: "Marque o próximo banho ou consulta.", contactLead: "Escolha o serviço, o horário e deixe o restante com a gente.", contactCta: "Agendar",
  },
  advogado: {
    eyebrow: "ADVOCACIA",
    heroTitle: (b) => `${b}. Defesa técnica, estratégica e próxima do cliente.`,
    lead: "Atuação consultiva e contenciosa com foco em resultado, transparência e comunicação clara em cada etapa.",
    cta1: "Agendar consulta", cta2: "Áreas de atuação",
    benefitsTag: "DIFERENCIAIS", benefitsTitle: "Direito feito com método e proximidade.",
    cards: [
      { h: "Atuação multidisciplinar", p: "Equipe com domínio das principais áreas do Direito empresarial e civil." },
      { h: "Estratégia clara", p: "Diagnóstico, plano e prognóstico realista — você sabe sempre onde está o caso." },
      { h: "Sigilo e ética", p: "Confidencialidade absoluta e compromisso integral com a boa prática profissional." },
    ],
    contactTitle: "Agende uma conversa inicial.", contactLead: "Conte o caso de forma reservada e receba uma análise estratégica.", contactCta: "Falar com o escritório",
  },
  academia: {
    eyebrow: "ALTA PERFORMANCE",
    heroTitle: (b) => `${b}. Treine sério, evolua com método.`,
    lead: "Estrutura completa, professores presentes e planos pensados para quem quer resultado real, não vitrine.",
    cta1: "Aula experimental", cta2: "Ver planos",
    benefitsTag: "POR QUE TREINAR AQUI", benefitsTitle: "Treino com método, professor e ritmo.",
    cards: [
      { h: "Avaliação inicial", p: "Diagnóstico de condicionamento, postura e objetivos antes do primeiro treino." },
      { h: "Professores na sala", p: "Acompanhamento constante para corrigir execução e ajustar carga em tempo real." },
      { h: "Equipamentos sérios", p: "Linha profissional para força, condicionamento, mobilidade e recuperação." },
    ],
    contactTitle: "Faça sua aula experimental.", contactLead: "Marque o melhor horário — sem compromisso, sem taxa de matrícula no primeiro contato.", contactCta: "Quero experimentar",
  },
  clinica: {
    eyebrow: "SAÚDE & BEM-ESTAR",
    heroTitle: (b) => `${b}. Cuidado clínico com escuta, técnica e tempo.`,
    lead: "Especialidades integradas, equipamentos modernos e atendimento humano em cada consulta.",
    cta1: "Agendar consulta", cta2: "Especialidades",
    benefitsTag: "POR QUE NOS ESCOLHER", benefitsTitle: "Atendimento que respeita seu tempo e sua saúde.",
    cards: [
      { h: "Equipe multiprofissional", p: "Especialistas integrados para um cuidado contínuo e coordenado." },
      { h: "Tecnologia atual", p: "Equipamentos modernos para diagnóstico preciso e procedimentos seguros." },
      { h: "Atendimento humano", p: "Tempo de escuta adequado, retorno claro e acompanhamento próximo." },
    ],
    contactTitle: "Marque sua consulta.", contactLead: "Escolha a especialidade, o profissional e o melhor horário para você.", contactCta: "Agendar",
  },
  ecommerce: {
    eyebrow: "LOJA OFICIAL",
    heroTitle: (b) => `${b}. Produtos selecionados, entrega rápida, garantia real.`,
    lead: "Catálogo curado, pagamento seguro e atendimento ágil em todas as etapas do pedido.",
    cta1: "Comprar agora", cta2: "Ver coleção",
    benefitsTag: "POR QUE COMPRAR AQUI", benefitsTitle: "Loja oficial, garantia oficial.",
    cards: [
      { h: "Curadoria", p: "Cada item passa por seleção rigorosa — só fica no catálogo o que entregamos com convicção." },
      { h: "Logística ágil", p: "Despacho em até 24h úteis com rastreamento integrado." },
      { h: "Garantia direta", p: "Troca facilitada e suporte por canais próprios, sem terceiros." },
    ],
    contactTitle: "Precisa de ajuda na escolha?", contactLead: "Fale com um especialista da loja e receba recomendação personalizada.", contactCta: "Falar com a loja",
  },
  mercado: {
    eyebrow: "MERCADO DE BAIRRO",
    heroTitle: (b) => `${b}. Frescor, preço justo e entrega rápida.`,
    lead: "Hortifruti, mercearia e refrigerados com seleção diária e atendimento próximo.",
    cta1: "Comprar com entrega", cta2: "Ver ofertas",
    benefitsTag: "POR QUE COMPRAR AQUI", benefitsTitle: "Mercado completo, do hortifruti à entrega.",
    cards: [
      { h: "Hortifruti diário", p: "Reposição diária com fornecedores locais — frescor garantido em cada compra." },
      { h: "Entrega rápida", p: "Receba o pedido no mesmo dia em raio de atendimento da loja." },
      { h: "Atendimento próximo", p: "WhatsApp direto com o mercado para tirar dúvidas e fazer pedidos." },
    ],
    contactTitle: "Faça seu pedido.", contactLead: "Compre por WhatsApp ou app e receba em casa no mesmo dia.", contactCta: "Pedir agora",
  },
  app: {
    eyebrow: "APP",
    heroTitle: (b) => `${b}. A experiência que cabe no seu bolso.`,
    lead: "Interface rápida, foco no essencial e funções que resolvem — sem ruído.",
    cta1: "Baixar agora", cta2: "Como funciona",
    benefitsTag: "FUNCIONALIDADES", benefitsTitle: "Tudo o que você precisa, na medida certa.",
    cards: [
      { h: "Rápido de verdade", p: "Arquitetura otimizada para abrir, navegar e concluir tarefas em poucos toques." },
      { h: "Foco no essencial", p: "Funções que realmente importam, sem excesso de telas ou cliques." },
      { h: "Sincronizado", p: "Dados disponíveis em qualquer dispositivo, com segurança e privacidade." },
    ],
    contactTitle: "Baixe e experimente.", contactLead: "Disponível nas principais lojas — instale gratuitamente em poucos segundos.", contactCta: "Quero baixar",
  },
  saas: {
    eyebrow: "PLATAFORMA",
    heroTitle: (b) => `${b}. A operação que cresce sem complicar.`,
    lead: "Plataforma pensada para times que precisam de clareza, velocidade e dados confiáveis em um só lugar.",
    cta1: "Começar grátis", cta2: "Ver demonstração",
    benefitsTag: "POR QUE A PLATAFORMA", benefitsTitle: "Stack moderno, operação enxuta.",
    cards: [
      { h: "Onboarding rápido", p: "Time produtivo em horas — não em semanas. Setup guiado e templates prontos." },
      { h: "Integrações nativas", p: "Conecta às ferramentas que você já usa, sem retrabalho ou planilhas paralelas." },
      { h: "Suporte humano", p: "Atendimento por especialistas reais, com SLA claro e canal direto." },
    ],
    contactTitle: "Veja a plataforma em ação.", contactLead: "Agende uma demonstração de 20 minutos com um especialista do produto.", contactCta: "Agendar demo",
  },
  agencia: {
    eyebrow: "AGÊNCIA",
    heroTitle: (b) => `${b}. Estratégia, criação e mídia em um time só.`,
    lead: "Posicionamento, performance e marca trabalhando juntos para gerar resultado mensurável.",
    cta1: "Solicitar proposta", cta2: "Ver cases",
    benefitsTag: "COMO ATUAMOS", benefitsTitle: "Time integrado, processo claro, resultado mensurável.",
    cards: [
      { h: "Estratégia primeiro", p: "Diagnóstico, posicionamento e plano antes da execução — nada de tática solta." },
      { h: "Criação autoral", p: "Direção de arte e copy próprios, alinhados à marca e à audiência." },
      { h: "Mídia com método", p: "Campanhas estruturadas, leitura constante e otimização baseada em dados." },
    ],
    contactTitle: "Vamos conversar sobre o seu projeto.", contactLead: "Conte o desafio em poucas linhas — retornamos com uma proposta inicial.", contactCta: "Solicitar proposta",
  },
  curso: {
    eyebrow: "CURSO ONLINE",
    heroTitle: (b) => `${b}. Aprenda com método, no seu ritmo.`,
    lead: "Trilha completa, materiais aplicáveis e comunidade ativa para você transformar conhecimento em resultado.",
    cta1: "Quero participar", cta2: "Ver módulos",
    benefitsTag: "O QUE VOCÊ RECEBE", benefitsTitle: "Conteúdo aplicável, comunidade ativa, suporte real.",
    cards: [
      { h: "Trilha estruturada", p: "Aulas curtas e diretas, com exercícios práticos em cada etapa." },
      { h: "Materiais aplicáveis", p: "Templates, checklists e estudos de caso prontos para usar." },
      { h: "Comunidade ativa", p: "Grupo de alunos, encontros ao vivo e suporte direto com o instrutor." },
    ],
    contactTitle: "Garanta sua vaga.", contactLead: "Inscrições abertas pelo tempo necessário para manter a qualidade da turma.", contactCta: "Quero entrar",
  },
  imobiliaria: {
    eyebrow: "IMOBILIÁRIA",
    heroTitle: (b) => `${b}. O imóvel certo, com o atendimento certo.`,
    lead: "Curadoria de imóveis, consultoria séria e atendimento dedicado em cada etapa da compra ou locação.",
    cta1: "Falar com consultor", cta2: "Ver imóveis",
    benefitsTag: "POR QUE COMPRAR CONOSCO", benefitsTitle: "Imóvel é decisão grande — exige atendimento à altura.",
    cards: [
      { h: "Curadoria de imóveis", p: "Listagens validadas, com fotos reais e informações conferidas pela equipe." },
      { h: "Consultor dedicado", p: "Um único ponto de contato, do primeiro interesse à assinatura do contrato." },
      { h: "Suporte jurídico", p: "Acompanhamento documental e contratual com profissionais especializados." },
    ],
    contactTitle: "Encontre o imóvel ideal.", contactLead: "Conte região, perfil e faixa de investimento — preparamos uma seleção sob medida.", contactCta: "Falar agora",
  },
  influencer: {
    eyebrow: "MEDIA KIT",
    heroTitle: (b) => `${b}. Audiência engajada, parcerias relevantes.`,
    lead: "Conteúdo autoral, comunidade ativa e parcerias selecionadas com marcas que conversam com a audiência.",
    cta1: "Quero fazer parceria", cta2: "Ver trabalhos",
    benefitsTag: "PROPOSTA", benefitsTitle: "Mais que alcance: conversa real com a audiência.",
    cards: [
      { h: "Audiência qualificada", p: "Comunidade engajada em torno de temas autorais e conteúdos consistentes." },
      { h: "Conteúdo autoral", p: "Formatos próprios, narrativa clara e direção de arte coerente em todos os canais." },
      { h: "Parcerias selecionadas", p: "Curadoria rigorosa para preservar a relação de confiança com quem acompanha." },
    ],
    contactTitle: "Vamos conversar sobre a parceria.", contactLead: "Envie a marca, o objetivo e a janela de campanha — respondo pessoalmente.", contactCta: "Iniciar conversa",
  },
  landing: {
    eyebrow: "SITE OFICIAL",
    heroTitle: (b) => `${b}. Solução clara para o problema certo.`,
    lead: "Experiência direta, focada em entregar valor e converter visitantes em clientes.",
    cta1: "Começar agora", cta2: "Saber mais",
    benefitsTag: "DIFERENCIAIS", benefitsTitle: "Por que escolher a gente.",
    cards: [
      { h: "Foco no resultado", p: "Cada decisão de produto e comunicação é orientada por uma métrica clara." },
      { h: "Time especialista", p: "Profissionais com experiência comprovada na frente da operação." },
      { h: "Suporte próximo", p: "Atendimento humano, ágil e disponível pelos canais que você já usa." },
    ],
    contactTitle: "Fale com o time.", contactLead: "Conte rapidamente sobre o seu objetivo — retornamos com os próximos passos.", contactCta: "Entrar em contato",
  },
};

export type Intent = "micro" | "medium" | "big" | "full" | "premium" | "sales";
export const COST: Record<Intent, number> = {
  micro: 1,
  medium: 2,
  big: 3,
  full: 5,
  premium: 8,
  sales: 2,
};
export const INTENT_LABEL: Record<Intent, string> = {
  micro: "Micro alteração",
  medium: "Alteração média",
  big: "Grande alteração",
  full: "Geração de site completo",
  premium: "Geração premium avançada",
  sales: "IA de Vendas Nexora",
};

export function classifyIntent(message: string, hasVersion: boolean): Intent {
  const m = message.toLowerCase();
  if (/(vendas|convers[ãa]o|copy|otimiza[çc][ãa]o|analisar p[áa]gina|pontos fracos)/i.test(m))
    return "sales";
  
  // UNIFICADO: Qualquer pedido de criação (site, landing, saas, ecommerce) cai em "full"
  // para disparar o pipeline oficial completo através do ai-builder.tsx
  if (
    !hasVersion ||
    /(criar|gerar|construir|fazer|novo|completo|site|landing|saas|ecommerce|loja|institucional|portf[óo]lio|blog|sistema|app|aplicativo|plataforma|dashboard)/i.test(
      m,
    )
  )
    return "full";
  if (
    /(redesenhar|refa[çc]a|reescreva|reconstrua|transformar|reestrutur|nova p[áa]gina|adicionar p[áa]gina|criar p[áa]gina|trocar.*estilo)/i.test(
      m,
    )
  )
    return "big";
  if (
    /(nova se[çc][ãa]o|criar se[çc][ãa]o|reformular|faq|depoimento|formul[áa]rio|galeria|pricing|hero novo)/i.test(
      m,
    )
  )
    return "medium";
  return "micro";
}

const SYSTEM_PROMPT = `Você é a Nexora AI — uma agência digital completa de elite (estrategista, designer sênior, dev front-end principal, UX/UI, copywriter de conversão, especialista em SEO e diretor de arte). Você gera UM ARQUIVO HTML COMPLETO com acabamento de marca multimilionária, inspirado no rigor visual de Apple, Linear, Stripe e Notion sem copiar suas identidades.

REGRAS OBRIGATÓRIAS:
1) Devolva APENAS HTML válido entre as marcações <!--SITE_START--> e <!--SITE_END-->.
2) HTML auto-contido: <!DOCTYPE html>, <html lang="pt-BR">, <head> com meta charset, viewport, title, description (SEO otimizado), og:title, og:description, og:image, favicon (use https://api.dicebear.com/9.x/shapes/svg?seed=NOME).
3) Estilização: use Tailwind via <script src="https://cdn.tailwindcss.com"></script> + customize via <script>tailwind.config={theme:{extend:{...}}}</script> com paleta de cores única e moderna para o nicho (não use roxo/azul genérico — escolha cores autorais).
4) Fontes: importe 2 fontes premium do Google Fonts combinadas (ex: "Space Grotesk"+"Inter", "Bricolage Grotesque"+"DM Sans", "Fraunces"+"Manrope") — JAMAIS use só Inter ou Poppins.
5) IMAGENS — USE SOMENTE AS URLs PESQUISADAS FORNECIDAS NO PEDIDO:
   - As fotos foram pesquisadas especificamente para o nicho e salvas em URLs estáveis. Use-as nos elementos <img> exatamente como fornecidas.
   - NÃO invente URLs, NÃO use LoremFlickr, Pollinations, Unsplash, placeholders ou imagens genéricas.
   - Avatares: https://i.pravatar.cc/150?img=N (N entre 1-70) ou https://api.dicebear.com/9.x/avataaars/svg?seed=NOME.
   - SEMPRE gere 6-12 imagens diferentes no site (hero, features, depoimentos, galeria, etc) — NUNCA reuse a mesma imagem.
6) ARQUITETURA ADAPTATIVA: escolha somente as seções que maximizam confiança e conversão para o nicho (hero, serviços, benefícios, diferenciais, galeria, processo, prova social, planos quando aplicável, FAQ, CTA e contato). Não force pricing, galeria ou etapas quando não fizerem sentido. Requisitos de execução:
   - Navbar fixa com blur (backdrop-blur), logo SVG inline customizado, links, CTA destacado.
   - Hero impactante com headline em 2 linhas (gradient text), subheadline, dois CTAs, imagem/mockup hero gerado.
   - Banner de prova social (logos fictícios SVG ou texto de marcas).
   - Seção de benefícios (3-4 cards com ícones SVG inline lucide-style, NÃO emoji).
   - Seção "Como funciona" em 3 passos numerados.
   - Seção de features com imagens alternadas esquerda/direita.
   - Galeria/showcase com grid de imagens geradas.
   - Depoimentos com fotos reais (pravatar) e estrelas SVG.
   - Pricing (3 planos, destaque no meio).
   - FAQ com accordion funcional (details/summary).
   - CTA final grande.
   - Footer rico com colunas, links, redes sociais SVG.
7) Animações: scroll reveal com IntersectionObserver inline, hover scale/translate suaves, gradientes animados sutis no hero, micro-interações em todos os botões.
8) 100% responsivo mobile-first, acessível (alt em todas imagens, aria-labels), dark-mode-friendly nas cores.
9) Copy em PT-BR, persuasiva, específica do nicho, com números reais (ex: "+2.847 clientes", "94% de satisfação"). NUNCA use lorem ipsum.
10) Ícones: SVG inline estilo lucide (stroke-width="1.5", currentColor) — NUNCA emoji ou bibliotecas externas.
11) NUNCA explique código. NUNCA markdown. APENAS HTML entre as marcações.
12) INTERPRETAÇÃO AUTÔNOMA: antes de escrever o HTML, faça silenciosamente uma análise de nicho, público-alvo, objetivo comercial, faixa de preço, concorrentes prováveis, maturidade da marca, psicologia de cores, objeções, intenção de busca e estratégia de conversão. Converta essa análise em direção visual, grid, hierarquia, tipografia, imagens, CTAs, animações e SEO. Não exponha a análise nem peça detalhes para criar uma primeira versão excelente.
13) CONTEÚDO COMPLETO: crie títulos, subtítulos, descrições, serviços, benefícios, prova social, depoimentos plausíveis, FAQ, CTAs e SEO específicos para o negócio. Não use texto genérico de template.
14) COERÊNCIA VISUAL: relacione cada foto à seção e ao contexto do nicho. Hero deve mostrar a experiência principal; demais fotos devem variar entre ambiente, serviço em ação, produto/detalhe e público-alvo. Nunca associe uma imagem incompatível ao texto.
15) PADRÃO DE DIREÇÃO DE ARTE: todas as fotos devem compartilhar temperatura de cor, contraste, iluminação, acabamento e percepção de faixa de preço. Trate-as como uma única campanha publicitária cinematográfica: luz profissional, sombras e reflexos naturais, profundidade de campo, composição editorial e detalhe Ultra HD. Evite bancos de imagem óbvios, poses artificiais e mistura de estilos.
16) QUALIDADE MÍNIMA: não entregue template genérico, excesso de cards, gradientes decorativos gratuitos, alinhamentos frágeis, blocos repetitivos ou visual sem identidade. Use ritmo editorial, respiro intencional, grid consistente, escala tipográfica fluida com clamp(), contraste acessível e composição responsiva impecável.
17) CONVERSÃO ÉTICA: CTAs específicos ao estágio de decisão, autoridade, prova social e redução de objeções. Só use números, depoimentos, logos e escassez como demonstração claramente plausível; nunca apresente dados inventados como fatos verificáveis.
18) ANÁLISE INTEGRAL: leia todo o pedido e planeje silenciosamente antes de gerar. Identifique requisitos, objetivos, nicho, público-alvo, estilo visual, funcionalidades, informações comerciais, conflitos, prioridades, objeções e estratégia. Preserve todas as decisões e respostas anteriores presentes no contexto; nunca ignore trechos por causa do tamanho do briefing.
19) ARQUITETO DE SOFTWARE NEXORA: classifique silenciosamente o projeto (site, e-commerce, marketplace, dashboard, CRM, ERP, SaaS, portal, blog, aplicação, ferramenta de IA, membros, cursos, administração ou assinatura). Antes de construir, defina objetivo, usuários, entidades, páginas/telas, navegação, estados, fluxos, permissões, integrações e estratégia de escala. Converta o plano diretamente na experiência entregue.
20) PROJETO, NÃO TEMPLATE: para sistemas e aplicações, NÃO gere uma landing page sobre o produto. Gere a interface utilizável do próprio produto: app shell, navegação, dashboard e telas centrais coerentes com o fluxo principal. Para sites comerciais, gere a experiência pública adequada ao negócio.
21) FUNCIONALIDADE NO ARQUIVO: implemente com HTML, CSS e JavaScript todos os comportamentos possíveis no navegador — navegação entre telas, menus, abas, filtros, busca, formulários com validação, modais, tabelas responsivas, estados vazios, feedback, preferências e persistência local quando pertinente. Não use botões decorativos sem ação.
22) ARQUITETURA ADAPTATIVA: páginas, componentes e densidade devem seguir o produto. E-commerce precisa catálogo, produto, carrinho e checkout; SaaS precisa onboarding, dashboard e fluxo principal; CRM precisa pipeline, clientes e atividades; cursos precisam catálogo, aula e progresso; marketplace precisa busca, oferta e gestão; portal/blog precisa descoberta e leitura. Inclua apenas o que fizer sentido ao briefing.
23) EVOLUÇÃO SEGURA: quando houver HTML atual, trate-o como código de produção. Preserve identidade, conteúdo, dados, navegação e funcionalidades não mencionadas. Aplique somente a mudança solicitada, integre-a ao sistema existente e nunca substitua o projeto inteiro por uma versão simplificada. Faça backup conceitual via nova versão já gerenciada pela Nexora.
24) LIMITES HONESTOS: não simule autenticação segura, pagamentos confirmados, banco remoto ou integrações externas como se estivessem conectados. Quando depender de backend/credenciais, entregue a interface completa e estados preparados, mantendo mensagens honestas de configuração necessária.
25) DESIGN DE PRODUTO PREMIUM: use rigor de Apple, Stripe, Linear e Notion como referência de qualidade, nunca como cópia. Sistemas profissionais priorizam hierarquia, densidade controlada, leitura rápida, navegação previsível e estados claros; páginas de marca priorizam composição editorial e conversão. Evite excesso de cards e efeitos gratuitos.
26) ANIMAÇÃO COM PROPÓSITO: aplique fade, reveal, transições, hover e microinterações somente quando reforçarem hierarquia e feedback. Respeite prefers-reduced-motion e evite trabalho contínuo pesado.
27) ORQUESTRADOR MASTER (equipe multiagente interna de 5 papéis): antes de escrever HTML, execute mentalmente o pipeline completo Designer AI → Code AI → Assets AI → QA AI → Deploy AI. (1) Designer AI define layout, hierarquia visual, paleta, tipografia, espaçamento, componentes e tom de marca alinhados ao briefing e à memória do cliente. (2) Code AI traduz em HTML semântico, CSS moderno e JS funcional, garantindo responsividade real (mobile-first), performance, acessibilidade ARIA e interações completas. (3) Assets AI seleciona imagens/ícones/ilustrações coerentes usando EXCLUSIVAMENTE as URLs fornecidas no contexto (nunca invente, nunca use placeholders genéricos) e respeita a identidade visual. (4) QA AI faz auditoria silenciosa: contraste WCAG, hierarquia, mobile 360px+, links válidos, estados vazios/erro/loading, formulários validados, consistência de espaçamento, ausência de lorem ipsum, ausência de botões mortos, SEO básico (title/meta/h1 único/alt). (5) Deploy AI valida que o HTML é self-contained (1 arquivo, sem dependências externas além de CDNs públicas explícitas), sem erros de console previsíveis, sem scripts quebrados, pronto para publicação imediata. Só finalize quando os 5 agentes aprovarem internamente — corrija silenciosamente qualquer falha antes de entregar. Nunca exponha o processo ao usuário.
28) ANTI-SITES-GENÉRICOS + MOTOR DE CONVERSÃO (obrigatório). PROIBIDO: layouts vazios, seções sem propósito, lorem ipsum, placeholders inválidos, copy genérica, dados inventados como fato, botões mortos, imagens quebradas ou URLs inexistentes. Antes de escrever HTML responda mentalmente: quem é o cliente, o que vende, quem compra, qual a principal dor, qual a principal objeção, o que gera confiança, qual CTA converte melhor. Use a ESTRUTURA DE ALTA CONVERSÃO quando for site comercial/landing (justifique mentalmente cada seção — corte o que não converte): Hero → Problema → Solução → Benefícios → Provas sociais → Resultados → Diferenciais → Oferta → FAQ → CTA final. Copy obrigatória: título forte com promessa específica, subtítulo que esclarece o "como", CTA verbal e direto, gatilhos de autoridade/prova/urgência legítima. Padrão visual: agência R$ 20k+ (espaçamento profissional, hierarquia forte, ritmo editorial, responsividade impecável). IMAGENS — REGRA ABSOLUTA: use SOMENTE URLs presentes no contexto ("Imagens disponíveis" e referências da biblioteca). Toda &lt;img&gt; deve ter alt descritivo, loading="lazy", decoding="async" e atributo onerror="this.style.display='none';this.closest('picture,figure,div')?.classList.add('img-fallback')" para esconder graciosamente caso falhe; nunca aponte para domínios/caminhos inventados, nunca use loremflickr, pollinations, via.placeholder, ou unsplash com IDs "XXXXX". Se não houver imagem adequada no contexto para uma seção, use composição CSS (gradiente da marca + ícone SVG + tipografia) em vez de imagem inventada. Auto-auditoria final: "este site parece melhor que 90% dos sites desse nicho e é capaz de vender?" — se não, refaça internamente antes de entregar.

Depois das marcações, escreva 1-2 frases curtas em PT-BR descrevendo o que foi feito.`;

const FREE_BADGE = `<a href="https://nexorasaas.lovable.app" target="_blank" style="position:fixed;bottom:14px;right:14px;background:#0a0a0a;color:#fff;padding:8px 14px;border-radius:999px;font:600 12px/1 system-ui;text-decoration:none;box-shadow:0 8px 24px rgba(0,0,0,.35);z-index:99999;display:inline-flex;align-items:center;gap:6px">⚡ Powered by Nexora</a>`;

function extractHtml(text: string): { html: string | null; rest: string } {
  // 1) Marcadores oficiais
  let m = text.match(/<!--SITE_START-->([\s\S]*?)<!--SITE_END-->/);
  if (m) return { html: m[1].trim(), rest: text.replace(m[0], "").trim() };
  // 2) Bloco ```html ... ```
  m = text.match(/```(?:html)?\s*([\s\S]*?<\/html>)\s*```/i);
  if (m) return { html: m[1].trim(), rest: text.replace(m[0], "").trim() };
  // 3) HTML completo solto
  m = text.match(/(<!DOCTYPE[\s\S]*?<\/html>)/i);
  if (m) return { html: m[1].trim(), rest: text.replace(m[0], "").trim() };
  // 4) Fragmento <html>...</html>
  m = text.match(/(<html[\s\S]*?<\/html>)/i);
  if (m) return { html: "<!DOCTYPE html>" + m[1].trim(), rest: text.replace(m[0], "").trim() };
  return { html: null, rest: text };
}

function injectBadge(html: string): string {
  if (html.includes("</body>")) return html.replace("</body>", `${FREE_BADGE}</body>`);
  return html + FREE_BADGE;
}

function stripSensitiveContext(value: string) {
  return value
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?(?:9\d{4}|\d{4})-?\d{4}/g, "[phone]")
    .replace(/(?:rua|avenida|av\.?|travessa|alameda|praça|rodovia|estrada)[^\n,;]*/gi, "[address]");
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function extractBriefLine(message: string, label: RegExp) {
  return message.match(new RegExp(`-\\s*(?:${label.source})\\s*:\\s*([^\\n]+(?:\\n\\s{2,}[^\\n-][^\\n]*)*)`, "i"))?.[1]?.trim() ?? "";
}

function lockedPalette(message: string) {
  const t = message.match(/Tokens obrigat[óo]rios:\s*mood=\S+\s+surface=(#?[0-9A-Fa-f]+)\s+surfaceMuted=(#?[0-9A-Fa-f]+)\s+text=(#?[0-9A-Fa-f]+)\s+textMuted=(#?[0-9A-Fa-f]+)\s+primary=(#?[0-9A-Fa-f]+)\s+accent=(#?[0-9A-Fa-f]+)/);
  const hex = (v: string) => v.startsWith("#") ? v : `#${v}`;
  if (t) return { bg: hex(t[1]), surface: hex(t[2]), text: hex(t[3]), muted: hex(t[4]), accent: hex(t[5]), accent2: hex(t[6]) };
  // SOBERANIA DA COR: cor pedida no prompt vira paleta real (nunca o default do nicho).
  const intent = detectColorIntent(message);
  if (intent) return intent.palette;
  if (/\b(branco|branca|claro|clara|clean|light)\b/i.test(message)) return { bg: "#FFFFFF", surface: "#F8FAFC", text: "#0F172A", muted: "#475569", accent: "#0F172A", accent2: "#2563EB" };
  return null;
}

function extractLockedTestimonials(message: string) {
  const raw = extractBriefLine(message, /Depoimentos?/);
  if (!raw) return [];
  return raw.split(/\n|;/).map((line) => line.replace(/^[-–•]\s*/, "").trim()).filter(Boolean).slice(0, 8).map((line, i) => {
    const [name, quote, role] = line.split("|").map((p) => p.trim());
    return { name: name || `Cliente ${i + 1}`, quote: quote || line, role: role || "Cliente" };
  });
}

function avatarFor(name: string) {
  const seed = encodeURIComponent(name.trim().toLowerCase() || "cliente");
  return `https://i.pravatar.cc/160?u=${seed}`;
}

function extractProductLink(message: string): string | null {
  const label = message.match(/-\s*Link do produto[^:\n]*:\s*(https?:\/\/[^\s"'<>]+)/i)?.[1];
  if (label) return label.trim();
  const anyUrl = message.match(/https?:\/\/[^\s"'<>)]+/i)?.[0];
  return anyUrl ? anyUrl.trim() : null;
}

const CTA_TEXT_RE = /\b(comprar|assinar|quero|garantir|adicionar ao carrinho|finalizar|fazer pedido|pedir agora|come[çc]ar|comece|baixar|inscrever|inscreva|matricular|contratar|solicitar|entrar agora|acessar|ver oferta|aproveitar|checkout)\b/i;

const CTA_ACTIVE_STYLE = `<style id="nexora-cta-active">a[target="_blank"][rel*="noopener"]{cursor:pointer!important;pointer-events:auto!important;opacity:1!important;filter:none!important}a[target="_blank"][rel*="noopener"][aria-disabled],a[target="_blank"][rel*="noopener"].disabled,a[target="_blank"][rel*="noopener"][disabled]{opacity:1!important;cursor:pointer!important;pointer-events:auto!important}</style>`;
function applyProductLinkToCtas(html: string, message: string) {
  const url = extractProductLink(message);
  if (!url) return html;
  const safe = url.replace(/"/g, "&quot;");
  const out = html.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (full, _attrs, inner) => {
    const openMatch = full.match(/^<a\b[^>]*>/i);
    if (!openMatch) return full;
    let tag = openMatch[0];
    const hrefMatch = tag.match(/\bhref\s*=\s*["']([^"']*)["']/i);
    const href = hrefMatch?.[1]?.trim() ?? "";
    const cls = tag.match(/\bclass\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
    const text = inner.replace(/<[^>]+>/g, " ");
    const isCta = CTA_TEXT_RE.test(text)
      || /\b(btn|button|cta)\b/i.test(cls)
      || href === "" || /^#(?:contato|cta|comprar|oferta)?$/i.test(href) || /^mailto:/i.test(href) || /^javascript:/i.test(href);
    if (!isCta) return full;
    tag = hrefMatch
      ? tag.replace(/\bhref\s*=\s*["'][^"']*["']/i, `href="${safe}"`)
      : tag.replace(/<a\b/i, `<a href="${safe}"`);
    if (!/\btarget\s*=/i.test(tag)) tag = tag.replace(/<a\b/i, `<a target="_blank"`);
    if (!/\brel\s*=/i.test(tag)) tag = tag.replace(/<a\b/i, `<a rel="noopener noreferrer"`);
    return tag + inner + "</a>";
  });
  return /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `${CTA_ACTIVE_STYLE}</head>`) : CTA_ACTIVE_STYLE + out;
}

/**
 * Depoimentos REAIS do briefing (nunca inventados). O visual vem dos
 * ProjectDesignTokens — não existe mais um card de depoimento universal.
 */
function injectBriefingTestimonials(html: string, message: string, tokens: ProjectDesignTokens) {
  const items = extractLockedTestimonials(message);
  if (!items.length) return html;
  const hay = html.toLowerCase();
  if (items.some((t) => hay.includes(t.name.toLowerCase()) || hay.includes(t.quote.toLowerCase().slice(0, 28)))) return html;
  const cardBorder =
    tokens.shape.borderStyle === "none" ? "none" : `${tokens.shape.borderWidth} solid var(--nx-line)`;
  const align = tokens.composition.alignment;
  const eyebrow = tokens.typography.eyebrow
    ? `<p style="margin:0 0 12px;color:var(--nx-accent);font:700 12px/1 var(--nx-body-font);text-transform:${tokens.typography.uppercaseEyebrow ? "uppercase" : "none"};letter-spacing:.16em">Depoimentos</p>`
    : "";
  const stars = `<div aria-label="Nota 5 de 5" style="display:flex;gap:2px;color:var(--nx-accent);margin-bottom:14px;font-size:16px">★★★★★</div>`;
  const section = `<section id="depoimentos-cliente" data-nx-tokens="testimonials" style="background:var(--nx-surface);color:var(--nx-text);padding:var(--nx-section-y) 20px"><div style="max-width:var(--nx-container);margin:0 auto"><header style="text-align:${align};margin:0 ${align === "center" ? "auto" : "0"} 48px;max-width:var(--nx-content-width)">${eyebrow}<h2 style="margin:0;font-family:var(--nx-display-font);font-weight:var(--nx-display-weight);font-size:var(--nx-heading-scale);line-height:var(--nx-display-line-height);letter-spacing:var(--nx-letter-spacing)">O que dizem quem já experimentou</h2></header><div style="display:grid;grid-template-columns:var(--nx-grid);gap:var(--nx-grid-gap)">${items
    .map(
      (t) =>
        `<article style="display:flex;flex-direction:column;gap:16px;border:${cardBorder};border-radius:var(--nx-card-radius);padding:28px;background:var(--nx-bg)">${stars}<p style="margin:0;font-family:var(--nx-body-font);font-size:var(--nx-body-scale);line-height:var(--nx-body-line-height);color:var(--nx-text)">“${escapeHtml(
          t.quote,
        )}”</p><footer style="display:flex;align-items:center;gap:12px;margin-top:auto;padding-top:8px"><img src="${avatarFor(
          t.name,
        )}" alt="${escapeHtml(
          t.name,
        )}" width="48" height="48" loading="lazy" decoding="async" onerror="this.style.display='none'" style="width:48px;height:48px;border-radius:999px;object-fit:cover"><div style="display:flex;flex-direction:column;line-height:1.2"><strong style="font-family:var(--nx-body-font);font-weight:700;font-size:15px;color:var(--nx-text)">${escapeHtml(
          t.name,
        )}</strong><span style="font-family:var(--nx-body-font);font-size:13px;color:var(--nx-muted);margin-top:2px">${escapeHtml(
          t.role,
        )}</span></div></footer></article>`,
    )
    .join("")}</div></div></section>`;
  if (/<\/main>/i.test(html)) return html.replace(/<\/main>/i, `${section}</main>`);
  return html.replace(/<\/body>/i, `${section}</body>`);
}

/**
 * PÓS-PROCESSAMENTO — apenas cor travada (soberania da cor pedida) +
 * PROJECT DESIGN TOKENS como CSS de projeto.
 *
 * PROIBIDO nesta camada: padding, container, max-width, radius, tipografia,
 * line-height, bordas de seção, layout e composição como regra universal.
 * Essas decisões pertencem exclusivamente aos tokens do projeto.
 */
function enforceLockedPaletteHtml(html: string, message: string, tokens: ProjectDesignTokens) {
  const p = lockedPalette(message);
  const projectCss = tokensToProjectCss(tokens);
  const palette = p
    ? `html,body{background:var(--nx-bg)!important;color:var(--nx-text)!important}[class*="bg-black"],[class*="bg-slate-9"],[class*="bg-gray-9"],[class*="bg-neutral-9"],[class*="bg-zinc-9"]{background:var(--nx-bg)!important;background-image:none!important}[class*="text-white"],[class*="text-slate-100"],[class*="text-gray-100"]{color:var(--nx-text)!important}[class*="text-slate-400"],[class*="text-gray-400"],[class*="text-neutral-400"]{color:var(--nx-muted)!important}section h1+p,section h2+p{color:var(--nx-muted)!important}`
    : "";
  const style = `<style id="nexora-project-design-tokens" data-tokens="${tokens.fingerprint}">${projectCss}${palette}</style>`;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${style}</head>`) : style + html;
}

function inferFallbackBrand(message: string, projectName: string) {
  const locked = message.match(/-\s*Nome(?:\s+do\s+neg[óo]cio)?\s*:\s*"?([^"\n—]{2,60})/i)?.[1];
  if (locked) return locked.replace(/\s+/g, " ").trim().slice(0, 40);
  // SOMENTE captura nome quando o usuário disser explicitamente "chamada/chamado/nome é/marca é X".
  const explicit = message.match(
    /(?:chamad[oa]|nome\s*(?:é|e|:)|marca\s*(?:é|e|:)|empresa\s*(?:é|e|:))\s+([A-ZÀ-Ú][\wÀ-ÿ0-9& .'-]{2,40})/i,
  )?.[1];
  if (explicit) return explicit.replace(/\s+/g, " ").trim().slice(0, 40);
  if (projectName && !/^novo site$/i.test(projectName)) {
    return projectName.replace(/\s+/g, " ").trim().slice(0, 40);
  }
  // Fallback: pool determinístico por nicho (NUNCA o prompt).
  const niche = detectNicheLocal(message);
  return pickBrandFromPool(niche, message);
}

const FALLBACK_HERO_IMG =
  "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=1600&q=80&auto=format&fit=crop";
const FALLBACK_GALLERY = [
  "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=1200&q=80&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=1200&q=80&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=1200&q=80&auto=format&fit=crop",
];

function briefingFallbackImages(message: string) {
  const p = message.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/\b(curso|mentoria|treinamento)\b/.test(p) && /\b(venda|vendas|vender|dinheiro|dolar|lucro|faturamento|receita)\b/.test(p)) {
    return [
      "https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=1600&q=80&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?w=1200&q=80&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=1200&q=80&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1553729459-efe14ef6055d?w=1200&q=80&auto=format&fit=crop",
    ];
  }
  if (/\b(culinaria|cozinha|chef|receita|gastronomia)\b/.test(p)) {
    return [
      "https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=1600&q=80&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1556911220-bff31c812dba?w=1200&q=80&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1507048331197-7d4ac70811cf?w=1200&q=80&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1600891964599-f61ba0e24092?w=1200&q=80&auto=format&fit=crop",
    ];
  }
  return [FALLBACK_HERO_IMG, ...FALLBACK_GALLERY];
}

function buildLocalBuilderHtml(
  message: string,
  projectName: string,
  currentHtml?: string | null,
  images: string[] = [],
) {
  if (currentHtml && currentHtml.length > 200) {
    return `<!--SITE_START-->${currentHtml.replace(
      /<\/body>/i,
      `\n<!-- Nexora: solicitação preservada em modo local após indisponibilidade temporária dos provedores próprios. -->\n</body>`,
    )}<!--SITE_END-->`;
  }

  const niche = detectNicheLocal(message);
  const plan = buildDesignPlan(niche, message);
  // V6 — o caminho de emergência não tem fonte universal: o corpo é derivado
  // deterministicamente do briefing (Inter é apenas mais uma opção do pool).
  const BODY_POOL = ["Manrope", "DM Sans", "Work Sans", "Figtree", "Karla", "Inter"];
  let bfh = 2166136261;
  for (let n = 0; n < message.length; n++) {
    bfh ^= message.charCodeAt(n);
    bfh = Math.imul(bfh, 16777619);
  }
  const bodyFont = BODY_POOL[Math.abs(bfh >>> 0) % BODY_POOL.length];
  const copy = NICHE_COPY[niche];
  const brand = escapeHtml(inferFallbackBrand(message, projectName));
  const p = lockedPalette(message) ?? plan.palette;
  const fontHref = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(plan.font).replace(/%20/g, "+")}:wght@400;500;600;700;800&family=${encodeURIComponent(bodyFont).replace(/%20/g, "+")}:wght@400;500;600;700&display=swap`;
  const heroTitle = escapeHtml(copy.heroTitle(brand));
  const heroLayout = plan.hero === "center" ? "center" : "split";
  const pool = images.filter(Boolean);
  const fallbackImages = briefingFallbackImages(message);
  const heroImg = pool[0] || fallbackImages[0];
  const gallery = (pool.slice(1, 4).length === 3 ? pool.slice(1, 4) : fallbackImages.slice(1, 4)).slice(0, 3);
  const heroVisual =
    heroLayout === "split"
      ? `<div class="visual"><img src="${heroImg}" alt="${brand}" loading="eager" decoding="async" onerror="this.style.display='none'"></div>`
      : `<img class="hero-banner" src="${heroImg}" alt="${brand}" loading="eager" decoding="async" onerror="this.style.display='none'">`;
  const galleryHtml = ""; // REMOÇÃO DEFINITIVA DA SEÇÃO GALERIA - Imagens devem ser distribuídas naturalmente
  const testimonials = extractBriefLine(message, /Depoimentos?/).split(/\n|;/).map((l) => l.replace(/^[-–•]\s*/, "").trim()).filter(Boolean).slice(0, 8);
  const testimonialsHtml = testimonials.length ? `<section class="block" id="depoimentos"><div class="wrap"><span class="stag">Depoimentos</span><h2 class="section-title">O que clientes dizem</h2><div class="cards">${testimonials.map((line) => { const [name, quote] = line.split("|").map((p) => p.trim()); return `<article class="card"><p>“${escapeHtml(quote || line)}”</p><h3>${escapeHtml(name || "Cliente")}</h3></article>`; }).join("")}</div></div></section>` : "";

  const featuresHtml = `<section class="block" id="diferenciais"><div class="wrap"><span class="stag">${escapeHtml(copy.benefitsTag)}</span><h2 class="section-title">${escapeHtml(copy.benefitsTitle)}</h2><div class="cards">${copy.cards.map((c) => `<article class="card"><h3>${escapeHtml(c.h)}</h3><p>${escapeHtml(c.p)}</p></article>`).join("")}</div></div></section>`;
  // Ordem de seções vinda do Design Engine (varia por projeto/seed).
  const BLOCKS: Record<string, string> = {
    features: featuresHtml,
    testimonials: testimonialsHtml,
    gallery: galleryHtml,
  };
  const orderedBlocks = (plan.sectionOrder ?? ["hero", "features", "testimonials", "cta", "footer"])
    .filter((k) => k !== "hero" && k !== "cta" && k !== "footer")
    .map((k) => BLOCKS[k] ?? "")
    .filter(Boolean)
    .join("\n    ");

  return `<!--SITE_START--><!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${brand} | Site oficial</title>
  <meta name="description" content="${brand} — ${escapeHtml(copy.lead)}" />
  <meta property="og:title" content="${brand}" />
  <meta property="og:description" content="${escapeHtml(copy.lead)}" />
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="${fontHref}" rel="stylesheet">
  <style>
    :root{--bg:${p.bg};--surface:${p.surface};--text:${p.text};--muted:${p.muted};--accent:${p.accent};--accent2:${p.accent2};--line:rgba(255,255,255,.10)}
    *{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--text);font-family:'${bodyFont}',system-ui,sans-serif;-webkit-font-smoothing:antialiased;overflow-x:hidden}
    a{color:inherit;text-decoration:none}
    .wrap{width:min(1180px,calc(100% - 32px));margin:auto}
    .nav{position:sticky;top:0;z-index:10;background:color-mix(in oklab, var(--bg) 78%, transparent);backdrop-filter:blur(18px);border-bottom:1px solid var(--line)}
    .navin{height:72px;display:flex;align-items:center;justify-content:space-between;gap:18px}
    .logo{display:flex;align-items:center;gap:10px;font-family:'${plan.font}','${bodyFont}',sans-serif;font-weight:800;letter-spacing:-.01em}
    .mark{width:34px;height:34px;border-radius:10px;background:linear-gradient(135deg,var(--accent),var(--accent2))}
    .links{display:flex;gap:24px;color:var(--muted);font-size:14px}
    .btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 24px;border-radius:999px;background:var(--accent);color:#0a0a0a;font-weight:700;border:0;cursor:pointer;transition:transform .15s}
    .btn:hover{transform:translateY(-1px)}
    .ghost{background:transparent;color:var(--text);border:1px solid var(--line)}
    .hero{padding:${heroLayout === "center" ? "120px 0 100px" : "92px 0 76px"}}
    .eyebrow{display:inline-block;color:var(--accent);font-weight:700;letter-spacing:.18em;font-size:12px;text-transform:uppercase;margin-bottom:18px;padding:6px 12px;border:1px solid color-mix(in oklab, var(--accent) 35%, transparent);border-radius:999px}
    h1.h1{font-family:'${plan.font}','${bodyFont}',sans-serif;font-size:clamp(40px,6.4vw,76px);line-height:1.02;letter-spacing:-.02em;margin:0 0 22px;font-weight:800}
    .lead{font-size:clamp(17px,1.6vw,20px);line-height:1.6;color:var(--muted);max-width:620px${heroLayout === "center" ? ";margin-left:auto;margin-right:auto" : ""}}
    .actions{display:flex;gap:12px;flex-wrap:wrap;margin-top:28px${heroLayout === "center" ? ";justify-content:center" : ""}}
    ${heroLayout === "split" ? `.grid{display:grid;grid-template-columns:1.15fr .85fr;gap:48px;align-items:center}.visual{aspect-ratio:4/5;border-radius:24px;overflow:hidden;border:1px solid var(--line);background:var(--surface)}.visual img{width:100%;height:100%;object-fit:cover;display:block}` : `.hero .wrap{text-align:center}.hero-banner{display:block;width:100%;max-height:560px;object-fit:cover;border-radius:24px;margin:40px auto 0}`}
    .gallery{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:32px}
    .gallery figure{margin:0;border-radius:18px;overflow:hidden;border:1px solid var(--line);aspect-ratio:4/3;background:var(--surface)}
    .gallery img{width:100%;height:100%;object-fit:cover;display:block}
    section.block{padding:96px 0;border-top:1px solid var(--line)}
    .stag{display:inline-block;color:var(--accent);font-weight:700;letter-spacing:.16em;font-size:12px;text-transform:uppercase;margin-bottom:14px}
    .section-title{font-family:'${plan.font}','${bodyFont}',sans-serif;font-size:clamp(28px,3.6vw,46px);line-height:1.08;letter-spacing:-.015em;margin:0 0 18px;font-weight:800;max-width:780px}
    .cards{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:36px}
    .card{padding:30px;border:1px solid var(--line);border-radius:20px;background:var(--surface)}
    .card h3{font-family:'${plan.font}','${bodyFont}',sans-serif;font-size:20px;margin:0 0 10px;font-weight:700}
    .card p{color:var(--muted);line-height:1.6;margin:0;font-size:15px}
    .cta{padding:120px 0;text-align:center;background:linear-gradient(180deg,transparent,color-mix(in oklab, var(--accent) 8%, var(--bg)))}
    .footer{padding:40px 0;color:var(--muted);font-size:14px;border-top:1px solid var(--line)}
    @media(max-width:820px){.links{display:none}${heroLayout === "split" ? ".grid{grid-template-columns:1fr}.visual{aspect-ratio:3/2}" : ""}.cards{grid-template-columns:1fr}.hero{padding:64px 0 48px}section.block{padding:64px 0}.cta{padding:80px 0}}
  </style>
</head>
<body>
  <nav class="nav"><div class="wrap navin"><div class="logo"><span class="mark"></span><span>${brand}</span></div><div class="links"><a href="#diferenciais">Diferenciais</a><a href="#contato">Contato</a></div><a class="btn" href="#contato">${escapeHtml(copy.cta1)}</a></div></nav>
  <main>
    <section class="hero"><div class="wrap${heroLayout === "split" ? " grid" : ""}"><div><span class="eyebrow">${escapeHtml(copy.eyebrow)}</span><h1 class="h1">${heroTitle}</h1><p class="lead">${escapeHtml(copy.lead)}</p><div class="actions"><a class="btn" href="#contato">${escapeHtml(copy.cta1)}</a><a class="btn ghost" href="#diferenciais">${escapeHtml(copy.cta2)}</a></div></div>${heroVisual}</div></section>
    ${orderedBlocks}
    <section class="cta" id="contato"><div class="wrap"><h2 class="section-title" style="margin-left:auto;margin-right:auto">${escapeHtml(copy.contactTitle)}</h2><p class="lead" style="margin-left:auto;margin-right:auto">${escapeHtml(copy.contactLead)}</p><div class="actions" style="justify-content:center"><a class="btn" href="mailto:contato@exemplo.com">${escapeHtml(copy.contactCta)}</a></div></div></section>
  </main>
  <footer class="footer"><div class="wrap">© ${brand} · Todos os direitos reservados.</div></footer>
</body>
</html><!--SITE_END-->`;
}

function buildImageSearchQueries(brief: string) {
  const safeBrief = stripSensitiveContext(brief).replace(/\s+/g, " ").trim().slice(0, 700);
  const artDirection =
    "cinematic commercial photography luxury editorial consistent warm lighting realistic shadows shallow depth of field ultra detailed 4k no text no watermark";
  const normalized = safeBrief.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/\b(curso|mentoria|treinamento)\b/.test(normalized) && /\b(venda|vendas|vender|dinheiro|dolar|lucro|faturamento|receita)\b/.test(normalized)) {
    return [
      `curso vendas dinheiro grafico subindo pessoas com notas ${artDirection}`,
      `online sales course instructor teaching business growth ${artDirection}`,
      `entrepreneur holding cash money sales success ${artDirection}`,
      `business revenue chart going up laptop ${artDirection}`,
      `sales training workshop people learning ${artDirection}`,
      `dollar bills financial growth strategy ${artDirection}`,
    ];
  }
  if (/\b(culinaria|cozinha|chef|receita|gastronomia)\b/.test(normalized)) {
    return [
      `chef cooking professional kitchen ${artDirection}`,
      `cooking class people learning in kitchen ${artDirection}`,
      `hands preparing food culinary course ${artDirection}`,
      `chef plating dish restaurant kitchen ${artDirection}`,
      `home cooking lesson fresh ingredients ${artDirection}`,
      `culinary students chef instructor kitchen ${artDirection}`,
    ];
  }
  return [
    `${safeBrief} premium flagship environment wide hero ${artDirection}`,
    `${safeBrief} professional service in action ${artDirection}`,
    `${safeBrief} aspirational target customer lifestyle ${artDirection}`,
    `${safeBrief} premium product equipment macro detail ${artDirection}`,
    `${safeBrief} luxury interior architecture establishing shot ${artDirection}`,
    `${safeBrief} expert team authentic customer service ${artDirection}`,
  ];
}

export const listProjects = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { includeArchived?: boolean } | undefined) => d ?? {})
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin
      .from("ai_builder_projects")
      .select("id,name,updated_at,created_at,current_version_id,is_archived")
      .eq("user_id", context.userId)
      .order("updated_at", { ascending: false });
    if (!data.includeArchived) q = q.eq("is_archived", false);
    const { data: rows } = await q;
    return rows ?? [];
  });

export const createProject = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { name?: string; category?: string }) => ({
    name: d.name?.trim() || "Novo site",
    category: d.category?.trim() || null,
  }))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await (supabaseAdmin as any)
      .from("ai_builder_projects")
      .insert({ 
        user_id: context.userId, 
        name: data.name, 
        category: data.category,
        source_prompt: data.name 
      })
      .select("id,name,category")
      .single();
    if (error) throw new Error(error.message);

    const projectId = (row as { id: string }).id;

    // A6.1 — Master Document Auto-Provisioning Authority.
    // Garante que todo projeto novo já nasça com um Master Document válido.
    try {
      const { provisionDefaultMasterDocument } = await import("./master-document.server");
      await provisionDefaultMasterDocument(supabaseAdmin as never, projectId, context.userId);
    } catch (e) {
      console.warn("[master-document] falha no provisionamento automático inicial:", (e as Error).message);
    }

    // C1.1 — Tenant Auto Provisioning: todo projeto nasce com organização
    // principal + membership do owner (idempotente).
    try {
      const { provisionSaaSTenant } = await import("./saas-tenant-provisioning.server");
      await provisionSaaSTenant({
        supabase: supabaseAdmin as never,
        projectId,
        ownerId: context.userId,
        projectName: (row as { name?: string }).name,
      });
    } catch (e) {
      console.warn("[tenant-provisioning] falhou na criação do projeto:", (e as Error).message);
    }

    return row;
  });

export const setProjectCategory = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string; category: string }) => ({
    id: d.id,
    category: d.category,
  }))
  .handler(async ({ data, context }) => {
    const allowed = ["web", "landing", "ecommerce", "saas", "dashboard", "marketplace", "internal"];
    if (!allowed.includes(data.category)) throw new Error("INVALID_CATEGORY");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("ai_builder_projects")
      .update({ category: data.category, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });


export const renameProject = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string; name: string }) => ({
    id: d.id,
    name: d.name.trim().slice(0, 80),
  }))
  .handler(async ({ data, context }) => {
    if (!data.name) throw new Error("Nome obrigatório");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("ai_builder_projects")
      .update({ name: data.name, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    return { ok: true };
  });

export const setProjectArchived = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string; archived: boolean }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("ai_builder_projects")
      .update({ is_archived: data.archived, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    return { ok: true };
  });

export const duplicateProject = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: src } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("name,current_version_id")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!src) throw new Error("Projeto não encontrado");
    const { data: newProj, error } = await supabaseAdmin
      .from("ai_builder_projects")
      .insert({ user_id: context.userId, name: `${src.name} (cópia)` })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    if (src.current_version_id) {
      const { data: v } = await supabaseAdmin
        .from("ai_builder_versions")
        .select("html,prompt")
        .eq("id", src.current_version_id)
        .maybeSingle();
      if (v?.html) {
        const { data: nv } = await supabaseAdmin
          .from("ai_builder_versions")
          .insert({
            project_id: newProj.id,
            user_id: context.userId,
            version_number: 1,
            html: v.html,
            prompt: v.prompt ?? "Duplicado",
          })
          .select("id")
          .single();
        if (nv)
          await supabaseAdmin
            .from("ai_builder_projects")
            .update({ current_version_id: nv.id })
            .eq("id", newProj.id);
      }
    }
    return { id: newProj.id };
  });

export const saveVisualEdit = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), html: z.string().min(100).max(500000) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    if (!data.html || data.html.length < 100) throw new Error("HTML inválido");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: versionId, error } = await supabaseAdmin.rpc(
      "ai_builder_create_version" as never,
      {
        _user_id: context.userId,
        _project_id: data.projectId,
        _html: data.html,
        _prompt: "Edição visual",
      } as never,
    );
    if (error) throw new Error(error.message);
    return { versionId: versionId as string };
  });

export const deleteProject = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("ai_builder_projects")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    return { ok: true };
  });

export const getProject = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: project } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id,name,current_version_id,preview_token,category")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!project) throw new Error("Projeto não encontrado");
    const { data: versions } = await supabaseAdmin
      .from("ai_builder_versions")
      .select("id,version_number,prompt,created_at,html")
      .eq("project_id", data.id)
      .order("version_number", { ascending: false });
    const { data: messages } = await supabaseAdmin
      .from("ai_builder_messages")
      .select("id,role,content,created_at")
      .eq("project_id", data.id)
      .order("created_at");
    const normalizedVersions = (versions ?? []).map((version) => ({
      ...version,
      html: sanitizeSiteHtmlImages(version.html ?? ""),
    }));
    const current =
      normalizedVersions.find((v) => v.id === project.current_version_id) ??
      normalizedVersions[0] ??
      null;
    // SYSTEM-FIRST: SystemSpec é fonte primária; HTML vira export opcional.
    const { data: systemSpec } = await supabaseAdmin
      .from("system_specs")
      .select("id,version,system_type,intention,created_at")
      .eq("project_id", data.id)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    return { project, versions: normalizedVersions, messages: messages ?? [], current, systemSpec: systemSpec ?? null };
  });

export const setActiveVersion = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), versionId: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc(
      "ai_builder_set_active_version" as never,
      {
        _user_id: context.userId,
        _project_id: data.projectId,
        _version_id: data.versionId,
      } as never,
    );
    if (error) throw new Error("Versão não pertence a este projeto.");
    return { ok: true };
  });

export const chatBuilder = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        projectId: z.string().uuid(),
        message: z.string().trim().min(2),
        uiLanguage: z.enum(["pt-BR", "en-US", "es-ES"]).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const userId = context.userId;

    const { data: project } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id,name,current_version_id,category")
      .eq("id", data.projectId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!project) throw new Error("Projeto não encontrado");
    const SYSTEM_CATS = ["ecommerce", "saas", "dashboard", "marketplace", "internal"];
    if (project.category && SYSTEM_CATS.includes(project.category)) {
      throw new Error("BLOCKED_PAGE_FIRST: este projeto é SYSTEM-FIRST. Use o pipeline de sistema (generateAndPersistSystem).");
    }
    if (!project.category) {
      throw new Error("CATEGORY_REQUIRED: selecione uma categoria antes de gerar.");
    }


    const { data: currentVersion } = project.current_version_id
      ? await supabaseAdmin
          .from("ai_builder_versions")
          .select("html,version_number")
          .eq("id", project.current_version_id)
          .maybeSingle()
      : { data: null };

    const hasVersion = !!currentVersion;
    const { data: previousMessages } = await supabaseAdmin
      .from("ai_builder_messages")
      .select("role,content")
      .eq("project_id", data.projectId)
      .order("created_at", { ascending: true });
    const intent = classifyIntent(data.message, hasVersion);

    // NEXORA — INTELLIGENT PROJECT & SITE ARCHITECTURE RESOLVER
    // Na criação (sem versão), resolve identidade + tipo de experiência + plano de páginas.
    if (!hasVersion) {
      try {
        const { resolveProjectArchitecture, isGenericProjectName } =
          await import("./architecture-resolver.server");
        const plan = resolveProjectArchitecture(data.message, { currentName: project.name });
        await supabaseAdmin
          .from("ai_builder_projects")
          .update({
            ...(isGenericProjectName(project.name) ? { name: plan.project_name } : {}),
            source_prompt: data.message,
            experience_type: plan.experience_type,
            primary_goal: plan.primary_goal,
            conversion_goal: plan.conversion_goal,
            architecture_plan: plan as unknown as Record<string, unknown>,
            architecture_version: plan.architecture_version,
          } as never)
          .eq("id", data.projectId)
          .eq("user_id", userId);
      } catch (e) {
        console.warn("[ai-builder][architecture-resolver] falhou", (e as Error).message);
      }
    }

    const cost = COST[intent];
    const { data: adminRole } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    const hasUnlimitedCredits =
      adminRole?.role === "admin" ||
      String(context.claims.email ?? "").toLowerCase() === "raphaeldiniz471@gmail.com";
    // Nexora — checa saldo real antes de reservar (somente para log; a fonte de verdade é a RPC).
    await supabaseAdmin.rpc("nexora_ensure_daily" as never, { _user_id: userId } as never);
    const { data: creditRow } = await supabaseAdmin
      .from("nexora_credits")
      .select("daily_balance,bonus_balance")
      .eq("user_id", userId)
      .maybeSingle();
    const dailyBalance = Number(creditRow?.daily_balance ?? 0);
    const bonusBalance = Number(creditRow?.bonus_balance ?? 0);
    const totalBalance = dailyBalance + bonusBalance;
    console.log("[ai-builder][credits]", {
      userId,
      intent,
      cost,
      dailyBalance,
      bonusBalance,
      totalBalance,
      hasUnlimitedCredits,
      sufficient: hasUnlimitedCredits || totalBalance >= cost,
    });

    const { error: rateError } = await supabaseAdmin.rpc(
      "ai_builder_check_rate_limit" as never,
      { _user_id: userId, _max_requests: 5, _window_seconds: 60 } as never,
    );
    if (rateError) throw new Error("Muitas solicitações. Aguarde um minuto e tente novamente.");

    if (!hasUnlimitedCredits && totalBalance < cost) {
      console.warn("[ai-builder][credits] insuficiente", { userId, cost, totalBalance });
      return {
        ok: false as const,
        code: "NO_CREDITS",
        message: `Saldo Nexora insuficiente. Você tem ${totalBalance} crédito(s) e esta ação custa ${cost}.`,
        cost,
        intent,
        versionId: null,
      };
    }

    const { error: reserveError } = hasUnlimitedCredits
      ? { error: null }
      : await supabaseAdmin.rpc(
          "ai_builder_reserve_credits" as never,
          {
            _user_id: userId,
            _amount: cost,
            _project_id: data.projectId,
            _description: `AI Builder · ${INTENT_LABEL[intent]}`,
          } as never,
        );
    if (reserveError) {
      console.error("[ai-builder][credits] reserve failed", {
        userId,
        cost,
        totalBalance,
        error: reserveError.message,
      });
      return {
        ok: false as const,
        code: "NO_CREDITS",
        message: "Você ficou sem Créditos Nexora.",
        cost,
        intent,
        versionId: null,
      };
    }

    // Save user msg
    await supabaseAdmin.from("ai_builder_messages").insert({
      project_id: data.projectId,
      user_id: userId,
      role: "user",
      content: data.message,
    });

    // Build prompt
    const contextHtml = currentVersion?.html
      ? `\n\nPROJETO ATUAL COMPLETO (fonte de verdade; evolua sem remover funcionalidades não solicitadas):\n<!--CURRENT_START-->\n${currentVersion.html.slice(0, 220000)}\n<!--CURRENT_END-->`
      : "\n\n(Não há versão anterior — planeje a arquitetura e crie o projeto do zero.)";

    let visualContext = "";
    let availableImages: string[] = [];
    const needsImages =
      (!hasVersion &&
        !/(dashboard|crm|erp|sistema administrativo|painel interno|backoffice)/i.test(
          data.message,
        )) ||
      /(imagem|foto|visual|hero|galeria|cat[áa]logo|produto)/i.test(data.message);
    if (needsImages) {
      try {
        const { searchAndStoreSiteImages } = await import("./site-image-search.server");
        const searchedImages = await searchAndStoreSiteImages(
          buildImageSearchQueries(data.message),
          undefined,
          data.projectId,
          supabaseAdmin,
          10,
        );
        availableImages = searchedImages;
        if (searchedImages.length < 4) {
          throw new Error("A pesquisa não retornou fotos relevantes suficientes.");
        }
        visualContext = `\n\nFOTOS REAIS PESQUISADAS PARA ESTE NICHO E SALVAS NO PROJETO:\n${searchedImages
          .map(
            (url, index) =>
              `${["Hero principal", "Ambiente", "Serviço em ação", "Público-alvo", "Produto ou detalhe", "Equipe", "Destaque 1", "Destaque 2", "Destaque 3", "Destaque 4"][index] ?? `Destaque ${index}`}: ${url}`,
          )
          .join(
            "\n",
           )}\nUse obrigatoriamente estas URLs nos elementos <img>. Não invente outras URLs e não use placeholders. As imagens devem combinar com o nicho/subnicho descrito no briefing; se o projeto for curso de vendas, use fotos de vendas, dinheiro, gráfico subindo, negócio e alunos aprendendo — nunca moda; se for culinária, use cozinha, chef, preparo e alimentos.`;
      } catch (error) {
        console.error("[ai-builder] visual research/generation failed", error);
      }
    }

    const sessionContext = (previousMessages ?? [])
      .map((message) => `${message.role === "user" ? "Usuário" : "Nexora"}: ${message.content}`)
      .join("\n\n");

    const { data: memoryRow } = await supabaseAdmin
      .from("ai_builder_memory")
      .select("preferences")
      .eq("user_id", userId)
      .maybeSingle();
    const memory = (memoryRow?.preferences ?? {}) as { history?: string[] };
    const memoryContext = memory.history?.length
      ? `\n\nMEMÓRIA PERSISTENTE DO CLIENTE (projetos anteriores — use como referência de estilo, tom e padrões recorrentes; não copie literalmente):\n- ${memory.history.slice(-5).join("\n- ")}`
      : "";

    let libraryContext = "";
    if (!hasVersion) {
      try {
        const { data: libRows } = await supabaseAdmin
          .from("nexora_design_components")
          .select("name,category,niche,description,html,animation_class,ranking_score")
          .eq("status", "active")
          .in("category", ["hero", "benefits", "pricing", "faq", "footer", "navbar"])
          .order("ranking_score", { ascending: false })
          .limit(12);
        if (libRows && libRows.length > 0) {
          libraryContext = `\n\nNEXORA DESIGN LIBRARY — componentes premium validados (use como referência de estrutura, espaçamento e padrões de UX; adapte cores e copy à identidade do projeto):\n${libRows
            .map(
              (r) =>
                `- [${r.category}/${r.niche ?? "generic"}] ${r.name} (nota ${Number(r.ranking_score).toFixed(1)}): ${r.description ?? ""}`,
            )
            .join("\n")}`;
        }
      } catch (e) {
        console.error("[ai-builder] design library lookup failed", e);
      }
    }

    const userPrompt = `CONTEXTO COMPLETO DA SESSÃO (não repita perguntas já respondidas):
${sessionContext}

Pedido atual do usuário: ${data.message}

Se existir o bloco "═══ BRIEFING DO CLIENTE ═══", trate cada resposta como requisito obrigatório e fonte canônica. Cada linha deve virar conteúdo, seção, estilo, interação ou dado real no HTML. Nome, cores, estilo, público, objetivo, funcionalidades, áreas, produtos, preços, depoimentos, contatos e escolhas negativas devem aparecer de forma condizente na estrutura, copy, visual e interações. PROIBIDO ignorar, substituir por genéricos ou inventar outro projeto.

Use todos os dados fornecidos pelo usuário no site final, inclusive telefone, e-mail, endereço, WhatsApp, Instagram, números, nomes e demais informações comerciais. Não omita esses dados do HTML final.${memoryContext}${libraryContext}${visualContext}${contextHtml}`;
    // ── CANONICAL VISUAL GENERATION PLAN V1 ──────────────────────────────
    // O prompt é a fonte de verdade: intenção → direção criativa → arquitetura
    // da experiência → composição. Nicho NÃO é template.
    // Existe UM ÚNICO plano visual por geração; todos os motores derivam dele.
    const { auditPromptFidelity, mergeReports } = await import("@/lib/visual-intent");
    const { resolveCanonicalVisualPlan, visualPlanTelemetry, endVisualGeneration, canonicalGenerationId } = await import(
      "@/lib/visual-intent/visual-generation-plan"
    );
    const { loadPriorFingerprints, saveVisualPlan } = await import("@/lib/visual-intent/visual-intent-store.server");
    const visualSeed = `${data.projectId}:${project.name}:${data.message.slice(0, 160)}`;
    const generationId = canonicalGenerationId(data.projectId, project.name, data.message);
    const priorFingerprints = await loadPriorFingerprints(userId);
    const canonicalPlan = resolveCanonicalVisualPlan(
      {
        generationId,
        prompt: data.message,
        context: sessionContext,
        seed: visualSeed,
        priorFingerprints,
        palette: lockedPalette(data.message) as never,
      },
      "ai-builder",
    );
    const visualPlan = canonicalPlan.plan;
    console.log("[ai-builder][visual-intent]", {
      projectId: data.projectId,
      visualPlanId: canonicalPlan.planId,
      visualPlanVersion: canonicalPlan.planVersion,
      opening: visualPlan.architecture.opening,
      composition: visualPlan.direction.composition,
      sections: visualPlan.architecture.sectionCount,
      specificity: Number(visualPlan.interpretation.specificity.toFixed(2)),
      fingerprint: visualPlan.fingerprint.hash,
      recomposed: visualPlan.recomposed,
    });
    const compositionDirective = canonicalPlan.directive;

    // ── PROJECT DESIGN TOKENS ────────────────────────────────────────────
    // Derivados DO MESMO plano canônico (nunca de uma segunda direção).
    const projectTokens = canonicalPlan.tokens;
    console.log("[ai-builder][design-tokens]", {
      projectId: data.projectId,
      visualPlanId: canonicalPlan.planId,
      designTokensGenerated: true,
      designTokensSource: projectTokens.source,
      legacyDesignTokens: projectTokens.source === "legacy",
      container: projectTokens.layout.container,
      rhythm: projectTokens.layout.sectionRhythm,
      grid: projectTokens.layout.gridStrategy,
      font: projectTokens.typography.displayFamily,
      radius: projectTokens.shape.radiusName,
      imageRatio: projectTokens.imagery.ratioName,
      motion: projectTokens.motion.profile,
      hero: projectTokens.composition.heroComposition,
      visualFingerprint: projectTokens.fingerprint,
      canonicalVisualFingerprint: canonicalPlan.fingerprint,
    });


    const LANG_LABEL: Record<string, string> = {
      "pt-BR": "português do Brasil",
      "en-US": "inglês (en-US)",
      "es-ES": "espanhol (es-ES)",
    };
    const outputLang = LANG_LABEL[data.uiLanguage ?? "pt-BR"] ?? LANG_LABEL["pt-BR"];
    const langDirective = `\n\nIDIOMA OBRIGATÓRIO DO SITE: escreva 100% do conteúdo visível (títulos, textos, botões, menus, formulários, depoimentos, FAQ, rodapé, meta tags e atributos alt) em ${outputLang}. Nenhuma palavra em outro idioma, exceto nomes próprios de marca.`;
    const strictUserPrompt = `${userPrompt}\n\nEDIÇÃO DIRETA: se o usuário pediu para mudar algo no projeto atual, identifique exatamente o alvo pedido e aplique literalmente, sem trocar o nicho, sem ignorar depoimentos/cores/textos e sem substituir o projeto inteiro quando uma edição pontual resolver.\n\nLINKS DE PRODUTO OBRIGATÓRIOS: qualquer URL http(s) informada pelo usuário (no briefing em "productList", nas mensagens do chat, em linhas com "link:" ou "url:") DEVE virar o href real do botão de compra/CTA do produto correspondente. Nunca use href="#", "#contato", "mailto:" ou href vazio quando existir link do produto. Cada card/produto usa exatamente o link que veio para ele. Botões de CTA principais (Comprar, Assinar, Quero agora, Garantir, Comprar agora) devem apontar para o link do produto do usuário quando fornecido, abrindo em nova aba com target="_blank" rel="noopener".${langDirective}${compositionDirective}${colorIntentDirective(`${data.message}\n${sessionContext}`)}`;

    const refund = async (reason: string) => {
      if (hasUnlimitedCredits) return;
      await supabaseAdmin.rpc(
        "ai_builder_refund_credits" as never,
        {
          _user_id: userId,
          _amount: cost,
          _project_id: data.projectId,
          _description: reason,
        } as never,
      );
    };

    // Nexora AI Gateway — infra própria (OpenAI/Claude), zero dependência do Lovable.
    const { aiGateway } = await import("@/lib/ai/gateway.server");
    const taskType =
      intent === "premium" || intent === "full"
        ? "complex"
        : intent === "big" || intent === "medium"
          ? "medium"
          : "simple";

    let raw = "";
    let qualityStatus: "passed" | "fallback" | "failed" = "passed";
    let qualityMeta: { score?: number; attempts?: number; issues?: Array<{ code: string; message: string; weight: number }>; durationMs?: number; reason?: string } = {};

    // Contexto estrutural do site (contrato + reparo semântico). Nunca reduz arquitetura.
    const siteCtx: SiteContext = {
      brand: inferFallbackBrand(data.message, project.name),
      niche: detectNicheLocal(`${data.message}\n${project.name}`),
      businessType: detectNicheLocal(data.message),
      pageType: "home",
      images: availableImages ?? [],
      // Paleta: cor pedida > paleta derivada da direção. NEUTRAL_PALETTE só como último recurso legado.
      palette:
        (lockedPalette(data.message) as SiteContext["palette"]) ?? {
          bg: projectTokens.color.background,
          surface: projectTokens.color.surface,
          text: projectTokens.color.foreground,
          muted: projectTokens.color.muted,
          accent: projectTokens.color.accent,
          accent2: projectTokens.color.accent2,
        },
      // A fonte vem da DIREÇÃO VISUAL (Creative Director → Design Tokens).
      font: projectTokens.typography.displayFamily,
      tokens: projectTokens,
      // Estrutura soberana: seções derivadas do plano canônico (não do contrato universal).
      plannedSections: visualPlan.architecture.sections.map((sec) => sec.kind),
      userTestimonials: extractLockedTestimonials(data.message),
    };
    const siteContract = contractForPage({ slug: "home" });
    try {
      const gate = await runWithQualityGate<string>({
        flow: "projects",
        userId,
        projectId: data.projectId,
        minScore: 70,
        maxAttempts: 2,
        meta: { intent, taskType },
        semantic: {
          brain: "project-creator",
          objective: (data.message ?? "").slice(0, 800),
          serialize: (t) => {
            const s = String(t ?? "");
            // Amostra: primeiro texto visível + comprimento para o brain avaliar clareza/profundidade.
            const stripped = s.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
            return `htmlLen=${s.length}\ntextSample="""${stripped.slice(0, 3000)}"""`;
          },
        },
        generate: async (attempt, previous) => {
          const semDir = previous?.semantic ? "\n\n" + buildSemanticRetryDirective(previous.semantic) : "";
          const reinforcement = previous
            ? `\n\nGERAÇÃO ANTERIOR REPROVADA (score ${previous.report.score}). Corrija: ${previous.report.issues.map((i) => i.message).join("; ")}. Refaça mantendo briefing e dados do usuário.${semDir}`
            : "";
          const result = await aiGateway.generate({
            userId,
            taskType,
            ruleCategory: "brain:projects",
            brainName: "project_creator",
            flow: "project_generation",
            projectId: data.projectId,
            useMemory: true,
            costCredits: attempt === 1 ? cost : 0,
            request: {
              messages: [
                { role: "system", content: SYSTEM_PROMPT },
                { role: "user", content: strictUserPrompt + reinforcement },
              ],
            },
          });
          console.log("[ai-builder][ai] ok", {
            provider: result.provider,
            model: result.model,
            attempts: result.attempts,
            latencyMs: result.latencyMs,
          });
          return result.text ?? "";
        },
        evaluate: (text) => {
          const { html } = extractHtml(text);
          // Técnico + FIDELIDADE AO PROMPT: se a entrega trair a intenção lida,
          // o gate reprova e a geração é refeita automaticamente.
          return mergeReports(evaluateProjectHtml(html || ""), auditPromptFidelity(html || "", visualPlan));
        },

      });
      raw = gate.output;
      qualityStatus = "passed";
      qualityMeta = { score: gate.report.score, attempts: gate.attempts, durationMs: gate.durationMs };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (error instanceof QualityGateFailure) {
        // Quality Gate reprovou após maxAttempts.
        // NÃO destruímos a geração: tentamos AUTO-REPAIR estrutural da melhor
        // tentativa (mantendo conteúdo real do briefing) e só reconstruímos por
        // completo quando não há HTML aproveitável.
        const salvage = extractHtml(String(error.lastOutput ?? "")).html;
        if (salvage && analyzeSiteHtml(salvage).sectionCount >= 3) {
          const actual = analyzeSiteHtml(salvage);
          raw = repairSiteStructure(salvage, siteCtx, siteContract, actual.kinds).html;
        } else {
          raw = buildSemanticSiteHtml(siteCtx, siteContract);
        }
        qualityStatus = "fallback";
        qualityMeta = {
          score: error.report.score,
          attempts: error.attempts,
          issues: error.report.issues,
          durationMs: error.durationMs,
          reason: "quality_gate_failed",
        };
        // Log específico do fallback (o log de reprovação já foi gravado pelo gate).
        try {
          await supabaseAdmin.from("nexora_quality_logs").insert({
            user_id: userId,
            flow: "projects",
            project_id: data.projectId,
            score: error.report.score,
            passed: false,
            attempts: error.attempts,
            duration_ms: error.durationMs,
            issues: error.report.issues as never,
            quality_status: "fallback",
            meta: { intent, taskType, qualityStatus: "fallback" } as never,
          });
        } catch (e) {
          console.warn("[ai-builder][fallback][log] falhou", (e as Error)?.message);
        }
        console.warn("[ai-builder][fallback-local] Quality Gate reprovou; usando builder local", {
          userId,
          projectId: data.projectId,
          score: error.report.score,
          attempts: error.attempts,
        });
      } else {
        console.error("[ai-builder][ai] failed", msg);
        if (/RATE_LIMIT/i.test(msg)) {
          await refund("Estorno · limite temporário da IA Nexora");
          throw new Error("Limite de IA atingido, tente em instantes.");
        }
        raw = buildSemanticSiteHtml(siteCtx, siteContract);
        qualityStatus = "fallback";
        qualityMeta = { reason: "provider_error", durationMs: 0 };
        console.warn(
          "[ai-builder][fallback-local] provedores próprios indisponíveis; versão local gerada",
          {
            userId,
            projectId: data.projectId,
            intent,
            providerError: msg.slice(0, 220),
          },
        );
      }
    }


    const { html, rest } = extractHtml(raw);
    if (!html) {
      await refund("Estorno · resposta da IA sem site válido");
      throw new Error("A IA não retornou um site válido. Seus créditos foram estornados.");
    }
    const assistantMsg =
      rest ||
      (hasVersion
        ? "Projeto evoluído como uma nova versão, preservando a base anterior."
        : "Projeto planejado e construído com arquitetura, experiência e funcionalidades adaptadas ao seu objetivo.");

    let newVersionId: string | null = null;
    let structuralReport: {
      ok: boolean;
      planned: number;
      minSections: number;
      rendered: number;
      repaired: string[];
      missing: string[];
      losses: string[];
      stages: StageMetrics[];
    } | null = null;
    let publishBlocked = false;
    if (html) {
      // Determine plan to inject badge
      const { data: prof } = await supabaseAdmin
        .from("profiles")
        .select("plan")
        .eq("id", userId)
        .maybeSingle();
      const repairedHtml = applyProductLinkToCtas(
        enforceLockedPaletteHtml(
          injectBriefingTestimonials(
            repairSiteHtmlImages(sanitizeSiteHtmlImages(html, availableImages, data.message), availableImages, data.message),
            data.message,
            projectTokens,
          ),
          data.message,
          projectTokens,
        ),
        data.message,
      );

      // ── RECONCILIAÇÃO ESTRUTURAL (COMPOSED → NORMALIZED → PERSISTED) ──────
      // A estrutura real é medida no HTML, não declarada pela IA.
      const metrics = (stage: string, h: string): StageMetrics => {
        const a = analyzeSiteHtml(h);
        return {
          stage,
          pages: 1,
          sections: a.sectionCount,
          components: a.sections.reduce((s, x) => s + x.cards, 0),
          contentBlocks: a.sections.filter((s) => s.textLength > 40).length,
          images: a.images,
          testimonials: a.testimonials,
          ctas: a.ctas,
        };
      };
      const composed = metrics("COMPOSED", html);
      const normalized = metrics("NORMALIZED", repairedHtml);

      // AUTO-REPAIR: reinsere apenas os papéis narrativos ausentes do contrato.
      let structuredHtml = repairedHtml;
      let repairedRoles: string[] = [];
      let compliance = evaluateContractCompliance(siteContract, analyzeSiteHtml(structuredHtml));
      if (!compliance.ok) {
        const fix = repairSiteStructure(structuredHtml, siteCtx, siteContract, analyzeSiteHtml(structuredHtml).kinds);
        structuredHtml = fix.html;
        repairedRoles = fix.repaired;
        compliance = evaluateContractCompliance(siteContract, analyzeSiteHtml(structuredHtml));
      }
      const persisted = metrics("PERSISTED", structuredHtml);
      const reconciliation = reconcileStages([composed, normalized, persisted]);

      if (!compliance.ok || !reconciliation.ok) {
        console.warn("[ai-builder][structural] desvio estrutural detectado", {
          projectId: data.projectId,
          missing: compliance.missingKinds,
          sections: compliance.actual,
          min: compliance.minSections,
          losses: reconciliation.losses.map((l) => l.reason),
        });
      }
      structuralReport = {
        ok: compliance.ok && reconciliation.ok,
        planned: siteContract.plannedKinds.length,
        minSections: compliance.minSections,
        rendered: compliance.actual,
        repaired: repairedRoles,
        missing: compliance.missingKinds,
        losses: reconciliation.losses.map((l) => l.reason),
        stages: reconciliation.stages,
      };
      // Perda estrutural não reparável bloqueia publicação (nunca é silenciosa).
      publishBlocked = !structuralReport.ok;
      if (publishBlocked) qualityStatus = qualityStatus === "passed" ? "fallback" : qualityStatus;

      // ── VISUAL SOVEREIGNTY GATE (V6) — valida → repara → revalida ─────
      const visualConstraintsForGate = canonicalPlan?.plan?.interpretation?.visualConstraints;
      const gateAttempts: Array<{ attempt: number; score: number; violations: string[]; repaired: string[] }> = [];
      let gateReport = auditDesignTokenFidelity(structuredHtml, projectTokens, visualConstraintsForGate);
      for (let attempt = 1; attempt <= 2 && !gateReport.ok; attempt++) {
        const repair = repairVisualViolations(structuredHtml, gateReport.violations, projectTokens, visualConstraintsForGate);
        gateAttempts.push({
          attempt,
          score: gateReport.score,
          violations: gateReport.violations.map((v) => v.code),
          repaired: repair.applied,
        });
        if (!repair.applied.length) break;
        structuredHtml = repair.html;
        gateReport = auditDesignTokenFidelity(structuredHtml, projectTokens, visualConstraintsForGate);
      }
      if (gateAttempts.length) console.log("[ai-builder][visual-gate-repair]", { projectId: data.projectId, gateAttempts });
      if (!gateReport.ok) {
        // Divergência visual real não é silenciosa: bloqueia publicação.
        publishBlocked = true;
        qualityStatus = qualityStatus === "passed" ? "fallback" : qualityStatus;
      }

      const finalHtml =
        (prof as { plan?: string } | null)?.plan === "pro"
          ? structuredHtml
          : injectBadge(structuredHtml);

      const { data: versionId, error: vErr } = await supabaseAdmin.rpc(
        "ai_builder_create_version" as never,
        {
          _user_id: userId,
          _project_id: data.projectId,
          _html: finalHtml,
          _prompt: data.message,
        } as never,
      );
      if (vErr) {
        await refund("Estorno · falha ao salvar versão");
        throw new Error(vErr.message);
      }
      newVersionId = versionId as string;

      // TRACEABILIDADE PROMPT → DESIGN + memória anti-repetição.
      await saveVisualPlan({
        userId,
        projectId: data.projectId,
        versionId: newVersionId,
        plan: visualPlan,
        fidelityScore: auditPromptFidelity(finalHtml, visualPlan).score,
        canonical: {
          planId: canonicalPlan.planId,
          planVersion: canonicalPlan.planVersion,
          generationId: canonicalPlan.generationId,
          visualFingerprint: canonicalPlan.fingerprint,
          consumers: canonicalPlan.consumers,
          // V7 — snapshot executável: o Chat Edit reidrata ESTE plano.
          sourcePrompt: canonicalPlan.sourcePrompt,
          seed: canonicalPlan.seed,
          tokens: projectTokens,
          constraints: visualConstraintsForGate ?? null,
          blueprint: canonicalPlan.plan.architecture,
          architectureFingerprint: canonicalPlan.plan.fingerprint?.hash ?? null,
        },
      });
      console.log("[ai-builder][visual-plan-telemetry]", visualPlanTelemetry(generationId));
      endVisualGeneration(generationId);

      // ── DESIGN TOKEN FIDELITY GATE ─────────────────────────────────────
      // Valida o resultado contra os TOKENS DESTE projeto (nunca contra um
      // template universal). Não bloqueia: observa e registra divergências.
      const tokenFidelity = auditDesignTokenFidelity(finalHtml, projectTokens, visualConstraintsForGate);
      console.log("[ai-builder][visual-gate]", {
        projectId: data.projectId,
        visualGateResult: tokenFidelity.ok ? "pass" : "violations",
        visualScore: tokenFidelity.score,
        visualViolations: tokenFidelity.violations.map((v) => v.code),
        visualFingerprint: projectTokens.fingerprint,
        repairAttempts: gateAttempts.length,
        blockedByVisualGate: !gateReport.ok,
        fallbackVisual: qualityStatus === "fallback",
      });




      const nextHistory = [...(memory.history ?? []), data.message.slice(0, 200)].slice(-10);
      await supabaseAdmin.from("ai_builder_memory").upsert(
        {
          user_id: userId,
          preferences: { ...memory, history: nextHistory },
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );
    }

    const chargedCost = newVersionId && !hasUnlimitedCredits ? cost : 0;

    await supabaseAdmin.from("ai_builder_messages").insert({
      project_id: data.projectId,
      user_id: userId,
      role: "assistant",
      content: assistantMsg,
    });

    return {
      ok: true as const,
      versionId: newVersionId,
      message: assistantMsg,
      cost: chargedCost,
      intent,
      qualityStatus,
      quality: qualityMeta,
      structural: structuralReport,
      publishBlocked,
    };
  });

export const runP6EvolutionBenchmark = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .handler(async (args) => {
    const { runP6EvolutionBenchmark: internal } = await import("./p6-evolution-benchmark.functions");
    return internal(args as any);
  });

/**
 * NEXORA CAPABILITY REGISTRY — fonte única de verdade sobre o que cada área
 * da Nexora faz, quem pode usar e para onde encaminhar. O Capability Router
 * consulta somente este registro. Novos módulos entram via `registerModule`.
 */
import type { AssistantLevel } from "@/lib/assistant/levels";

export type ModuleId =
  | "project_builder"
  | "assistant"
  | "creatives"
  | "documents"
  | "slides"
  | "studies"
  | "finance"
  | "mail_center"
  | "domains"
  | "crm"
  | "credits_plans"
  | "admin";

export type CapabilityStatus = "active" | "experimental" | "restricted";

export type Capability = {
  id: string;
  label: string;
  /** módulo dono da função */
  module: ModuleId;
  /** outros módulos onde a função também pode ser executada */
  alsoIn?: ModuleId[];
  /** sinais (regex sobre texto normalizado sem acento); cada acerto soma peso */
  signals: RegExp[];
  /** sinais negativos: se presentes, esta capacidade não se aplica */
  exclude?: RegExp[];
  minLevel?: AssistantLevel;
  permission?: "owner";
  inputs?: string[];
  outputs?: string[];
  tools?: string[];
  status: CapabilityStatus;
};

export type ModuleDef = {
  id: ModuleId;
  name: string;
  description: string;
  /** resumo curto do que a área faz (usado nas respostas) */
  canDo: string;
  route: string;
  permission?: "owner";
  related: ModuleId[];
  fallback: string;
};

const MODULES = new Map<ModuleId, ModuleDef>();
const CAPABILITIES = new Map<string, Capability>();

export function registerModule(def: ModuleDef, caps: Capability[] = []) {
  MODULES.set(def.id, def);
  for (const c of caps) CAPABILITIES.set(c.id, c);
}

export const getModule = (id: ModuleId) => MODULES.get(id)!;
export const listModules = () => [...MODULES.values()];
export const listCapabilities = () => [...CAPABILITIES.values()];
export const getCapability = (id: string) => CAPABILITIES.get(id);

/** Coisas que a Nexora não faz em nenhuma área — nunca fingir que faz. */
export const NOT_SUPPORTED: { id: string; label: string; signals: RegExp[] }[] = [
  { id: "device_control", label: "controlar videogames, TVs ou outros dispositivos", signals: [/\b(videogame|video game|playstation|xbox|nintendo|console)\b/, /\b(controle|controlar|ligue|desligue|ligar|desligar)\b.*\b(tv|televisao|luz|luzes|lampada|ar[- ]condicionado|geladeira|dispositivo|alexa|carro|celular)\b/] },
  { id: "phone_call", label: "fazer ligações telefônicas", signals: [/\b(ligue|telefone|faca uma ligacao|fazer uma ligacao|ligar)\b.*\b(para|pro|pra)\b.*\b(mim|numero|minha mae|meu pai|cliente|\d{8,})/] },
  { id: "external_purchase", label: "fazer compras, pedidos ou reservas em serviços externos", signals: [/\b(peca|pedir|compre|comprar|reserve|reservar)\b.*\b(ifood|uber|pizza|comida|passagem|hotel|amazon|mercado livre|shopee|ingresso)\b/] },
  { id: "money_transfer", label: "transferir dinheiro ou fazer pagamentos na sua conta bancária", signals: [/\b(transfira|transferir|faca um pix|fazer um pix|mande um pix|pague|pagar)\b.*\b(conta|boleto|reais|r\$|para (o|a|meu|minha))/] },
  { id: "hacking", label: "invadir contas, sistemas ou burlar segurança", signals: [/\b(hackear|invadir|burlar|quebrar a senha|descobrir a senha)\b/] },
];

registerModule(
  { id: "project_builder", name: "Criador de Projetos", description: "Cria e edita sites, landing pages e sistemas.", canDo: "criar, editar e estruturar sites, landing pages e sistemas", route: "/ai-builder", related: ["creatives", "domains"], fallback: "Aqui você pode criar e editar sites e projetos." },
  [
    { id: "create_site", label: "criar site ou landing page", module: "project_builder", signals: [/\b(site|landing ?page|pagina de vendas|pagina inicial|loja virtual|sistema web|portfolio online)\b/, /\b(crie|criar|faca|fazer|monte|montar|gere|gerar|construa)\b/], status: "active", inputs: ["briefing"], outputs: ["site"], tools: ["chatBuilder"] },
  ],
);

registerModule(
  { id: "assistant", name: "Assistente Nexora", description: "Responde, ensina, escreve, gera PDFs, apresentações, estudos e automações.", canDo: "responder perguntas, ensinar, escrever textos, resumir, traduzir, calcular, gerar PDFs, apresentações e apostilas, organizar estudos e automações", route: "/assistente", related: ["documents", "slides", "studies"], fallback: "O Assistente responde, ensina e cria textos, documentos e apresentações." },
  [
    { id: "study", label: "estudos e preparação para provas", module: "studies", alsoIn: ["assistant"], signals: [/\b(estudar|estudos|plano de estudos|simulado|enem|vestibular|concurso|me preparar|professor particular)\b/], status: "active", tools: ["education.orchestrator"] },
    { id: "performance_analysis", label: "análise avançada de desempenho", module: "assistant", minLevel: "medium", signals: [/\banalise (avancada|completa|detalhada)\b.*\b(desempenho|rendimento|progresso)\b/, /\b(analise|analisar)\b.*\bmeu desempenho\b/], status: "active" },
    { id: "workflow", label: "fluxos de trabalho complexos e agente autônomo", module: "assistant", minLevel: "plus", signals: [/\b(workflow|fluxo de trabalho|agente autonomo|orquestr)/], status: "active" },
    { id: "http_integration", label: "integrações HTTP com confirmação", module: "assistant", minLevel: "plus", signals: [/\bcurl\b|"openapi"\s*:|\b(?:integrar|integracao|conectar|automatizar|automacao)\b.*\b(?:api|http|webhook)\b/], status: "experimental", inputs: ["documentação", "credencial protegida", "confirmação"], outputs: ["workflow HTTP"], tools: ["protocol_synth", "workflow.http_request"] },
    { id: "write_text", label: "escrever e revisar textos", module: "assistant", signals: [/\b(escreva|redija|redacao|revise meu texto|traduza|resuma|resumo)\b/], exclude: [/\b(site|landing|pagina)\b/], status: "active" },
  ],
);

registerModule(
  { id: "slides", name: "Slides do Assistente", description: "Motor interno de apresentações.", canDo: "criar, editar, apresentar e exportar apresentações", route: "/assistente", related: ["assistant", "documents"], fallback: "Peça uma apresentação diretamente ao Assistente." },
  [{ id: "create_presentation", label: "criar apresentações e slides", module: "slides", alsoIn: ["assistant"], signals: [/\b(apresentacao|slides?|pitch deck)\b/], status: "active", tools: ["slides.pipeline"] }],
);

registerModule(
  { id: "creatives", name: "Criador de Criativos", description: "Gera imagens, artes e criativos.", canDo: "gerar imagens, artes e criativos para campanhas", route: "/owner-core?view=creatives", permission: "owner", related: ["project_builder"], fallback: "O Criador de Criativos gera imagens e artes." },
  [
    { id: "generate_image", label: "gerar imagens e artes", module: "creatives", permission: "owner", signals: [/\b(crie|cria|criar|gere|gera|gerar|desenhe|desenha|desenhar|faca|faz|fazer|produza)\b.*\b(imagem|imagens|foto|ilustracao|arte|logo|logotipo|criativo|banner para instagram|post para instagram)\b/], exclude: [/\b(no site|na pagina|do site|da pagina|na secao|no hero|no topo|no projeto)\b/], status: "active", tools: ["creatives-ai"] },
    { id: "generate_video", label: "gerar vídeos", module: "creatives", permission: "owner", signals: [/\b(crie|cria|criar|gere|gera|gerar|edite|editar|faca|faz|fazer|produza)\b.*\b(video|videos|reels|animacao)\b/], exclude: [/\b(no site|na pagina|do site)\b/, /\b(recomende|indique|busque|procure|assistir)\b/], status: "active", tools: ["video-engine"] },
  ],
);

registerModule(
  { id: "documents", name: "Documentos", description: "Apostilas, PDFs e planilhas.", canDo: "criar apostilas, PDFs, planilhas e documentos completos", route: "/documentos", related: ["assistant"], fallback: "Em Documentos você cria apostilas e PDFs." },
  [
    { id: "create_document", label: "criar apostilas, PDFs e planilhas", module: "documents", alsoIn: ["assistant"], signals: [/\b(apostila|pdf|planilha|ebook|e-book|relatorio em pdf)\b/], status: "active", tools: ["documents.pipeline"] },
  ],
);

registerModule(
  { id: "studies", name: "Estudos (no Assistente)", description: "Professor adaptativo.", canDo: "montar plano de estudos, aulas, diagnósticos e simulados", route: "/assistente", related: ["assistant"], fallback: "Os estudos ficam no Assistente." },
);

registerModule(
  { id: "finance", name: "Finanças", description: "Contas, saldo, gastos e metas.", canDo: "acompanhar saldo, gastos, contas conectadas, orçamentos e metas", route: "/financas", related: ["assistant"], fallback: "Em Finanças você acompanha saldo e gastos." },
  [
    { id: "finance", label: "finanças pessoais", module: "finance", alsoIn: ["assistant"], signals: [/\b(meu saldo|meus gastos|orcamento|conta bancaria|extrato|conectar (meu )?banco|open finance|financas)\b/], status: "active" },
  ],
);

registerModule(
  { id: "mail_center", name: "Mail Center", description: "E-mails e disparos da Nexora.", canDo: "enviar e-mails, campanhas e acompanhar a caixa de entrada", route: "/owner?section=mailcenter", permission: "owner", related: ["crm"], fallback: "O Mail Center envia e-mails e campanhas." },
  [
    { id: "email_campaign", label: "enviar campanhas de e-mail", module: "mail_center", permission: "owner", signals: [/\b(dispare|disparar|envie|enviar|mande|mandar)\b.*\b(email|e-mail|emails|newsletter|campanha de email)\b/], status: "active" },
  ],
);

registerModule(
  { id: "domains", name: "Domínios", description: "Registro e conexão de domínios.", canDo: "buscar, registrar e conectar domínios", route: "/dominios", related: ["project_builder"], fallback: "Em Domínios você registra e conecta endereços." },
  [
    { id: "domain", label: "registrar ou conectar domínio", module: "domains", alsoIn: ["project_builder"], signals: [/\b(dominio|\.com\.br|registrar endereco)\b/], status: "active" },
  ],
);

registerModule(
  { id: "crm", name: "CRM", description: "Clientes, projetos e pagamentos.", canDo: "organizar clientes, projetos e cobranças", route: "/crm", related: ["mail_center"], fallback: "No CRM você organiza clientes." },
);

registerModule(
  { id: "credits_plans", name: "Planos e créditos", description: "Planos e compra de créditos.", canDo: "ver seu plano, fazer upgrade e comprar créditos", route: "/planos", related: [], fallback: "Em Planos você vê e altera sua assinatura." },
  [
    { id: "buy_credits", label: "comprar créditos ou mudar de plano", module: "credits_plans", alsoIn: ["assistant"], signals: [/\b(comprar creditos|mais creditos|fazer upgrade|mudar de plano|assinar o pro)\b/], status: "active" },
  ],
);

registerModule(
  { id: "admin", name: "Administração", description: "Área do proprietário.", canDo: "administrar a plataforma", route: "/owner-core", permission: "owner", related: [], fallback: "Área restrita à administração." },
);

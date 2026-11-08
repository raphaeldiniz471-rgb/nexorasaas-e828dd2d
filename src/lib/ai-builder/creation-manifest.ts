// Checklist exibido no chat enquanto um projeto novo é gerado (puro, sem rede).
const CREATE_RE = /\b(cri[ea]r?|crie|fa[çc]a|gere|gerar|montar?|monte|construa|construir)\b/i;

export function isCreationPrompt(prompt: string): boolean {
  return CREATE_RE.test(prompt) && /\b(loja|site|e-?commerce|landing|sistema|saas|crm|app|aplicativo|plataforma|p[áa]gina)\b/i.test(prompt);
}

export type ProjectKind = "store" | "crm" | "saas" | "app" | "site";

export function projectKind(prompt: string): ProjectKind {
  const p = prompt.toLowerCase();
  if (/\b(loja|e-?commerce|produtos?:)\b/.test(p)) return "store";
  if (/\b(crm|funil|leads?|pipeline)\b/.test(p)) return "crm";
  if (/\b(saas|sistema|painel|dashboard|plataforma)\b/.test(p)) return "saas";
  if (/\b(app|aplicativo|mobile)\b/.test(p)) return "app";
  return "site";
}

const STEPS: Record<ProjectKind, string[]> = {
  app: ["Analisando segmento e abas", "Definindo identidade visual", "Gerando fotos por IA", "Compilando abas e telas", "Conectando pedidos e contas"],
  saas: ["Mapeando entidades e regras", "Estruturando tabelas e permissões", "Montando painel e métricas", "Criando cadastro e edição", "Finalizando acesso e navegação"],
  crm: ["Mapeando etapas do funil", "Estruturando clientes e negócios", "Montando quadro e métricas", "Conectando histórico de contatos", "Finalizando filtros e equipe"],
  store: ["Estruturando vitrine e categorias", "Gerando banners e fotos por IA", "Configurando cupons e frete", "Montando carrinho e checkout", "Finalizando painel de pedidos"],
  site: ["Analisando proposta e seções", "Definindo paleta e tipografia", "Gerando capa e imagens", "Estruturando conteúdo e contato", "Otimizando SEO e velocidade"],
};

const TITLES: Record<ProjectKind, string> = {
  app: "Gerando seu aplicativo...", saas: "Gerando seu SaaS...", crm: "Gerando seu CRM...",
  store: "Gerando sua loja...", site: "Gerando seu site...",
};

/** Segundos aproximados em que cada etapa termina (a última só fecha quando o projeto fica pronto). */
const ENDS = [4, 9, 22, 28];

export function creationManifest(prompt: string): string[] {
  return STEPS[projectKind(prompt)];
}

export function creationTitle(prompt: string): string {
  return TITLES[projectKind(prompt)];
}

/** Índice da etapa em andamento para o tempo decorrido; nunca conclui a última. */
export function creationStep(elapsedSec: number): number {
  const i = ENDS.findIndex((e) => elapsedSec < e);
  return i === -1 ? ENDS.length : i;
}

export function creationPercent(elapsedSec: number): number {
  return Math.min(95, Math.round((elapsedSec / 32) * 100));
}

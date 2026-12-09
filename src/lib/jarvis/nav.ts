// Navegação por comando (puro): "vai para o ambiente de testes" → rota real da Nexora.
// Só responde a ordens de ir/abrir uma área; perguntas e pedidos de criação seguem para o Assistente.
export const TALK_ROUTES = [
  { to: "/jarvis/testes", label: "o ambiente de testes", match: /\b(ambiente|area|sala|tela|bancada) de testes?\b|\blaboratorio\b/ },
  { to: "/jarvis", label: "a sala de comando", match: /\bsala de comando\b|\bnexora talk\b|\bjarvis\b/ },
  { to: "/financas", label: "Finanças", match: /\bfinancas\b|\bfinanceiro\b/ },
  { to: "/crm", label: "o CRM", match: /\bcrm\b|\bmeus clientes\b/ },
  { to: "/ai-builder", label: "o Criador de Projetos", match: /\bcriador\b/ },
  { to: "/meus-sites", label: "Meus projetos", match: /\bmeus (projetos|sites)\b/ },
  { to: "/documentos", label: "Documentos", match: /\bdocumentos\b/ },
  { to: "/assistente", label: "o Assistente", match: /\bassistente\b|\bconversas\b/ },
  { to: "/dashboard", label: "o painel", match: /\b(dashboard|painel|tela inicial|inicio)\b/ },
  { to: "/planos", label: "Planos", match: /\b(planos|assinatura)\b/ },
  { to: "/dominios", label: "Domínios", match: /\bdominios?\b/ },
  { to: "/agendamentos", label: "Agendamentos", match: /\b(agendamentos|agenda)\b/ },
  { to: "/mensagens", label: "Mensagens", match: /\bmensagens\b/ },
  { to: "/perfil", label: "o seu perfil", match: /\bperfil\b/ },
  { to: "/configuracoes", label: "Configurações", match: /\bconfiguracoes\b/ },
] as const;
export type TalkRoute = (typeof TALK_ROUTES)[number];

const GO = /\b(vai|va|ir|vamos|me leva|leva|levar|navega|navegue|volta|volte|voltar|abre|abra|abrir|entra|entre|entrar)\b/;
const MAKE = /\b(cria|crie|criar|gera|gere|gerar|faz|faca|fazer|monta|monte|escreve|escreva|analisa|analise|resume|resuma)\b/;
const ASK = /\?|^\s*(como|quanto|quantos|quantas|qual|quais|por que|porque|o que|quando|quem|onde)\b/;

export function resolveNav(text: string): TalkRoute | null {
  const t = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  if (t.length > 90 || !GO.test(t) || MAKE.test(t) || ASK.test(t)) return null;
  return TALK_ROUTES.find((r) => r.match.test(t)) ?? null;
}

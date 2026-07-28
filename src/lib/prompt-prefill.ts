/**
 * NEXORA — Aproveitamento do Prompt Inicial na Entrevista.
 *
 * Analisa semanticamente o prompt enviado antes da entrevista e mapeia as
 * informações encontradas para os campos do Documento Mestre (Answers do
 * Discovery Wizard). Cada campo preenchido é marcado com origem
 * "Prompt Inicial"; quando o usuário edita, a origem passa a ser "Entrevista"
 * (informação mais recente prevalece) e a substituição é registrada.
 */

export type FieldOrigin = "prompt" | "user";

export type PrefillResult = {
  patch: Record<string, unknown>;
  origins: Record<string, FieldOrigin>;
  matched: string[];
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

/** Retorna as opções cujo vocabulário aparece no prompt. */
function pickMulti(text: string, dict: Record<string, string[]>): string[] {
  const out: string[] = [];
  for (const [option, terms] of Object.entries(dict)) {
    if (terms.some((t) => text.includes(norm(t)))) out.push(option);
  }
  return out;
}

function pickOne(text: string, dict: Record<string, string[]>): string | null {
  for (const [option, terms] of Object.entries(dict)) {
    if (terms.some((t) => text.includes(norm(t)))) return option;
  }
  return null;
}

const SYSTEM_TYPE_DICT: Record<string, string[]> = {
  Academia: ["academia", "fitness", "musculacao", "personal trainer"],
  Odontologia: ["odonto", "dentista", "dental"],
  Veterinária: ["veterinaria", "veterinario", "vet "],
  Clínica: ["clinica", "consultorio", "paciente", "medico"],
  Restaurante: ["restaurante", "cardapio", "garcom"],
  Hotel: ["hotel", "pousada", "hospede"],
  "Pet Shop": ["pet shop", "petshop"],
  Escola: ["escola", "faculdade", "aluno", "professor"],
  Cursos: ["curso online", "cursos", "ead", "plataforma de ensino"],
  Imobiliário: ["imobiliaria", "imovel", "imoveis", "corretor"],
  Delivery: ["delivery", "entrega de pedidos", "ifood"],
  Marketplace: ["marketplace", "multi lojista", "multivendedor"],
  Agendamento: ["agendamento", "agenda online", "marcacao de horario"],
  Estoque: ["estoque", "inventario", "almoxarifado"],
  Financeiro: ["financeiro", "contas a pagar", "fluxo de caixa"],
  ERP: ["erp", "gestao completa"],
  CRM: ["crm", "funil de vendas", "pipeline de vendas"],
};

const MODULE_DICT: Record<string, string[]> = {
  Dashboard: ["dashboard", "painel"],
  CRM: ["crm", "funil", "leads"],
  Financeiro: ["financeiro", "pagamento", "cobranca", "faturamento", "caixa"],
  Agenda: ["agenda", "agendamento", "horario", "calendario"],
  Usuários: ["usuarios", "usuário", "gestao de usuarios"],
  Funcionários: ["funcionario", "colaborador", "equipe", "staff"],
  Clientes: ["cliente", "aluno", "paciente", "hospede"],
  Relatórios: ["relatorio", "report"],
  Notificações: ["notificacao", "aviso", "alerta"],
  Chat: ["chat", "mensagem", "conversa"],
  IA: ["inteligencia artificial", " ia ", "ia ", "chatbot"],
  API: ["api"],
  Integrações: ["integracao", "integrar"],
  Pagamentos: ["pagamento", "stripe", "mercado pago", "asaas", "pix", "cartao"],
  Assinaturas: ["assinatura", "recorrencia", "mensalidade", "plano mensal"],
  Upload: ["upload", "arquivo", "documento", "foto"],
  Automações: ["automacao", "automatico", "workflow"],
  Auditoria: ["auditoria", "log de acoes", "historico de alteracoes"],
};

const ROLE_DICT: Record<string, string[]> = {
  "Administrador Geral": ["administrador", "admin"],
  Proprietário: ["proprietario", "dono", "owner"],
  Gerente: ["gerente", "manager", "supervisor"],
  Funcionário: ["funcionario", "colaborador", "atendente", "recepcionista"],
  Cliente: ["cliente", "usuario final"],
  Aluno: ["aluno", "estudante"],
  Professor: ["professor", "instrutor", "treinador"],
  Paciente: ["paciente"],
  Médico: ["medico", "dentista", "veterinario"],
  Vendedor: ["vendedor", "comercial"],
  Financeiro: ["financeiro"],
  Suporte: ["suporte", "helpdesk"],
};

const DASHBOARD_DICT: Record<string, string[]> = {
  Administrador: ["dashboard do admin", "painel administrativo", "administrador"],
  Proprietário: ["painel do dono", "proprietario", "owner"],
  Cliente: ["painel do cliente", "area do cliente", "portal do cliente"],
  Funcionário: ["painel do funcionario", "area do funcionario"],
  Financeiro: ["painel financeiro", "dashboard financeiro"],
  Executivo: ["executivo", "visao estrategica"],
  Operacional: ["operacional"],
  Analítico: ["analitico", "analytics", "bi "],
  Mobile: ["mobile", "aplicativo"],
};

const LOGIN_DICT: Record<string, string[]> = {
  Administrador: ["login do admin", "acesso administrativo", "administrador"],
  Proprietário: ["proprietario", "dono"],
  Cliente: ["login do cliente", "area do cliente", "cliente"],
  Funcionário: ["login do funcionario", "funcionario"],
  Parceiro: ["parceiro"],
  Franquia: ["franquia"],
  Aluno: ["aluno"],
  Professor: ["professor", "instrutor"],
  Médico: ["medico"],
  Paciente: ["paciente"],
  Público: ["area publica"],
};

const LOGIN_FEATURE_DICT: Record<string, string[]> = {
  "Recuperação de senha": ["recuperacao de senha", "esqueci minha senha", "reset de senha"],
  "Login social (Google)": ["login social", "login com google", "google login", "oauth"],
  "2FA": ["2fa", "dois fatores", "duplo fator", "autenticacao em duas etapas"],
  "Aprovação manual": ["aprovacao manual"],
  "Aprovação automática": ["aprovacao automatica"],
  "Convite por e-mail": ["convite por e-mail", "convite por email", "convidar por email"],
};

const LANDING_PAGE_DICT: Record<string, string[]> = {
  Início: ["landing", "home", "pagina inicial", "site de vendas"],
  Preços: ["preco", "precos", "pricing", "planos"],
  Contato: ["contato"],
  FAQ: ["faq", "perguntas frequentes"],
  Blog: ["blog"],
  Sobre: ["sobre nos", "quem somos", "sobre a empresa"],
};

const LANDING_EXTRA_DICT: Record<string, string[]> = {
  "Integração WhatsApp": ["whatsapp"],
  Formulários: ["formulario", "captura de lead"],
  Vídeos: ["video"],
  Depoimentos: ["depoimento", "testemunho", "prova social"],
  "CTA forte": ["cta", "chamada para acao", "conversao"],
  Planos: ["planos", "pricing"],
};

const DESIGN_DICT: Record<string, string[]> = {
  Minimalista: ["minimalista", "minimal", "clean"],
  Apple: ["apple", "estilo apple"],
  Stripe: ["stripe"],
  Linear: ["linear"],
  Dark: ["dark", "modo escuro", "tema escuro"],
  Light: ["light", "tema claro"],
  Premium: ["premium", "sofisticado"],
  Corporativo: ["corporativo", "empresarial"],
  Luxuoso: ["luxo", "luxuoso"],
  Editorial: ["editorial"],
  Tecnológico: ["tecnologico", "tech"],
  Futurista: ["futurista"],
  Clean: ["clean"],
};

const PALETTE_DICT: Record<string, string[]> = {
  indigo: ["indigo", "violeta", "roxo", "lilas"],
  emerald: ["verde", "esmeralda", "emerald"],
  sunset: ["laranja", "vermelho", "sunset"],
  ocean: ["azul", "ocean", "oceano", "ciano"],
  monochrome: ["monocromatico", "preto e branco", "cinza"],
  gold: ["dourado", "ouro", "gold"],
};

const TYPOGRAPHY_DICT: Record<string, string[]> = {
  Inter: ["inter"],
  Manrope: ["manrope"],
  "Space Grotesk": ["space grotesk"],
  Sora: ["sora"],
  "Instrument Serif + Work Sans": ["serifada", "instrument serif"],
};

const DESIGN_EXTRA_DICT: Record<string, string[]> = {
  "Ícones minimalistas": ["icones minimalistas", "icones simples"],
  "Animações suaves": ["animacao", "animacoes", "transicoes suaves"],
  "Sombras profundas": ["sombra", "sombras"],
  "Cards elevados": ["cards elevados", "cartoes elevados"],
  "Gráficos ricos": ["grafico", "graficos", "chart"],
  "Layout amplo": ["layout amplo", "espacoso", "respiro"],
};

const AUTOMATION_DICT: Record<string, string[]> = {
  "E-mail": ["e-mail automatico", "email automatico", "envio de email", "disparo de email"],
  WhatsApp: ["whatsapp"],
  SMS: ["sms"],
  Push: ["push"],
  Webhooks: ["webhook"],
  Agendamentos: ["lembrete", "agendamento automatico"],
  IA: ["automacao com ia", "ia automatica"],
  "Relatórios automáticos": ["relatorio automatico", "relatorios automaticos"],
  "Integrações externas": ["integracao externa", "n8n", "zapier", "make"],
};

const DB_DICT: Record<string, string[]> = {
  Tabelas: ["tabela", "banco de dados"],
  Relacionamentos: ["relacionamento", "relacional"],
  RLS: ["rls", "row level security"],
  Policies: ["policy", "policies", "politicas de acesso"],
  Triggers: ["trigger", "gatilho"],
  Storage: ["storage", "upload", "arquivo"],
  Logs: ["log", "logs"],
  Auditoria: ["auditoria"],
  Escalabilidade: ["escalavel", "escalabilidade"],
  Índices: ["indice", "index"],
};

const AI_DICT: Record<string, string[]> = {
  "Chat IA": ["chat ia", "chatbot", "chat com ia"],
  "Assistente IA": ["assistente", "copiloto", "agente ia"],
  "Relatórios IA": ["relatorio com ia", "relatorios inteligentes"],
  "Análises IA": ["analise com ia", "insight", "previsao"],
  "Geração de imagens": ["gerar imagem", "geracao de imagens"],
  "Geração de textos": ["gerar texto", "geracao de textos", "copywriting"],
  "Automações IA": ["automacao com ia"],
  "Recomendações IA": ["recomendacao", "sugestao inteligente"],
};

const INTEGRATION_DICT: Record<string, string[]> = {
  Stripe: ["stripe"],
  "Mercado Pago": ["mercado pago", "mercadopago"],
  Asaas: ["asaas"],
  WhatsApp: ["whatsapp"],
  Google: ["google"],
  Meta: ["meta ads", "facebook", "instagram"],
  OpenAI: ["openai", "gpt"],
  Supabase: ["supabase"],
  Firebase: ["firebase"],
  N8N: ["n8n"],
  Zapier: ["zapier"],
  Make: ["make.com", " make "],
};

const COUNTRY_DICT: Record<string, string[]> = {
  Brasil: ["brasil", "brasileiro", "br "],
  Portugal: ["portugal"],
  EUA: ["eua", "estados unidos", "usa"],
  México: ["mexico"],
  Argentina: ["argentina"],
  Espanha: ["espanha"],
  Global: ["global", "mundial", "internacional"],
};

const LANGUAGE_DICT: Record<string, string[]> = {
  Português: ["portugues", "pt-br", "brasil"],
  Inglês: ["ingles", "english"],
  Espanhol: ["espanhol", "spanish"],
  Francês: ["frances"],
};

const PERMISSIONS_DEFAULT = ["Visualizar", "Cadastrar", "Editar"];

function extractSentence(text: string, original: string, markers: string[]): string | null {
  for (const m of markers) {
    const i = text.indexOf(norm(m));
    if (i < 0) continue;
    const rest = original.slice(i + m.length);
    const sentence = rest.split(/[.\n;]/)[0]?.trim();
    if (sentence && sentence.length > 8) return sentence.replace(/^[:\-–\s]+/, "").slice(0, 240);
  }
  return null;
}

function extractName(original: string): string | null {
  const patterns = [
    /(?:chamad[oa]|nome(?:ad[oa])?|se chama|batizad[oa] de|denominad[oa])\s+["“']?([A-Za-zÀ-ÿ0-9][\wÀ-ÿ .-]{1,30}?)["”']?(?=[\s,.;\n]|$)/i,
    /["“]([A-Za-zÀ-ÿ0-9][\wÀ-ÿ .-]{1,30})["”]/,
  ];
  for (const re of patterns) {
    const m = original.match(re);
    if (m?.[1]) return m[1].trim();
  }
  return null;
}

/**
 * Extrai do prompt inicial tudo o que puder ser mapeado para o Documento Mestre.
 */
export function extractAnswersFromPrompt(prompt: string): PrefillResult {
  const original = (prompt ?? "").trim();
  const patch: Record<string, unknown> = {};
  const origins: Record<string, FieldOrigin> = {};
  if (original.length < 12) return { patch, origins, matched: [] };

  const t = ` ${norm(original)} `;
  const put = (key: string, value: unknown) => {
    if (value === null || value === undefined) return;
    if (Array.isArray(value) && value.length === 0) return;
    if (typeof value === "string" && !value.trim()) return;
    patch[key] = value;
    origins[key] = "prompt";
  };

  // Identidade
  put("name", extractName(original));
  put("description", original.length > 20 ? original.slice(0, 400) : null);
  put("problem", extractSentence(t, original, ["resolve", "problema de", "problema:", "dor de", "para resolver"]));
  put("goal", extractSentence(t, original, ["objetivo", "meta e", "meta:", "quero", "preciso"]));
  put("audience", extractSentence(t, original, ["publico-alvo", "publico alvo", "voltado para", "destinado a", "para donos", "para clinicas", "para empresas"]));
  put("countries", pickMulti(t, COUNTRY_DICT));
  put("languages", pickMulti(t, LANGUAGE_DICT));

  const business = /gratuit|free\b/.test(t)
    ? /freemium/.test(t) ? "freemium" : "gratuito"
    : /freemium/.test(t)
      ? "freemium"
      : /(assinatura|mensalidade|pago|cobranca|plano mensal|saas pago)/.test(t)
        ? "pago"
        : null;
  put("business", business);
  if (/identidade visual|logo|branding/.test(t)) put("aiIdentity", true);

  // Tipo
  const systemType = pickOne(t, SYSTEM_TYPE_DICT);
  put("systemType", systemType);

  // Funcionalidades
  const modules = pickMulti(t, MODULE_DICT);
  put("modules", modules);

  // Perfis + permissões
  const roles = pickMulti(t, ROLE_DICT);
  if (roles.length) {
    put("roles", roles);
    const rolePerms: Record<string, string[]> = {};
    const roleAuthConfigs: Record<string, unknown> = {};
    for (const r of roles) {
      rolePerms[r] = r === "Cliente" || r === "Aluno" || r === "Paciente" ? ["Visualizar"] : PERMISSIONS_DEFAULT;
      roleAuthConfigs[r] = {
        method: "E-mail e Senha",
        email: "",
        initialPassword: "",
        aiPassword: true,
        changeOnFirst: true,
        recovery: /recuperacao de senha|esqueci minha senha/.test(t) ? true : null,
        twofa: /2fa|dois fatores/.test(t) ? true : null,
      };
    }
    put("rolePerms", rolePerms);
    put("roleAuthConfigs", roleAuthConfigs);
  }

  // Dashboards
  const dashboards = pickMulti(t, DASHBOARD_DICT);
  put("dashboards", dashboards);

  // Login
  put("logins", pickMulti(t, LOGIN_DICT));
  put("loginFeatures", pickMulti(t, LOGIN_FEATURE_DICT));

  // Landing
  const landingNo = /(sem landing|sem site publico|apenas painel|somente o painel|so o painel|sem pagina publica)/.test(t);
  const landingPages = pickMulti(t, LANDING_PAGE_DICT);
  if (landingNo) {
    put("hasLanding", false);
  } else if (/landing|site de vendas|pagina de vendas|pagina publica|site institucional/.test(t)) {
    put("hasLanding", true);
    put("landingPages", landingPages.length ? landingPages : ["Início"]);
    put("landingExtras", pickMulti(t, LANDING_EXTRA_DICT));
  }

  // Design
  put("designStyles", pickMulti(t, DESIGN_DICT));
  put("palette", pickOne(t, PALETTE_DICT));
  put("typography", pickOne(t, TYPOGRAPHY_DICT));
  put("designExtras", pickMulti(t, DESIGN_EXTRA_DICT));

  // Automações / banco / IA / integrações
  put("automations", pickMulti(t, AUTOMATION_DICT));
  put("dbFeatures", pickMulti(t, DB_DICT));
  put("aiFeatures", pickMulti(t, AI_DICT));
  const integrations = pickMulti(t, INTEGRATION_DICT);
  if (integrations.length) {
    put("integrations", integrations);
    const cfgs: Record<string, unknown> = {};
    for (const i of integrations) cfgs[i] = { mode: "later", fields: {} };
    put("integrationConfigs", cfgs);
  }

  return { patch, origins, matched: Object.keys(patch) };
}

export const ORIGIN_LABEL: Record<FieldOrigin, string> = {
  prompt: "Prompt Inicial",
  user: "Entrevista",
};

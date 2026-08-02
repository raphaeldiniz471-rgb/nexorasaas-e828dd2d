/**
 * NEXORA — NICHE INTELLIGENCE (autoridade única de resolução de nicho).
 *
 * Elimina o estado `no-match` da detecção de nicho. A resolução acontece em
 * três camadas, nesta ordem:
 *   1. Biblioteca curada (`NICHE_LIBRARY`) — conhecimento validado.
 *   2. Classificação semântica por setor (léxico + stemming pt-BR + sinônimos).
 *   3. Síntese determinística de um NichePack inédito a partir do texto real
 *      do briefing (nunca um fallback genérico).
 *
 * Nenhuma decisão criativa (cor/tipografia/arquitetura) é tomada aqui: o pack
 * carrega apenas conhecimento de domínio (entidades, módulos, páginas, KPIs).
 */
import { NICHE_LIBRARY, detectNiche, type NichePack, type NicheCategory } from "./niche-library.server";

/* ── normalização e stemming pt-BR ──────────────────────────────────── */

export function normalizeText(input: string): string {
  return (input || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const STOPWORDS = new Set(
  ("de da do das dos e a o as os um uma para por com sem sobre que quero preciso criar crie fazer faca sistema plataforma app aplicativo saas software gestao gerenciar meu minha nosso nossa em no na ao aos as pra".split(" ")),
);

const SUFFIXES = ["acoes", "acao", "amentos", "amento", "encias", "encia", "arias", "aria", "istas", "ista", "eiros", "eiro", "eiras", "eira", "icos", "ico", "icas", "ica", "oes", "ais", "res", "ns", "es", "s"];

export function stem(word: string): string {
  let w = word;
  for (const s of SUFFIXES) {
    if (w.length > s.length + 3 && w.endsWith(s)) {
      w = w.slice(0, -s.length);
      break;
    }
  }
  return w;
}

export function tokens(input: string): string[] {
  return normalizeText(input)
    .split(" ")
    .filter((t) => t.length > 2 && !STOPWORDS.has(t));
}

export function stems(input: string): string[] {
  return tokens(input).map(stem);
}

/* ── léxico setorial ────────────────────────────────────────────────── */

export type SectorSpec = {
  id: string;
  label: string;
  category: NicheCategory;
  terms: string[];
  entities: string[];
  modules: string[];
  kpis: string[];
  integrations: string[];
  actorLabel: string;
  assetLabel: string;
};

const S = (
  id: string, label: string, category: NicheCategory, terms: string[],
  entities: string[], modules: string[], kpis: string[], integrations: string[],
  actorLabel: string, assetLabel: string,
): SectorSpec => ({ id, label, category, terms, entities, modules, kpis, integrations, actorLabel, assetLabel });

export const SECTOR_LEXICON: SectorSpec[] = [
  S("saude", "Saúde e cuidado", "saude",
    ["saude", "clinica", "hospital", "medico", "medicina", "paciente", "enfermagem", "laboratorio", "exame", "consultorio", "odontologia", "fisioterapia", "psicologia", "farmacia", "diagnostico", "veterinaria", "vacina", "prontuario", "ambulatorio", "leito"],
    ["paciente", "profissional", "atendimento", "prontuario", "exame", "agenda", "pagamento"],
    ["Agenda", "Pacientes", "Atendimentos", "Prontuários", "Exames", "Financeiro", "Relatórios"],
    ["Atendimentos hoje", "Pacientes ativos", "Taxa de comparecimento", "Receita do mês", "Tempo médio de espera"],
    ["WhatsApp", "Google Agenda", "Assinatura digital"], "paciente", "atendimento"),
  S("educacao", "Educação e ensino", "educacao",
    ["educacao", "escola", "colegio", "universidade", "faculdade", "aluno", "professor", "curso", "ensino", "aula", "matricula", "turma", "boletim", "vestibular", "creche", "treinamento", "capacitacao", "biblioteca"],
    ["aluno", "professor", "turma", "aula", "matricula", "avaliacao", "mensalidade"],
    ["Alunos", "Turmas", "Aulas", "Avaliações", "Frequência", "Matrículas", "Financeiro"],
    ["Alunos ativos", "Frequência média", "Evasão", "Matrículas do mês", "Notas lançadas"],
    ["WhatsApp", "Google Classroom", "Pix", "E-mail"], "aluno", "turma"),
  S("industria", "Indústria e produção", "servicos",
    ["industria", "fabrica", "producao", "manufatura", "usina", "mineracao", "metalurgia", "montagem", "maquina", "chao de fabrica", "insumo", "ordem de producao", "manutencao", "drone", "siderurgia", "refinaria"],
    ["ordem_producao", "maquina", "insumo", "lote", "operador", "manutencao", "qualidade"],
    ["Ordens de produção", "Máquinas", "Insumos", "Manutenção", "Qualidade", "Estoque", "Relatórios"],
    ["OEE", "Ordens em aberto", "Paradas não planejadas", "Refugo", "Produção do turno"],
    ["ERP", "Sensores IoT", "Leitor de código de barras"], "operador", "ordem de produção"),
  S("turismo", "Turismo e hospitalidade", "servicos",
    ["turismo", "hotel", "pousada", "hospedagem", "reserva", "viagem", "passeio", "guia", "hostel", "resort", "check-in", "roteiro", "nautico", "marina", "clube"],
    ["hospede", "reserva", "acomodacao", "pacote", "pagamento", "avaliacao"],
    ["Reservas", "Hóspedes", "Acomodações", "Pacotes", "Check-in/out", "Financeiro"],
    ["Ocupação", "Diária média", "Reservas confirmadas", "Cancelamentos", "Receita por hóspede"],
    ["Booking", "Airbnb", "WhatsApp", "Gateway de pagamento"], "hóspede", "reserva"),
  S("logistica", "Logística e transporte", "servicos",
    ["logistica", "transporte", "frete", "entrega", "motorista", "rota", "armazem", "expedicao", "carga", "frota", "rastreamento", "distribuicao", "portuario"],
    ["carga", "rota", "motorista", "veiculo", "entrega", "cliente", "ocorrencia"],
    ["Cargas", "Rotas", "Motoristas", "Frota", "Entregas", "Ocorrências", "Financeiro"],
    ["Entregas no prazo", "Custo por rota", "Km rodados", "Ocorrências abertas", "Ocupação da frota"],
    ["Rastreamento GPS", "Correios", "WhatsApp"], "motorista", "entrega"),
  S("juridico", "Jurídico e advocacia", "servicos",
    ["advocacia", "juridico", "advogado", "processo", "peticao", "tribunal", "cliente juridico", "contrato juridico", "audiencia", "escritorio de advocacia", "prazo processual", "compliance"],
    ["cliente", "processo", "prazo", "audiencia", "documento", "honorario"],
    ["Clientes", "Processos", "Prazos", "Audiências", "Documentos", "Honorários"],
    ["Processos ativos", "Prazos da semana", "Audiências agendadas", "Honorários a receber", "Taxa de êxito"],
    ["PJe", "Assinatura digital", "E-mail"], "cliente", "processo"),
  S("engenharia", "Engenharia e obras", "servicos",
    ["engenharia", "obra", "construcao", "projeto tecnico", "arquitetura civil", "canteiro", "medicao", "empreiteira", "reforma", "laboratorio espacial", "estrutural"],
    ["obra", "etapa", "medicao", "equipe", "material", "orcamento", "diario"],
    ["Obras", "Etapas", "Medições", "Equipes", "Materiais", "Orçamentos", "Diário de obra"],
    ["Obras em andamento", "Avanço físico", "Desvio de custo", "Medições pendentes", "Equipes alocadas"],
    ["AutoCAD", "Planilhas", "WhatsApp"], "equipe", "obra"),
  S("agro", "Agronegócio", "servicos",
    ["agro", "fazenda", "agricultura", "pecuaria", "safra", "plantio", "colheita", "rebanho", "talhao", "produtor rural", "irrigacao", "silo", "zoologico"],
    ["talhao", "safra", "insumo", "animal", "aplicacao", "colheita", "custo"],
    ["Talhões", "Safras", "Insumos", "Rebanho", "Aplicações", "Colheita", "Custos"],
    ["Produtividade por hectare", "Custo por safra", "Aplicações do mês", "Estoque de insumos", "Cabeças ativas"],
    ["Estação meteorológica", "Sensores de solo", "Nota fiscal do produtor"], "produtor", "safra"),
  S("varejo", "Varejo e comércio", "comercio",
    ["varejo", "loja", "mercado", "supermercado", "ecommerce", "venda", "produto", "estoque", "pdv", "caixa", "atacado", "boutique", "marketplace"],
    ["produto", "pedido", "cliente", "estoque", "pagamento", "entrega"],
    ["Produtos", "Pedidos", "Clientes", "Estoque", "Vendas", "Financeiro"],
    ["Vendas do dia", "Ticket médio", "Ruptura de estoque", "Pedidos em aberto", "Margem"],
    ["Gateway de pagamento", "Correios", "Nota fiscal", "WhatsApp"], "cliente", "pedido"),
  S("financeiro", "Financeiro e fintech", "servicos",
    ["financeiro", "fintech", "banco", "credito", "cobranca", "investimento", "contabilidade", "conciliacao", "emprestimo", "seguro", "tesouraria", "pagamento recorrente"],
    ["conta", "transacao", "cliente", "cobranca", "conciliacao", "relatorio"],
    ["Contas", "Transações", "Cobranças", "Conciliação", "Clientes", "Relatórios"],
    ["Saldo consolidado", "Inadimplência", "Recebimentos do mês", "Transações do dia", "Margem líquida"],
    ["Pix", "Open Finance", "Gateway de pagamento", "Contabilidade"], "cliente", "transação"),
  S("crm", "CRM e vendas", "servicos",
    ["crm", "lead", "funil", "pipeline", "prospeccao", "oportunidade", "comercial", "vendedor", "negociacao", "pos-venda"],
    ["lead", "oportunidade", "contato", "atividade", "proposta", "negocio"],
    ["Leads", "Pipeline", "Propostas", "Atividades", "Clientes", "Relatórios"],
    ["Leads novos", "Taxa de conversão", "Pipeline aberto", "Ciclo de venda", "Receita fechada"],
    ["WhatsApp", "E-mail marketing", "Meta Ads", "Google Ads"], "lead", "oportunidade"),
  S("erp", "ERP e back-office", "servicos",
    ["erp", "backoffice", "compras", "fiscal", "suprimentos", "almoxarifado", "centro de custo", "nota fiscal", "patrimonio"],
    ["fornecedor", "compra", "produto", "centro_custo", "nota", "estoque"],
    ["Compras", "Fornecedores", "Estoque", "Fiscal", "Centros de custo", "Relatórios"],
    ["Compras do mês", "Giro de estoque", "Notas emitidas", "Custo por centro", "Contas a pagar"],
    ["Nota fiscal", "Contabilidade", "Bancos"], "comprador", "compra"),
  S("consultoria", "Consultoria e serviços profissionais", "servicos",
    ["consultoria", "consultor", "assessoria", "mentoria", "projeto de consultoria", "diagnostico empresarial", "horas faturaveis", "inteligencia militar", "pesquisa"],
    ["cliente", "projeto", "entrega", "hora", "contrato", "relatorio"],
    ["Clientes", "Projetos", "Entregas", "Horas", "Contratos", "Relatórios"],
    ["Projetos ativos", "Horas faturáveis", "Margem por projeto", "Entregas atrasadas", "Receita recorrente"],
    ["Slack", "Google Drive", "Assinatura digital"], "consultor", "projeto"),
  S("imobiliario", "Imobiliário", "servicos",
    ["imobiliaria", "imovel", "corretor", "aluguel", "locacao", "condominio", "sindico", "loteamento", "incorporadora"],
    ["imovel", "cliente", "visita", "proposta", "contrato", "corretor"],
    ["Imóveis", "Clientes", "Visitas", "Propostas", "Contratos", "Financeiro"],
    ["Imóveis ativos", "Visitas na semana", "Propostas abertas", "Contratos fechados", "Ticket médio"],
    ["Portais de imóveis", "Assinatura digital", "WhatsApp"], "corretor", "imóvel"),
  S("eventos", "Eventos e experiências", "servicos",
    ["evento", "festa", "congresso", "feira", "ingresso", "buffet de evento", "produtora", "credenciamento", "palestrante", "casamento"],
    ["evento", "participante", "ingresso", "fornecedor", "atividade", "pagamento"],
    ["Eventos", "Participantes", "Ingressos", "Fornecedores", "Programação", "Financeiro"],
    ["Ingressos vendidos", "Ocupação", "Receita por evento", "Check-ins", "Custo por participante"],
    ["Gateway de pagamento", "QR Code", "E-mail", "WhatsApp"], "participante", "evento"),
  S("estetica", "Beleza e estética", "beleza",
    ["estetica", "salao", "barbearia", "cabeleireiro", "manicure", "spa", "depilacao", "maquiagem", "clinica de estetica", "beleza"],
    ["cliente", "profissional", "servico", "agendamento", "comanda", "produto"],
    ["Agenda", "Clientes", "Serviços", "Profissionais", "Comandas", "Financeiro"],
    ["Agendamentos hoje", "Faturamento", "Ticket médio", "Taxa de retorno", "Ocupação"],
    ["WhatsApp", "Pix", "Google Agenda"], "cliente", "agendamento"),
  S("alimentacao", "Alimentação", "alimentacao",
    ["restaurante", "lanchonete", "pizzaria", "cafeteria", "bar", "delivery", "cozinha", "cardapio", "hamburgueria", "confeitaria", "food"],
    ["pedido", "item", "cardapio", "cliente", "mesa", "estoque"],
    ["Pedidos", "Cardápio", "Mesas", "Delivery", "Estoque", "Financeiro"],
    ["Pedidos hoje", "Ticket médio", "Tempo de preparo", "Mesas ocupadas", "Receita do dia"],
    ["iFood", "WhatsApp", "Impressora térmica", "Maquininha"], "cliente", "pedido"),
  S("fitness", "Fitness e treinamento", "fitness",
    ["academia", "crossfit", "personal", "musculacao", "treino", "atleta", "pilates", "yoga", "natacao", "box"],
    ["aluno", "treino", "turma", "presenca", "plano", "avaliacao"],
    ["Alunos", "Treinos", "Turmas", "Presenças", "Planos", "Financeiro"],
    ["Alunos ativos", "Check-ins", "Inadimplência", "Retenção", "Novos alunos"],
    ["WhatsApp", "Pix", "Catraca", "Wearables"], "aluno", "treino"),
  S("religioso", "Comunidades, igrejas e ONGs", "servicos",
    ["igreja", "ong", "doacao", "voluntario", "membro", "comunidade", "paroquia", "instituto social", "beneficiario", "campanha social"],
    ["membro", "doacao", "voluntario", "evento", "celula", "beneficiario"],
    ["Membros", "Doações", "Voluntários", "Eventos", "Projetos sociais", "Financeiro"],
    ["Membros ativos", "Doações do mês", "Voluntários engajados", "Beneficiários atendidos", "Eventos realizados"],
    ["Pix", "WhatsApp", "E-mail"], "membro", "doação"),
  S("tecnologia", "Tecnologia e SaaS", "servicos",
    ["saas", "software", "api", "devops", "aplicacao", "assinatura", "multi-tenant", "integracao", "plataforma digital", "infraestrutura"],
    ["conta", "usuario", "assinatura", "workspace", "integracao", "uso"],
    ["Contas", "Usuários", "Assinaturas", "Integrações", "Uso", "Faturamento"],
    ["MRR", "Churn", "Usuários ativos", "Uso por conta", "Tickets abertos"],
    ["Stripe", "Webhooks", "Slack", "API pública"], "usuário", "assinatura"),
];

const SECTOR_STEMS = SECTOR_LEXICON.map((s) => ({
  sector: s,
  stemSet: new Set(s.terms.map((t) => stem(normalizeText(t).split(" ")[0] ?? t))),
  phrases: s.terms.filter((t) => t.includes(" ")),
}));

export type SectorMatch = { sector: SectorSpec; score: number };

/** Classificação semântica por setor (determinística, sem IA). */
export function classifySector(text: string): SectorMatch {
  const norm = normalizeText(text);
  const st = stems(text);
  const counts = new Map<string, number>();
  for (const w of st) counts.set(w, (counts.get(w) ?? 0) + 1);
  let best: SectorMatch | null = null;
  for (const entry of SECTOR_STEMS) {
    let score = 0;
    for (const [w, n] of counts) if (entry.stemSet.has(w)) score += 3 * n;
    for (const p of entry.phrases) if (norm.includes(p)) score += 5;
    if (!best || score > best.score || (score === best.score && entry.sector.id < best.sector.id)) {
      if (!best || score > best.score) best = { sector: entry.sector, score };
    }
  }
  return best ?? { sector: SECTOR_LEXICON[SECTOR_LEXICON.length - 1], score: 0 };
}

/* ── síntese de NichePack inédito ───────────────────────────────────── */

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** Termos de domínio do texto que não pertencem ao léxico setorial. */
function domainTerms(text: string, sector: SectorSpec): string[] {
  const lex = new Set(sector.terms.flatMap((t) => normalizeText(t).split(" ")).map(stem));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tokens(text)) {
    const s = stem(raw);
    if (lex.has(s) || seen.has(s) || raw.length < 4) continue;
    seen.add(s);
    out.push(raw);
    if (out.length >= 6) break;
  }
  return out;
}

function slugify(text: string): string {
  return normalizeText(text).split(" ").slice(0, 3).join("-") || "nicho";
}

/**
 * Constrói um NichePack completo para um nicho inédito, ancorado no texto real
 * do briefing + conhecimento do setor. Determinístico: mesma entrada, mesmo pack.
 */
export function synthesizeNichePack(text: string, sectorMatch?: SectorMatch): NichePack {
  const match = sectorMatch ?? classifySector(text);
  const sector = match.sector;
  const terms = domainTerms(text, sector);
  const label = terms.length ? `${cap(terms[0])} — ${sector.label}` : sector.label;
  const key = `sintetizado-${slugify(terms.length ? terms.join(" ") : sector.id)}`;
  const entities = Array.from(new Set([...sector.entities, ...terms.map((t) => normalizeText(t).replace(/\s+/g, "_"))])).slice(0, 12);
  const modules = Array.from(new Set([...sector.modules, ...terms.slice(0, 2).map((t) => cap(t))])).slice(0, 10);
  const pages = [
    { slug: "/dashboard", type: "dashboard", sections: ["kpi-grid", "chart-line", "activity-feed"] },
    ...entities.slice(0, 5).map((e) => ({ slug: `/${e.replace(/_/g, "-")}`, type: "list", sections: ["table", "filters", "form"] })),
    { slug: `/${entities[0]?.replace(/_/g, "-") ?? "registros"}/$id`, type: "detail", sections: ["detail", "timeline"] },
    { slug: "/relatorios", type: "dashboard", sections: ["kpi-grid", "chart-bar", "table"] },
  ];
  return {
    key,
    aliases: Array.from(new Set([...terms, sector.id])),
    label,
    category: sector.category,
    description: `Operação de ${label} — modelo derivado do briefing real do cliente.`,
    audience: `${cap(sector.actorLabel)}s e equipes que operam ${label}.`,
    objective: `Centralizar a operação de ${label} em um único sistema, do ${sector.actorLabel} até o resultado.`,
    mainFlow: [`Cadastro de ${sector.actorLabel}`, `Registro de ${sector.assetLabel}`, "Acompanhamento diário", "Relatórios e decisão"],
    entities,
    modules,
    pages,
    kpis: sector.kpis,
    charts: ["chart-line", "chart-bar", "chart-donut"],
    integrations: sector.integrations,
    navigation: ["Painel", ...modules.slice(0, 7)],
    mood: sector.category,
    font: "sans",
    density: "comfortable",
    userTypes: ["Admin", cap(sector.actorLabel), "Operador"],
    permissions: ["Admin: acesso total", `${cap(sector.actorLabel)}: própria carteira`, "Operador: rotina diária"],
    businessRules: [
      `Todo ${sector.assetLabel} pertence a um ${sector.actorLabel} identificado`,
      `Nenhum ${sector.assetLabel} pode ser concluído sem registro de responsável`,
    ],
    imageStrategy: `Imagens reais do universo de ${label}; proibido estoque genérico de escritório.`,
    landing: undefined,
    auth: { loginFields: ["email", "senha"], signupFields: ["nome", "email", "senha", "telefone"] },
  };
}

/* ── resolução oficial ──────────────────────────────────────────────── */

export type NicheResolution = {
  pack: NichePack;
  source: "library" | "sector" | "synthesized";
  sector: string;
  confidence: number;
};

const LIBRARY_BY_SECTOR = new Map<string, NichePack>();
for (const s of SECTOR_LEXICON) {
  const hit = NICHE_LIBRARY.find((p) => p.aliases.some((a) => s.terms.includes(normalizeText(a))));
  if (hit) LIBRARY_BY_SECTOR.set(s.id, hit);
}

/**
 * Resolve o nicho de qualquer briefing. NUNCA retorna null e NUNCA devolve um
 * pack genérico: quando não há conhecimento curado, sintetiza um pack próprio.
 */
export function resolveNiche(text: string): NicheResolution {
  const curated = detectNiche(text);
  const match = classifySector(text);
  if (curated) return { pack: curated, source: "library", sector: match.sector.id, confidence: 1 };
  if (match.score >= 6) {
    const bySector = LIBRARY_BY_SECTOR.get(match.sector.id);
    if (bySector) return { pack: bySector, source: "sector", sector: match.sector.id, confidence: 0.8 };
  }
  return { pack: synthesizeNichePack(text, match), source: "synthesized", sector: match.sector.id, confidence: match.score > 0 ? 0.6 : 0.4 };
}

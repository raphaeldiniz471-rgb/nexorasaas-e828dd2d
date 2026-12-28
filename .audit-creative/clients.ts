/**
 * AUDITORIA CRIATIVA — geração determinística de clientes simulados.
 * 10 nichos × 100 clientes distintos (combinatória determinística, sem RNG global).
 */
import type { MasterAnswers } from "../src/lib/master-document.server";

export type NicheSpec = {
  slug: string;
  systemType: string;
  business: string;
  brands: string[];
  segments: string[];
  problems: string[];
  goals: string[];
  audiences: string[];
  modules: string[][];
  roles: string[][];
  palettes: string[];
  typographies: string[];
  styles: string[][];
};

const P = (...xs: string[]) => xs;

export const NICHES: NicheSpec[] = [
  {
    slug: "clinica", systemType: "Clínica", business: "Clínica de saúde",
    brands: P("Vitalis", "Clinix", "SaúdeViva", "Nucleo Clínico", "CuidaMais", "Prontus", "MedFlow", "Anima Saúde", "Clínica Aurora", "Vida Plena"),
    segments: P("fisioterapia", "odontologia", "psicologia", "dermatologia", "pediatria", "nutrição", "oftalmologia", "ortopedia", "cardiologia", "neurologia"),
    problems: P("faltas em consultas sem aviso prévio", "prontuários em papel e laudos dispersos", "orçamentos não aprovados pelos pacientes", "fila de espera sem priorização clínica", "retorno de exames demorado"),
    goals: P("reduzir faltas e ocupar a agenda", "centralizar prontuário e evolução clínica", "elevar aprovação de orçamentos", "encurtar o tempo até o laudo", "acompanhar adesão ao tratamento"),
    audiences: P("pacientes particulares", "pacientes de convênio", "pais de pacientes pediátricos", "pacientes encaminhados", "pacientes de tratamento contínuo"),
    modules: [P("Pacientes", "Consultas", "Prontuários", "Agenda"), P("Pacientes", "Tratamentos", "Orçamentos", "Convênios", "Financeiro"), P("Pacientes", "Exames", "Laudos", "Encaminhamentos"), P("Pacientes", "Sessões", "Evoluções", "Recibos", "Agenda"), P("Pacientes", "Profissionais", "Escalas", "Procedimentos", "Estoque clínico")],
    roles: [P("Gestor", "Profissional", "Recepção"), P("Diretor clínico", "Especialista", "Secretaria", "Paciente"), P("Coordenador", "Técnico", "Atendimento")],
    palettes: P("Azul profundo e cinza", "Branco e menta", "Lilás e off-white", "Verde clínico e areia", "Grafite e âmbar"),
    typographies: P("Sans neutra", "Serifada editorial", "Sans arredondada", "Sans humanista", "Serifada display"),
    styles: [P("Clínico", "Sóbrio"), P("Limpo", "Amigável"), P("Acolhedor", "Discreto"), P("Institucional", "Confiável")],
  },
  {
    slug: "academia", systemType: "Academia", business: "Academia e treinamento",
    brands: P("Ferro Bruto", "Zen Flow", "SwimTrack", "Pulse Fit", "Arena Move", "Corpo Livre", "Alta Performance", "Studio Ritmo", "Box Origem", "Força Viva"),
    segments: P("crossfit", "yoga", "natação", "musculação", "pilates", "funcional", "lutas", "dança", "corrida", "treino online"),
    problems: P("alunos abandonam o plano no terceiro mês", "turmas lotadas sem controle de vagas", "evolução dos alunos não registrada", "inadimplência de mensalidade alta", "professores sem visão da carga do aluno"),
    goals: P("elevar retenção de alunos", "equilibrar lotação das turmas", "registrar evolução física real", "reduzir inadimplência", "personalizar treinos por objetivo"),
    audiences: P("alunos iniciantes", "atletas amadores", "praticantes 30-55", "adolescentes e pais", "alunos de treino remoto"),
    modules: [P("Alunos", "Treinos", "Turmas", "Presenças"), P("Alunos", "Planos", "Mensalidades", "Check-ins", "Avaliações"), P("Atletas", "WOD", "Ranking", "PRs", "Turmas"), P("Alunos", "Aulas", "Créditos", "Instrutores"), P("Alunos", "Níveis", "Avaliações", "Matrículas", "Professores")],
    roles: [P("Gestor", "Instrutor", "Aluno"), P("Coach", "Atleta"), P("Coordenador", "Professor", "Responsável")],
    palettes: P("Preto e laranja", "Areia e verde sálvia", "Azul piscina e branco", "Grafite e limão", "Vinho e creme"),
    typographies: P("Sans condensada", "Serifada suave", "Sans humanista", "Sans geométrica", "Display esportiva"),
    styles: [P("Energético", "Bruto"), P("Minimalista", "Calmo"), P("Claro", "Didático"), P("Premium", "Motivacional")],
  },
  {
    slug: "restaurante", systemType: "Restaurante", business: "Alimentação",
    brands: P("Fornalha", "Grão & Cia", "Buffet Real", "Mesa Nobre", "Sabor da Casa", "Cozinha Viva", "Pátio Gourmet", "Brasa & Sal", "Doce Ofício", "Bistrô Norte"),
    segments: P("pizzaria", "cafeteria", "buffet de eventos", "restaurante à la carte", "hamburgueria", "confeitaria", "delivery próprio", "food park", "churrascaria", "comida saudável"),
    problems: P("pedidos atrasam na cozinha", "estoque de insumos sem controle", "delivery com rota improvisada", "cardápio sem margem calculada", "clientes não voltam"),
    goals: P("reduzir tempo de preparo", "controlar custo de insumo por prato", "organizar entregas por rota", "aumentar ticket médio", "criar recorrência de clientes"),
    audiences: P("famílias do bairro", "público corporativo do almoço", "consumidores de delivery", "noivos e empresas", "clientes de assinatura"),
    modules: [P("Pedidos", "Cardápio", "Cozinha", "Entregadores"), P("Assinaturas", "Produtos", "Clientes", "Loja", "Estoque"), P("Eventos", "Orçamentos", "Cardápios", "Equipe", "Fornecedores"), P("Mesas", "Comandas", "Garçons", "Caixa"), P("Insumos", "Fichas técnicas", "Compras", "Produção", "Perdas")],
    roles: [P("Gerente", "Cozinha", "Entregador"), P("Barista", "Gestor"), P("Comercial", "Produção", "Diretor"), P("Maître", "Garçom", "Caixa")],
    palettes: P("Vermelho tijolo e creme", "Marrom café e bege", "Dourado e grafite", "Verde oliva e branco", "Preto e cobre"),
    typographies: P("Serifada rústica", "Sans geométrica", "Serifada display", "Sans neutra", "Manuscrita + sans"),
    styles: [P("Artesanal", "Quente"), P("Aconchegante", "Editorial"), P("Elegante", "Formal"), P("Vibrante", "Popular")],
  },
  {
    slug: "escola", systemType: "Escola", business: "Educação",
    brands: P("Saber Vivo", "Escola Horizonte", "Aprender+", "Colégio Ápice", "Trilha Educa", "Mentes Livres", "Instituto Norte", "Casa do Saber", "EducaFlow", "Nova Escola Digital"),
    segments: P("educação infantil", "ensino fundamental", "cursos livres", "pré-vestibular", "escola de idiomas", "escola técnica", "reforço escolar", "EAD", "escola de música", "educação corporativa"),
    problems: P("notas e frequência em planilhas", "pais sem acompanhamento do aluno", "evasão de matrículas no meio do ano", "professores sem plano de aula centralizado", "comunicação escolar fragmentada"),
    goals: P("centralizar boletim e frequência", "aproximar responsáveis da rotina escolar", "reduzir evasão", "padronizar planejamento pedagógico", "unificar comunicação com famílias"),
    audiences: P("pais e responsáveis", "alunos adolescentes", "alunos adultos", "professores e coordenação", "empresas contratantes"),
    modules: [P("Alunos", "Turmas", "Notas", "Frequência"), P("Matrículas", "Responsáveis", "Mensalidades", "Comunicados"), P("Cursos", "Aulas", "Provas", "Certificados", "Professores"), P("Alunos", "Planos de aula", "Avaliações", "Boletins", "Ocorrências"), P("Turmas", "Horários", "Salas", "Professores", "Materiais")],
    roles: [P("Direção", "Coordenação", "Professor", "Responsável"), P("Secretaria", "Professor", "Aluno"), P("Gestor", "Tutor", "Aluno")],
    palettes: P("Azul royal e amarelo", "Verde e branco", "Bordô e creme", "Laranja e grafite", "Índigo e areia"),
    typographies: P("Sans arredondada", "Serifada acadêmica", "Sans neutra", "Sans humanista", "Display escolar"),
    styles: [P("Didático", "Claro"), P("Institucional", "Clássico"), P("Lúdico", "Colorido"), P("Moderno", "Objetivo")],
  },
  {
    slug: "petshop", systemType: "Pet Shop", business: "Serviços para pets",
    brands: P("Patas & Cia", "AuMiau", "Pet Vida", "Focinho Feliz", "Reino Animal", "PetCare Pro", "Bicho Bom", "Casa Pet", "Amigo Fiel", "Pelo Nobre"),
    segments: P("banho e tosa", "clínica veterinária", "hotelzinho", "creche pet", "loja de rações", "adestramento", "táxi pet", "pet delivery", "estética animal", "planos de saúde pet"),
    problems: P("agenda de banho e tosa sobreposta", "histórico de vacinas perdido", "tutores esquecem retornos", "estoque de ração desatualizado", "sem controle de tutores recorrentes"),
    goals: P("organizar a agenda de serviços", "manter carteira de vacinação digital", "lembrar tutores dos retornos", "controlar estoque de produtos", "fidelizar tutores"),
    audiences: P("tutores de cães e gatos", "tutores de pets idosos", "criadores", "clientes de assinatura pet", "tutores urbanos"),
    modules: [P("Pets", "Tutores", "Serviços", "Agenda"), P("Pets", "Vacinas", "Consultas", "Prontuário", "Veterinários"), P("Hospedagens", "Pets", "Baias", "Check-ins"), P("Produtos", "Estoque", "Vendas", "Clientes", "Fornecedores"), P("Pets", "Assinaturas", "Banhos", "Tosas", "Fidelidade")],
    roles: [P("Gestor", "Tosador", "Atendente"), P("Veterinário", "Recepção", "Tutor"), P("Coordenador", "Cuidador", "Tutor")],
    palettes: P("Verde menta e branco", "Azul céu e amarelo", "Coral e areia", "Roxo suave e branco", "Marrom e verde"),
    typographies: P("Sans arredondada", "Display amigável", "Sans neutra", "Serifada suave", "Sans geométrica"),
    styles: [P("Amigável", "Colorido"), P("Limpo", "Confiável"), P("Divertido", "Próximo"), P("Premium", "Cuidadoso")],
  },
  {
    slug: "barbearia", systemType: "Barbearia", business: "Beleza e estética",
    brands: P("Navalha de Ouro", "Barba Nobre", "Corte Real", "Old Town Barber", "Studio Fio", "Lâmina & Estilo", "Barbearia Central", "Cabana Barber", "Fio Nobre", "Clube do Corte"),
    segments: P("barbearia clássica", "barbershop moderna", "salão unissex", "estúdio de estética", "clube de assinatura de cortes", "barbearia infantil", "salão de beleza", "studio de sobrancelhas", "spa masculino", "barbearia itinerante"),
    problems: P("cadeiras ociosas em horários fracos", "clientes faltam sem avisar", "comissão de barbeiros calculada à mão", "sem histórico de preferência do cliente", "fila de espera desorganizada"),
    goals: P("ocupar horários ociosos", "reduzir no-show", "automatizar comissões", "personalizar atendimento recorrente", "organizar fila e encaixes"),
    audiences: P("homens 20-45", "clientes de assinatura", "público executivo", "pais e filhos", "clientes de bairro"),
    modules: [P("Clientes", "Agendamentos", "Serviços", "Barbeiros"), P("Assinaturas", "Clientes", "Cortes", "Comissões", "Caixa"), P("Agenda", "Profissionais", "Fila", "Encaixes"), P("Clientes", "Histórico", "Produtos", "Vendas", "Fidelidade"), P("Unidades", "Cadeiras", "Escalas", "Serviços", "Financeiro")],
    roles: [P("Dono", "Barbeiro", "Cliente"), P("Gerente", "Profissional", "Recepção"), P("Franqueado", "Operador")],
    palettes: P("Preto e ouro", "Grafite e cobre", "Madeira e verde escuro", "Bordô e creme", "Azul petróleo e branco"),
    typographies: P("Serifada display", "Sans condensada", "Slab vintage", "Sans neutra", "Display retrô"),
    styles: [P("Vintage", "Masculino"), P("Premium", "Escuro"), P("Moderno", "Direto"), P("Urbano", "Bruto")],
  },
  {
    slug: "advocacia", systemType: "Advocacia", business: "Serviços jurídicos",
    brands: P("Lex Prima", "Juris Norte", "Advocacia Aurora", "Barros & Associados", "Foro Digital", "Direito Vivo", "Causa Justa", "Tribuna Legal", "Pacto Advocacia", "Instituto Jurídico Alfa"),
    segments: P("direito trabalhista", "direito de família", "tributário", "previdenciário", "empresarial", "criminal", "imobiliário", "consumidor", "ambiental", "contratos"),
    problems: P("prazos processuais perdidos", "documentos de clientes espalhados", "honorários sem controle de recebimento", "andamento processual não comunicado", "sem visão da carteira de casos"),
    goals: P("nunca perder prazo processual", "centralizar documentos por caso", "controlar honorários e êxito", "manter cliente informado", "medir produtividade do escritório"),
    audiences: P("pessoas físicas em litígio", "empresas contratantes", "clientes recorrentes", "sindicatos e associações", "startups"),
    modules: [P("Clientes", "Processos", "Prazos", "Documentos"), P("Casos", "Audiências", "Honorários", "Contratos", "Advogados"), P("Clientes", "Consultas", "Pareceres", "Contratos"), P("Processos", "Andamentos", "Custas", "Tarefas", "Equipe"), P("Leads", "Propostas", "Contratos", "Faturamento", "Clientes")],
    roles: [P("Sócio", "Advogado", "Estagiário"), P("Coordenador jurídico", "Advogado", "Cliente"), P("Diretor", "Paralegal", "Financeiro")],
    palettes: P("Azul marinho e dourado", "Grafite e branco", "Verde escuro e bege", "Bordô e cinza", "Preto e prata"),
    typographies: P("Serifada institucional", "Sans neutra", "Serifada editorial", "Sans humanista", "Slab formal"),
    styles: [P("Institucional", "Sóbrio"), P("Clássico", "Formal"), P("Moderno", "Confiável"), P("Discreto", "Elegante")],
  },
  {
    slug: "hotel", systemType: "Hotel", business: "Hospitalidade",
    brands: P("Pousada Mirante", "Hotel Solar", "Vista Serra", "Casa Marina", "Refúgio Azul", "Hotel Praça", "Villa Nova", "Estalagem Norte", "Bay Resort", "Hostel Central"),
    segments: P("pousada de praia", "hotel executivo", "resort familiar", "hostel urbano", "hotel fazenda", "flat corporativo", "chalés de montanha", "hotel boutique", "camping estruturado", "aparthotel"),
    problems: P("overbooking entre canais de venda", "check-in lento na recepção", "governança sem visão dos quartos", "tarifas iguais em alta e baixa temporada", "hóspedes não retornam"),
    goals: P("eliminar overbooking", "acelerar check-in e check-out", "organizar governança e limpeza", "praticar tarifa dinâmica", "fidelizar hóspedes"),
    audiences: P("turistas de lazer", "viajantes corporativos", "famílias em férias", "casais em fim de semana", "grupos e excursões"),
    modules: [P("Reservas", "Quartos", "Hóspedes", "Check-in"), P("Tarifas", "Canais", "Reservas", "Disponibilidade", "Financeiro"), P("Quartos", "Governança", "Manutenção", "Equipe"), P("Hóspedes", "Estadias", "Consumo", "Faturas", "Fidelidade"), P("Reservas", "Eventos", "Restaurante", "Transfers", "Hóspedes")],
    roles: [P("Gerente", "Recepção", "Governança"), P("Diretor", "Reservas", "Hóspede"), P("Supervisor", "Camareira", "Manutenção")],
    palettes: P("Azul oceano e areia", "Verde mata e madeira", "Off-white e terracota", "Marinho e dourado", "Cinza claro e coral"),
    typographies: P("Serifada elegante", "Sans humanista", "Display editorial", "Sans neutra", "Serifada suave"),
    styles: [P("Acolhedor", "Fotográfico"), P("Premium", "Sereno"), P("Natural", "Rústico"), P("Contemporâneo", "Clean")],
  },
  {
    slug: "crm", systemType: "CRM", business: "Vendas e relacionamento",
    brands: P("Closer HQ", "Casa Cliente", "Alumni Bond", "PipeReal", "Contato Vivo", "Funil Norte", "Relaciona+", "Deal Studio", "Base Fiel", "Vendas Claras"),
    segments: P("inside sales", "pós-venda de construtora", "relacionamento universitário", "imobiliária", "consórcio", "seguros", "agência de marketing", "franquias", "indústria B2B", "distribuidora"),
    problems: P("follow-up perdido entre vendedores", "funil sem previsibilidade", "chamados de clientes sem SLA", "base de contatos desatualizada", "metas sem acompanhamento diário"),
    goals: P("padronizar cadência de contato", "prever receita do funil", "cumprir SLA de atendimento", "higienizar e segmentar a base", "acompanhar meta por vendedor"),
    audiences: P("times comerciais B2B", "corretores", "gestores de relacionamento", "franqueados", "equipes de atendimento"),
    modules: [P("Leads", "Negócios", "Cadências", "Metas"), P("Clientes", "Chamados", "SLA", "Equipe", "Relatórios"), P("Contatos", "Campanhas", "Eventos", "Segmentos", "Doações"), P("Funil", "Propostas", "Contratos", "Comissões", "Vendedores"), P("Clientes", "Interações", "Tarefas", "Pipeline", "Produtos")],
    roles: [P("Gestor de vendas", "SDR", "Closer"), P("Coordenador", "Atendimento", "Técnico"), P("Diretoria", "Gestor de relacionamento", "Voluntário")],
    palettes: P("Índigo e branco", "Concreto e amarelo", "Bordô e creme", "Azul elétrico e grafite", "Verde esmeralda e branco"),
    typographies: P("Sans neutra", "Sans condensada", "Serifada acadêmica", "Sans geométrica", "Mono + sans"),
    styles: [P("Denso", "Técnico"), P("Funcional", "Direto"), P("Institucional", "Clássico"), P("Moderno", "Analítico")],
  },
  {
    slug: "financeiro", systemType: "Financeiro", business: "Gestão financeira",
    brands: P("Caixa Claro", "Fluxo Certo", "Contábil Vivo", "Saldo Azul", "Meta Financeira", "Norte Capital", "Conta Firme", "Grão Financeiro", "Balanço Pro", "Cofre Digital"),
    segments: P("contabilidade consultiva", "gestão de fluxo de caixa", "cobrança recorrente", "controle de investimentos", "financeiro de clínicas", "BPO financeiro", "crédito para PMEs", "gestão de condomínios", "consórcio", "planejamento pessoal"),
    problems: P("fluxo de caixa sem projeção", "inadimplência sem régua de cobrança", "conciliação bancária manual", "custos por centro não rastreados", "relatórios fechados com atraso"),
    goals: P("projetar caixa com 90 dias", "reduzir inadimplência com régua automática", "automatizar conciliação", "ratear custos por centro", "fechar o mês em tempo real"),
    audiences: P("pequenas empresas", "escritórios contábeis", "gestores financeiros", "síndicos e condôminos", "profissionais autônomos"),
    modules: [P("Contas a pagar", "Contas a receber", "Fluxo de caixa", "Relatórios"), P("Cobranças", "Clientes", "Boletos", "Régua", "Conciliação"), P("Lançamentos", "Centros de custo", "Orçamentos", "DRE", "Bancos"), P("Investimentos", "Carteiras", "Aportes", "Rendimentos", "Metas"), P("Empresas", "Obrigações", "Documentos", "Impostos", "Equipe")],
    roles: [P("Controller", "Analista financeiro", "Diretoria"), P("Gestor", "Cobrança", "Cliente"), P("Contador", "Assistente", "Empresa cliente")],
    palettes: P("Azul profundo e verde", "Grafite e âmbar", "Petróleo e menta", "Preto e verde limão", "Cinza e azul claro"),
    typographies: P("Sans neutra", "Mono + sans", "Sans geométrica", "Serifada sóbria", "Sans humanista"),
    styles: [P("Analítico", "Denso"), P("Sóbrio", "Corporativo"), P("Claro", "Objetivo"), P("Premium", "Confiável")],
  },
];

export type AuditClient = {
  id: string;
  niche: string;
  name: string;
  answers: MasterAnswers;
};

const pick = <T,>(arr: T[], i: number): T => arr[i % arr.length];

export function buildClients(perNiche: number): AuditClient[] {
  const out: AuditClient[] = [];
  for (const n of NICHES) {
    for (let i = 0; i < perNiche; i++) {
      const brand = pick(n.brands, i);
      const seg = pick(n.segments, i * 3 + 1);
      const name = i < n.brands.length ? brand : `${brand} ${capitalize(seg.split(" ")[0])}`;
      const modules = pick(n.modules, i * 2 + 1);
      const roles = pick(n.roles, i + 1);
      const problem = pick(n.problems, i * 2);
      const goal = pick(n.goals, i * 3);
      const audience = pick(n.audiences, i * 4 + 2);
      const answers = {
        name, sloganMode: "existing", slogan: name,
        description: `${n.business} focada em ${seg} que precisa organizar ${modules.slice(0, 3).join(", ").toLowerCase()}`,
        problem, goal, audience,
        countries: ["Brasil"], languages: ["pt-BR"],
        business: `${n.business} — ${seg}`, systemType: n.systemType,
        modules, roles,
        rolePerms: Object.fromEntries(roles.map((r, k) => [r, modules.slice(0, Math.max(2, modules.length - k))])),
        dashboards: [roles[0]],
        dashboardKpis: { [roles[0]]: modules.slice(0, 3) },
        logins: ["E-mail e senha"], loginFeatures: ["Recuperação de senha"],
        hasLanding: true, landingPages: ["Home", "Contato"], landingExtras: [],
        designStyles: pick(n.styles, i + 3), palette: pick(n.palettes, i * 2 + 1), typography: pick(n.typographies, i * 3 + 2),
        automations: i % 2 === 0 ? [`Lembrete automático de ${modules[1].toLowerCase()}`] : [],
        dbFeatures: [], aiFeatures: i % 3 === 0 ? [`Sugestão inteligente em ${modules[0].toLowerCase()}`] : [],
        integrations: i % 4 === 0 ? ["WhatsApp"] : [],
      } as unknown as MasterAnswers;
      out.push({ id: `${n.slug}-${String(i + 1).padStart(3, "0")}`, niche: n.slug, name, answers });
    }
  }
  return out;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * NEXORA V40.1 — padrões de instrução, rótulo e metadado.
 * Regra de segurança: na dúvida entre publicar e não publicar → não publicar.
 */

export const normalize = (s: string): string =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Verbos/expressões operacionais: o usuário está mandando fazer, não informando conteúdo. */
export const INSTRUCTION_RE =
  /\b(crie|criar|cria|faca|faça|fazer|monte|montar|construa|construir|desenvolv\w*|gere|gerar|quero|queria|desejo|preciso|precisamos|gostaria|adicione|adicionar|coloque|colocar|remova|remover|troque|trocar|mude|mudar|altere|alterar|melhore|melhorar|ajuste|ajustar|refaça|atualize|implemente|use|utilize|inclua|incluir|deixe|deixa|bote|botar|põe|ponha)\b/i;

/** Construções "deseja transmitir X" — sensação/posicionamento, jamais identidade. */
export const FEELING_RE =
  /\b(?:(?:a\s+(?:marca|empresa|loja|cafeteria|cl[íi]nica)|o\s+(?:neg[óo]cio|espa[çc]o))\s+)?(?:deseja|quer|queremos|quero|gostaria de|busca|pretende|objetivo\s+[ée])\s+(?:transmitir|passar(?:\s+a\s+sensa[çc][ãa]o\s+de)?|comunicar|parecer|demonstrar|reforçar|refor[çc]ar)\s+(?:a\s+sensa[çc][ãa]o\s+de\s+|uma\s+sensa[çc][ãa]o\s+de\s+|mais\s+|ser\s+)?([a-zà-ÿ][\wà-ÿ\s-]{2,40})/gi;

/** Rótulos de UI / conceitos estruturais — nunca são dados do negócio. */
export const UI_LABELS = [
  "servicos", "servico", "produtos", "produto", "depoimentos", "depoimento",
  "contato", "contatos", "apresentacao", "diferenciais", "diferencial",
  "proximo passo", "proximos passos", "sobre", "sobre nos", "clientes",
  "galeria", "portfolio", "faq", "duvidas", "perguntas frequentes",
  "equipe", "time", "precos", "planos", "localizacao", "endereco",
  "avaliacoes", "beneficios", "vantagens", "cta", "rodape", "footer",
  "header", "menu", "hero", "banner", "chamada", "descricao", "titulo",
  "subtitulo", "resumo", "objetivo", "publico alvo", "conteudo", "secao",
];

/** Nomes de campos internos do contexto semântico — nunca chegam ao gerador como copy. */
export const INTERNAL_FIELDS = [
  "brand", "brand_name", "business", "business_type", "intent", "preferences",
  "constraints", "facts", "inferences", "missinginformation", "missing information",
  "sections", "confidence", "validation", "semantictype", "semantic type",
  "provenance", "publishable", "sourceprompt", "source prompt", "safesummary",
  "conversiongoal", "conversion goal", "desired_feeling", "desired feeling",
  "visualdirection", "socialproof", "promptkinds", "completeness", "unknown",
  "placeholder", "lorem ipsum", "todo", "tbd", "n/a", "null", "undefined",
];

export const isUiLabel = (s: string): boolean => UI_LABELS.includes(normalize(s));

export const isInternalField = (s: string): boolean => {
  const n = normalize(s);
  return INTERNAL_FIELDS.includes(n);
};

export const looksLikeInstruction = (s: string): boolean => {
  const n = normalize(s);
  if (!n) return false;
  // instrução = começa com verbo operacional ou é frase curta de comando
  const first = n.split(" ")[0] ?? "";
  if (INSTRUCTION_RE.test(first)) return true;
  return /^(quero|queria|preciso|desejo|gostaria|favor|por favor)\b/.test(n);
};

/** Objetivos de negócio: significado, não texto literal. */
export const BUSINESS_GOALS: Array<{ goal: string; re: RegExp }> = [
  { goal: "increase_morning_traffic", re: /\b(aumentar|elevar|crescer|ampliar)[^.!?\n]{0,40}\b(movimento|fluxo|clientes|p[úu]blico)[^.!?\n]{0,30}\b(manh[ãa]|caf[ée] da manh[ãa]|matinal)/i },
  { goal: "increase_traffic", re: /\b(aumentar|elevar|ampliar)[^.!?\n]{0,30}\b(movimento|fluxo|visitas?)\b/i },
  { goal: "increase_sales", re: /\b(vender mais|aumentar (?:as )?vendas|aumentar (?:o )?faturamento)\b/i },
  { goal: "generate_leads", re: /\b(gerar|captar|aumentar)\s+(?:mais\s+)?(?:leads|or[çc]amentos|contatos)\b/i },
  { goal: "increase_bookings", re: /\b(mais|aumentar)\s+(?:o\s+)?(?:n[úu]mero\s+de\s+)?(?:agendamentos|reservas|hor[áa]rios marcados)\b/i },
  { goal: "build_authority", re: /\b(autoridade|credibilidade|refer[êe]ncia no mercado)\b/i },
];

/** Termos de negócio específicos (preservam a palavra do usuário: "cafeteria" ≠ "restaurante"). */
export const SPECIFIC_BUSINESS_TERMS = [
  "cafeteria", "caf[ée]", "padaria", "confeitaria", "hamburgueria", "pizzaria",
  "restaurante", "lanchonete", "bistr[ôo]", "barbearia", "sal[ãa]o de beleza",
  "cl[íi]nica", "consult[óo]rio", "academia", "pet ?shop", "imobili[áa]ria",
  "escrit[óo]rio de advocacia", "loja", "ateli[êe]", "estúdio", "est[úu]dio",
  "hotel", "pousada", "oficina", "escola", "cursos?", "ag[êe]ncia", "construtora",
];

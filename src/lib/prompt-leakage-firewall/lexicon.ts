/**
 * Léxico multilíngue (pt-BR · en · es) do detector semântico.
 *
 * Regra central: verbo imperativo NÃO é vazamento por si só — "Agende seu
 * horário" é copy legítima. Vazamento é imperativo de GERAÇÃO aplicado a um
 * objeto de META (estrutura, estética, layout, seção, CTA, SEO…), referência
 * ao processo de criação, ao Builder, à IA ou ao prompt.
 */
import { normalize } from "../semantic-sanitizer/patterns";

export { normalize };

/** Verbos que só fazem sentido quando alguém MANDA o sistema produzir algo. */
export const GENERATION_VERBS = [
  // pt
  "crie", "criar", "cria", "gere", "gerar", "monte", "montar", "construa", "construir",
  "desenvolva", "desenvolver", "implemente", "implementar", "estruture", "estruturar",
  "utilize", "utilizar", "use", "usar", "evite", "evitar", "analise", "analisar",
  "defina", "definir", "priorize", "priorizar", "aplique", "aplicar", "considere",
  "considerar", "mantenha", "manter", "repita", "repetir", "escreva", "escrever",
  "adicione", "adicionar", "inclua", "incluir", "insira", "inserir", "refaca", "refaça",
  "elabore", "elaborar", "produza", "produzir", "otimize", "otimizar", "adapte", "adaptar",
  "certifique", "assegure", "garanta",
  // en
  "create", "build", "generate", "implement", "structure", "use", "avoid", "analyze",
  "analyse", "define", "prioritize", "apply", "consider", "keep", "repeat", "write",
  "add", "include", "insert", "optimize", "adapt", "ensure", "make",
  // es
  "cree", "crea", "crear", "genere", "generar", "construya", "desarrolle", "implemente",
  "estructure", "utilice", "evite", "analice", "defina", "priorice", "aplique", "escriba",
  "agregue", "incluya", "optimice", "asegure",
];

/** Objetos de meta: falam do artefato/da produção, não do negócio. */
export const META_TERMS = [
  // estrutura / UI
  "estrutura", "estruturas", "layout", "layouts", "template", "templates", "wireframe",
  "secao", "secoes", "sessao do site", "componente", "componentes", "card", "cards",
  "grid", "hero", "header", "footer", "rodape", "menu", "banner", "bloco", "blocos",
  "pagina generica", "hierarquia", "hierarquia visual", "espacamento", "tipografia",
  "paleta", "paleta de cores", "design", "design system", "estetica", "visual",
  "responsividade", "responsivo", "breakpoint", "mobile first", "acessibilidade",
  "animacao", "animacoes", "tokens", "front end", "frontend", "css", "html", "codigo",
  // marketing operacional
  "cta", "ctas", "call to action", "seo", "meta tags", "conversao", "funil",
  "copy", "copywriting", "headline", "microcopy", "jornada de conversao", "ux", "ui",
  // processo
  "prompt", "prompts", "briefing", "contexto", "instrucao", "instrucoes", "regra",
  "regras", "requisito", "requisitos", "diretriz", "diretrizes", "resultado esperado",
  "objetivo da pagina", "geracao", "gerado", "output", "input", "schema", "json",
  "experiencia premium", "experiencia do usuario",
  // en
  "structure", "layout", "template", "section", "component", "cards", "aesthetic",
  "responsive", "responsiveness", "accessibility", "typography", "palette", "copy",
  "headline", "conversion", "funnel", "prompt", "briefing", "context", "instruction",
  "instructions", "rule", "rules", "requirement", "requirements", "expected result",
  "generic", "user experience", "premium experience",
  // es
  "estructura", "plantilla", "seccion", "componente", "tarjetas", "estetica",
  "tipografia", "paleta", "conversion", "instruccion", "instrucciones", "reglas",
  "requisitos", "resultado esperado", "experiencia premium",
];

/** Referência explícita ao sistema / IA / builder. */
export const SELF_REFERENCE_TERMS = [
  "inteligencia artificial", "artificial intelligence", "ia builder", "ai builder",
  "builder", "nexora builder", "modelo de linguagem", "language model", "llm",
  "chatgpt", "gpt", "openai", "claude", "gemini", "assistente virtual de geracao",
  "este prompt", "no prompt", "do prompt", "the prompt", "el prompt", "system prompt",
  "como ia", "as an ai", "como modelo",
];

/** Referência ao processo de criação do site. */
export const PROCESS_PHRASES = [
  "ao gerar", "ao criar o site", "na geracao", "durante a geracao", "este site foi gerado",
  "conforme solicitado", "conforme o pedido", "de acordo com o prompt", "segundo o briefing",
  "resultado esperado", "expected result", "objetivo desta secao", "objetivo da secao",
  "nesta secao devemos", "aqui voce deve", "voce deve criar", "deve conter", "deve ter",
  "should contain", "should include", "must include", "must contain", "debe contener",
  "not use a generic", "nao utilize", "nao use", "nao crie", "nao repita", "evite templates",
  "no utilice", "do not use", "avoid generic",
];

/** Linguagem de requisito/checklist — típica de builder instruction. */
export const REQUIREMENT_PHRASES = [
  "obrigatorio", "obrigatoria", "obrigatorios", "e obrigatorio", "minimo de", "no minimo",
  "no maximo", "deve ser", "devem ser", "precisa ter", "precisam ter", "garanta que",
  "certifique se", "assegure que", "mandatory", "required", "at least", "make sure",
  "es obligatorio", "debe ser", "asegurese",
];

/** Imperativos dirigidos ao VISITANTE — copy legítima, nunca vazamento sozinha. */
export const VISITOR_IMPERATIVES = [
  "agende", "agendar", "reserve", "reservar", "marque", "marcar", "compre", "comprar",
  "peca", "peça", "pedir", "solicite", "solicitar", "venha", "visite", "conheca",
  "descubra", "experimente", "aproveite", "fale", "entre em contato", "assine",
  "cadastre", "inscreva", "baixe", "receba", "comece", "teste", "book", "buy", "order",
  "call", "contact", "discover", "try", "subscribe", "start", "shop", "reserva",
  "agenda", "descubre", "prueba", "contacta", "compra",
];

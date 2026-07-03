import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Paperclip, X } from "lucide-react";

// ────────────────────────────────────────────────────────────────────────────
// Tipos
// ────────────────────────────────────────────────────────────────────────────

type Option = { label: string; value: string };
type StepKind = "choice" | "multi" | "text" | "longtext" | "number" | "files";

type Step = {
  id: string;
  question: string;
  kind?: StepKind; // default "choice"
  options?: Option[];
  placeholder?: string;
  allowOtherColor?: boolean;
  /** Obrigatória: bloqueia "Pular" e "Pular tudo" enquanto não respondida. */
  required?: boolean;
  /** Pula se o prompt já contém qualquer um destes termos. */
  skipIf?: (prompt: string) => boolean;
  /** Pula se uma resposta anterior tornou esta pergunta irrelevante. */
  condition?: (answers: Record<string, string>) => boolean;
};


const has = (p: string, ...words: string[]) =>
  words.some((w) => p.toLowerCase().includes(w));

// ────────────────────────────────────────────────────────────────────────────
// Detecção de categoria
// ────────────────────────────────────────────────────────────────────────────

export type ProjectCategory =
  | "ecommerce"
  | "saas"
  | "webapp"
  | "institutional"
  | "landing"
  | "blog"
  | "marketplace"
  | "crm"
  | "erp"
  | "restaurant"
  | "barbershop"
  | "clinic"
  | "generic";

export function detectCategory(prompt: string): ProjectCategory {
  const p = prompt.toLowerCase();
  if (has(p, "loja", "ecommerce", "e-commerce", "e commerce", "catálogo de produto", "vender produto online", "carrinho de compra")) return "ecommerce";
  if (has(p, "marketplace", "multi-vendedor", "multi vendedor", "vários vendedores")) return "marketplace";
  if (has(p, "saas", "plataforma de", "software as a service", "assinatura mensal", "dashboard administrativo")) return "saas";
  if (has(p, "crm", "gestão de clientes", "pipeline de venda")) return "crm";
  if (has(p, "erp", "gestão empresarial", "gestão de estoque + financeiro")) return "erp";
  if (has(p, "aplicativo", "app web", "webapp", "pwa", "aplicação web")) return "webapp";
  if (has(p, "landing page", "página de venda", "pagina de venda", "página de captura", "vsl", "lançamento")) return "landing";
  if (has(p, "blog", "revista", "portal de notícia", "magazine")) return "blog";
  if (has(p, "restaurante", "lanchonete", "pizzaria", "hamburgueria", "cardápio", "delivery de comida")) return "restaurant";
  if (has(p, "barbearia", "barber", "barbeiro")) return "barbershop";
  if (has(p, "clínica", "clinica", "consultório", "consultorio", "médic", "dentista", "odonto")) return "clinic";
  if (has(p, "site institucional", "institucional", "empresa", "escritório", "escritorio")) return "institutional";
  return "generic";
}

const CATEGORY_LABEL: Record<ProjectCategory, string> = {
  ecommerce: "Loja Virtual",
  saas: "SaaS",
  webapp: "Aplicativo Web",
  institutional: "Site Institucional",
  landing: "Landing Page",
  blog: "Blog / Portal",
  marketplace: "Marketplace",
  crm: "CRM",
  erp: "ERP",
  restaurant: "Restaurante",
  barbershop: "Barbearia",
  clinic: "Clínica",
  generic: "Projeto Personalizado",
};

// ────────────────────────────────────────────────────────────────────────────
// Perguntas comuns (estilo visual, sempre úteis)
// ────────────────────────────────────────────────────────────────────────────

const VISUAL_STEPS: Step[] = [
  {
    id: "funcoes",
    question: "Quais funções/funcionalidades este projeto precisa ter? (uma por linha)",
    kind: "longtext",
    placeholder: "Ex.: cadastro de clientes, dashboard com métricas, agendamento, integração com WhatsApp",
  },
  {
    id: "areas",
    question: "Quais áreas/seções o projeto deve ter? (uma por linha)",
    kind: "longtext",
    placeholder: "Ex.: Home, Sobre, Serviços, Galeria, Contato, Área do cliente",
  },
  {
    id: "estilo",
    question: "Como você deseja o estilo visual?",
    options: ["Luxuoso", "Premium", "Moderno", "Minimalista", "Corporativo", "Criativo", "Elegante"].map((l) => ({ label: l, value: l })),
    skipIf: (p) => has(p, "luxuoso", "premium", "minimalista", "moderno", "corporativo", "criativo", "elegante"),
  },
  {
    id: "paleta",
    question: "Qual paleta de cores você deseja?",
    options: [
      "Preto e Dourado", "Preto e Vermelho", "Azul e Branco", "Azul Escuro Premium",
      "Verde e Branco", "Roxo Moderno", "Vermelho Premium", "Preto e Branco", "Branco", "Claro", "Outra Cor",
    ].map((l) => ({ label: l, value: l })),
    allowOtherColor: true,
    skipIf: (p) => has(p, "cor ", "cores ", "paleta", "#"),
  },
  {
    id: "logo",
    question: "Possui logotipo?",
    options: ["Sim, vou enviar", "Não", "Vou enviar depois"].map((l) => ({ label: l, value: l })),
  },
  {
    id: "logoFiles",
    question: "Envie seu logotipo",
    kind: "files",
    condition: (a) => a.logo === "Sim, vou enviar",
  },
];

// ────────────────────────────────────────────────────────────────────────────
// Steps por categoria
// ────────────────────────────────────────────────────────────────────────────

const choice = (id: string, question: string, opts: string[]): Step => ({
  id, question, options: opts.map((l) => ({ label: l, value: l })),
});
const text = (id: string, question: string, placeholder = ""): Step => ({
  id, question, kind: "text", placeholder,
});
const longtext = (id: string, question: string, placeholder = ""): Step => ({
  id, question, kind: "longtext", placeholder,
});
const num = (id: string, question: string, placeholder = ""): Step => ({
  id, question, kind: "number", placeholder,
});
const files = (id: string, question: string, condition?: Step["condition"]): Step => ({
  id, question, kind: "files", condition,
});

const CATEGORY_STEPS: Record<ProjectCategory, Step[]> = {
  ecommerce: [
    text("brandName", "Qual o nome da loja?", "Ex.: Atelier Aurora"),
    text("segment", "Qual o segmento da loja?", "Ex.: moda feminina, eletrônicos, joias"),
    { ...text("productLink", "Link principal do produto/checkout (será usado nos botões CTA da página)", "https://sua-loja.com/checkout"), required: true },
    num("productCount", "Quantos produtos quer cadastrar inicialmente?", "Ex.: 12"),
    choice("sendNow", "Deseja cadastrar os produtos agora?", ["Sim", "Não, depois"]),
    files("productImages", "Envie as imagens dos produtos (uma por produto, na mesma ordem da lista)", (a) => a.sendNow === "Sim"),
    longtext("productList", "Liste os produtos (nome | preço | link | imagem_url | descrição | categoria | estoque, um por linha)", "Camisa Linho | 189,90 | https://loja.com/camisa-linho | https://cdn.com/img1.jpg | 100% linho | Camisas | 20"),
    choice("promos", "Deseja oferecer promoções?", ["Sim", "Não"]),
    choice("payments", "Métodos de pagamento", ["Pix", "Cartão", "Boleto", "Pix + Cartão", "Todos"]),
    choice("shipping", "Métodos de entrega", ["Correios", "Transportadora", "Retirada", "Frete próprio", "Todos"]),
    text("whatsapp", "WhatsApp para contato", "Ex.: 11 99999-0000"),
    text("instagram", "Instagram da loja", "Ex.: @sualoja"),
    longtext("returnPolicy", "Política de troca/devolução", "Em até 7 dias..."),
    longtext("shippingPolicy", "Política de frete", "Frete grátis acima de R$..."),
  ],
  saas: [
    text("brandName", "Qual o nome do SaaS?", "Ex.: FluxoPro"),
    {
      id: "purpose",
      question: "Para que serve este SaaS e quais são as principais funcionalidades? (obrigatório)",
      kind: "longtext",
      required: true,
      placeholder: "Descreva o objetivo do SaaS e liste as funcionalidades principais (uma por linha).",
    },
    // As perguntas abaixo são moldadas pela resposta acima: só aparecem
    // quando o usuário ainda não cobriu o tópico no campo "purpose".
    {
      ...longtext("problem", "Qual problema específico ele resolve para o usuário?"),
      condition: (a) => !!a.purpose && !/problema|resolve|dor\b/i.test(a.purpose),
    },
    {
      ...text("audience", "Público-alvo", "Ex.: agências de marketing"),
      condition: (a) => !!a.purpose && !/p[úu]blico|cliente|usu[áa]rio|para (?:agências|empresas|pessoas|times|profissionais)/i.test(a.purpose),
    },
    {
      ...longtext("plans", "Planos (nome | preço | benefícios principais)", "Starter | R$ 49 | 3 usuários, 1 projeto"),
      condition: (a) => !!a.purpose && !/plano|assinatura|mensalidade|r\$\s?\d/i.test(a.purpose),
    },
    {
      ...choice("trial", "Existe teste gratuito?", ["Sim, 7 dias", "Sim, 14 dias", "Sim, 30 dias", "Não"]),
      condition: (a) => !!a.purpose && !/trial|teste gratuito|free\b/i.test(a.purpose),
    },
    {
      ...choice("auth", "Precisa de login?", ["Sim", "Não"]),
      condition: (a) => !!a.purpose && !/login|autentica|cadastro de usu/i.test(a.purpose),
    },
    {
      ...choice("dashboard", "Tipo de dashboard desejado", ["Métricas/KPIs", "Tabelas + filtros", "Kanban", "Analytics avançado", "Não precisa"]),
      condition: (a) => !!a.purpose && !/dashboard|painel|kpi|m[ée]tricas|kanban|analytics/i.test(a.purpose),
    },
    {
      ...text("integrations", "Integrações desejadas", "Ex.: Stripe, Slack, Google"),
      condition: (a) => !!a.purpose && !/integra|stripe|slack|whats|google|api\b/i.test(a.purpose),
    },
    files("screenshots", "Envie capturas de tela do produto (opcional)"),
  ],

  webapp: [
    text("brandName", "Nome do aplicativo"),
    longtext("goal", "Objetivo do aplicativo"),
    text("users", "Quem são os usuários finais?"),
    longtext("screens", "Quais telas deseja? (uma por linha)"),
    choice("auth", "Precisa de login/cadastro?", ["Sim", "Não"]),
    choice("dashboard", "Precisa de dashboard?", ["Sim", "Não"]),
    choice("notifications", "Precisa de notificações?", ["Sim", "Não"]),
    text("integrations", "Integrações desejadas", "Opcional"),
  ],
  institutional: [
    text("brandName", "Nome da empresa"),
    text("segment", "Segmento de atuação"),
    longtext("history", "Conte um pouco da história da empresa"),
    longtext("services", "Quais serviços oferece? (um por linha)"),
    text("hours", "Horário de funcionamento", "Ex.: Seg-Sex 9h-18h"),
    text("address", "Endereço"),
    text("phone", "Telefone"),
    text("whatsapp", "WhatsApp"),
    text("social", "Redes sociais", "Instagram, LinkedIn..."),
    files("companyPhotos", "Envie fotos da empresa (opcional)"),
  ],
  landing: [
    text("brandName", "Qual o nome da marca/oferta?"),
    text("product", "Qual produto ou serviço será divulgado?"),
    { ...text("productLink", "Link do produto/checkout (será usado em todos os botões CTA da página)", "https://checkout.exemplo.com/oferta"), required: true },
    text("audience", "Público-alvo"),
    longtext("benefit", "Principal benefício / promessa"),
    longtext("offer", "Detalhes da oferta (preço, bônus, parcelamento)"),
    text("cta", "Texto do botão principal (CTA)", "Ex.: Quero começar agora"),
    longtext("testimonials", "Depoimentos (nome | resultado)"),
    text("guarantee", "Garantia oferecida", "Ex.: 7 dias incondicional"),
    files("media", "Envie imagens/vídeo da oferta (opcional)"),
    text("whatsapp", "WhatsApp de contato"),
  ],
  blog: [
    text("brandName", "Nome do blog/portal"),
    text("niche", "Nicho/temática principal"),
    longtext("categories", "Categorias do blog (uma por linha)"),
    choice("frequency", "Frequência de publicação", ["Diária", "Semanal", "Quinzenal", "Mensal"]),
    choice("newsletter", "Deseja newsletter?", ["Sim", "Não"]),
  ],
  marketplace: [
    text("brandName", "Nome do marketplace"),
    text("type", "Tipo de marketplace", "Produtos, serviços, B2B, B2C..."),
    longtext("categories", "Categorias principais"),
    choice("sellerSignup", "Cadastro de vendedores?", ["Sim, aberto", "Sim, sob aprovação", "Não"]),
    text("commission", "Taxa por venda", "Ex.: 10%"),
    choice("payments", "Métodos de pagamento", ["Pix", "Cartão", "Boleto", "Todos"]),
  ],
  crm: [
    text("brandName", "Nome do CRM"),
    text("audience", "Para qual time/segmento?"),
    longtext("modules", "Módulos desejados (clientes, pipeline, tarefas, e-mails...)"),
    choice("auth", "Precisa de login?", ["Sim", "Não"]),
    text("integrations", "Integrações", "WhatsApp, e-mail, Stripe..."),
  ],
  erp: [
    text("brandName", "Nome do ERP"),
    longtext("modules", "Módulos desejados (estoque, financeiro, vendas, RH...)"),
    text("users", "Quantos usuários simultâneos?"),
    text("integrations", "Integrações", "NFe, bancos, marketplaces..."),
  ],
  restaurant: [
    text("brandName", "Nome do restaurante"),
    longtext("menu", "Cardápio (categoria | prato | preço, um por linha)"),
    files("dishPhotos", "Envie fotos dos pratos (opcional)"),
    text("hours", "Horário de funcionamento"),
    choice("delivery", "Faz delivery?", ["Sim", "Não"]),
    choice("reservations", "Aceita reservas?", ["Sim", "Não"]),
    text("address", "Endereço"),
    text("social", "Redes sociais"),
  ],
  barbershop: [
    text("brandName", "Nome da barbearia"),
    longtext("services", "Serviços e valores (serviço | preço)", "Corte | 50\nBarba | 35"),
    longtext("barbers", "Barbeiros (nome | especialidade)"),
    files("photos", "Envie fotos da barbearia"),
    choice("booking", "Quer sistema de agendamento online?", ["Sim", "Não, só WhatsApp"]),
    text("hours", "Horário de funcionamento"),
    text("address", "Endereço"),
    text("whatsapp", "WhatsApp"),
  ],
  clinic: [
    text("brandName", "Nome da clínica"),
    longtext("specialties", "Especialidades oferecidas"),
    longtext("doctors", "Médicos / profissionais (nome | especialidade | CRM)"),
    text("insurance", "Convênios aceitos"),
    text("hours", "Horário de atendimento"),
    choice("booking", "Quer agendamento online?", ["Sim", "Não, só WhatsApp"]),
    files("photos", "Fotos da clínica (opcional)"),
    text("address", "Endereço"),
  ],
  generic: [
    text("brandName", "Qual o nome do projeto/marca?"),
    longtext("goal", "Qual o objetivo principal do projeto?"),
    text("audience", "Quem é o público-alvo?"),
    longtext("features", "Principais funcionalidades ou seções desejadas"),
  ],
};

// Hack: `.condition =` em literal não funciona, redefino aqui o que precisa de condition encadeada.
CATEGORY_STEPS.ecommerce = CATEGORY_STEPS.ecommerce.map((s) =>
  s.id === "productList" ? { ...s, condition: (a) => a.sendNow === "Sim" } : s,
);

// ────────────────────────────────────────────────────────────────────────────
// Briefing builder
// ────────────────────────────────────────────────────────────────────────────

const PRETTY_LABELS: Record<string, string> = {
  estilo: "Estilo visual",
  funcoes: "Funções desejadas",
  areas: "Áreas/Seções",
  paleta: "Paleta de cores",
  logo: "Logotipo",
  brandName: "Nome",
  segment: "Segmento",
  productCount: "Qtd. de produtos",
  sendNow: "Envio agora",
  productList: "Produtos",
  productLink: "Link do produto (CTA)",
  promos: "Promoções",
  payments: "Pagamentos",
  shipping: "Entrega",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  returnPolicy: "Política de troca",
  shippingPolicy: "Política de frete",
  problem: "Problema resolvido",
  audience: "Público-alvo",
  features: "Funcionalidades",
  purpose: "Para que serve e funcionalidades",

  plans: "Planos",
  trial: "Teste gratuito",
  auth: "Login",
  dashboard: "Dashboard",
  integrations: "Integrações",
  goal: "Objetivo",
  users: "Usuários",
  screens: "Telas",
  notifications: "Notificações",
  history: "História",
  services: "Serviços",
  hours: "Horário",
  address: "Endereço",
  phone: "Telefone",
  social: "Redes sociais",
  product: "Produto/Serviço",
  benefit: "Benefício principal",
  offer: "Oferta",
  cta: "CTA",
  testimonials: "Depoimentos",
  guarantee: "Garantia",
  niche: "Nicho",
  categories: "Categorias",
  frequency: "Frequência",
  newsletter: "Newsletter",
  type: "Tipo",
  sellerSignup: "Cadastro de vendedores",
  commission: "Comissão",
  modules: "Módulos",
  menu: "Cardápio",
  delivery: "Delivery",
  reservations: "Reservas",
  barbers: "Barbeiros",
  booking: "Agendamento",
  specialties: "Especialidades",
  doctors: "Profissionais",
  insurance: "Convênios",
};

// Mapa de paletas escolhidas pelo usuário → tokens hex (orienta o gerador de design).
const PALETTE_TOKENS: Record<string, { mood: string; primary: string; accent: string; surface: string; surfaceMuted: string; text: string; textMuted: string }> = {
  "preto e dourado":     { mood: "luxury",   primary: "#D4AF37", accent: "#F2D27A", surface: "#0B0B0B", surfaceMuted: "#1A1A1A", text: "#F5F5F5", textMuted: "#A3A3A3" },
  "preto e vermelho":    { mood: "bold",     primary: "#E11D48", accent: "#FB7185", surface: "#0B0B0B", surfaceMuted: "#171717", text: "#F5F5F5", textMuted: "#A3A3A3" },
  "azul e branco":       { mood: "clean",    primary: "#2563EB", accent: "#60A5FA", surface: "#FFFFFF", surfaceMuted: "#F1F5F9", text: "#0F172A", textMuted: "#475569" },
  "azul escuro premium": { mood: "midnight", primary: "#3B82F6", accent: "#60A5FA", surface: "#0B1220", surfaceMuted: "#111827", text: "#F8FAFC", textMuted: "#94A3B8" },
  "verde e branco":      { mood: "fresh",    primary: "#16A34A", accent: "#4ADE80", surface: "#FFFFFF", surfaceMuted: "#F0FDF4", text: "#0F172A", textMuted: "#475569" },
  "roxo moderno":        { mood: "neon",     primary: "#7C3AED", accent: "#A78BFA", surface: "#0B0B12", surfaceMuted: "#15131F", text: "#F5F3FF", textMuted: "#A1A1AA" },
  "vermelho premium":    { mood: "luxury",   primary: "#DC2626", accent: "#F87171", surface: "#0B0B0B", surfaceMuted: "#171717", text: "#FAFAFA", textMuted: "#A3A3A3" },
  "preto e branco":      { mood: "mono",     primary: "#0F172A", accent: "#475569", surface: "#FFFFFF", surfaceMuted: "#F5F5F5", text: "#0F172A", textMuted: "#525252" },
  "branco":              { mood: "ivory",    primary: "#0F172A", accent: "#2563EB", surface: "#FFFFFF", surfaceMuted: "#F8FAFC", text: "#0F172A", textMuted: "#475569" },
  "claro":               { mood: "ivory",    primary: "#0F172A", accent: "#2563EB", surface: "#FFFFFF", surfaceMuted: "#F8FAFC", text: "#0F172A", textMuted: "#475569" },
};

function resolvePaletteTokens(answer: string) {
  if (!answer) return null;
  const norm = answer.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  if (PALETTE_TOKENS[norm]) return PALETTE_TOKENS[norm];
  for (const key of Object.keys(PALETTE_TOKENS)) if (norm.includes(key)) return PALETTE_TOKENS[key];
  return null;
}

function inferPaletteFromPrompt(prompt = "") {
  const p = prompt.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/\b(branco|branca|claro|clara|clean|light)\b/.test(p)) return "Branco";
  for (const key of Object.keys(PALETTE_TOKENS)) if (p.includes(key)) return key;
  return "";
}

function extractNameFromPrompt(prompt = "") {
  const m = prompt.match(/Nome(?:\s+(?:do\s+neg[óo]cio|da\s+loja|da\s+plataforma|do\s+projeto|do\s+aplicativo|da\s+empresa|da\s+barbearia|da\s+cl[íi]nica|do\s+restaurante|do\s+blog|do\s+marketplace|do\s+crm|do\s+erp|do\s+produto|da\s+oferta))?\s*(?:[:\-]|é)\s*"?([A-Za-zÀ-ÿ0-9][^\n"|]{1,60}?)"?\s*(?:\n|$|—|\.|,)/i);
  return m?.[1]?.trim().replace(/\s+/g, " ") ?? "";
}

function fmtAnswer(v: string): string {
  if (!v) return "";
  if (v.includes("\n")) return "\n  " + v.split("\n").map((l) => l.trim()).filter(Boolean).join("\n  ");
  return v;
}

export function buildBriefing(
  answers: Record<string, string>,
  category?: ProjectCategory,
  fileCounts?: Record<string, number>,
  sourcePrompt = "",
) {
  const lines = Object.entries(answers)
    .filter(([, v]) => v && v.trim())
    .map(([k, v]) => `- ${PRETTY_LABELS[k] ?? k}: ${fmtAnswer(v)}`);
  const fileLines = fileCounts
    ? Object.entries(fileCounts)
        .filter(([, n]) => n > 0)
        .map(([k, n]) => `- ${PRETTY_LABELS[k] ?? k}: ${n} arquivo(s) enviado(s) pelo cliente`)
    : [];
  if (lines.length === 0 && fileLines.length === 0) return "";

  // RESTRIÇÕES OBRIGATÓRIAS — respeitadas por LLM, blueprint planner e fallback local.
  const brand = (answers.brandName || answers.product || extractNameFromPrompt(sourcePrompt)).trim();
  const paletteAnswer = (answers.paleta || inferPaletteFromPrompt(sourcePrompt)).trim();
  const tokens = resolvePaletteTokens(paletteAnswer);
  const locks: string[] = [];
  if (brand) locks.push(`- Nome do negócio: "${brand}" — use EXATAMENTE este nome. PROIBIDO inventar outro (ex.: PrimeLoja, ClientFlow, Cartiva, VitrineX).`);
  if (paletteAnswer) {
    locks.push(`- Paleta escolhida: "${paletteAnswer}". USE como identidade final. PROIBIDO trocar por tema escuro/indigo padrão.`);
    if (tokens) {
      locks.push(`- Tokens obrigatórios: mood=${tokens.mood} surface=${tokens.surface} surfaceMuted=${tokens.surfaceMuted} text=${tokens.text} textMuted=${tokens.textMuted} primary=${tokens.primary} accent=${tokens.accent}.`);
      locks.push(`- design.userLocked = true (não aplicar auto-revalidação de design).`);
    }
  }
  if (answers.logo === "Não") {
    locks.push(`- Sem logotipo: NÃO inferir nicho/nome a partir disso. Gerar wordmark usando exatamente o "Nome do negócio" acima.`);
  }
  const productLink = (answers.productLink || "").trim();
  if (productLink && /^https?:\/\//i.test(productLink)) {
    locks.push(`- Link do produto: ${productLink} — TODOS os botões CTA da página (Comprar, Comprar agora, Quero garantir, Assinar, Adicionar ao carrinho, Fazer pedido, Finalizar compra, botões principais do hero, da seção de oferta e do CTA final) DEVEM usar href="${productLink}" com target="_blank" rel="noopener". PROIBIDO href="#", "#contato", "mailto:" ou href vazio nesses botões.`);
  }

  return [
    "",
    "",
    "═══ BRIEFING DO CLIENTE ═══",
    category ? `Categoria identificada: ${CATEGORY_LABEL[category]}` : "",
    ...(locks.length ? ["", "▶ RESTRIÇÕES OBRIGATÓRIAS (prioridade máxima — não podem ser sobrescritas):", ...locks, ""] : []),
    "▶ RESPOSTAS DO CLIENTE (fonte canônica do projeto — cada resposta deve virar estrutura, funcionalidade, conteúdo ou design real):",
    ...lines,
    ...fileLines,
    "Use estas respostas como requisitos finais e obrigatórios: design, layout, copy, imagens, CTAs, entidades, abas, telas e estrutura de seções devem refletir essas escolhas.",
  ].filter(Boolean).join("\n");
}

// ────────────────────────────────────────────────────────────────────────────
// Componente
// ────────────────────────────────────────────────────────────────────────────

interface Props {
  open: boolean;
  prompt: string;
  loading?: boolean;
  onClose: () => void;
  onFinish: (briefing: string) => void;
}

export function BriefingWizard({ open, prompt, loading, onClose, onFinish }: Props) {
  const category = useMemo(() => detectCategory(prompt), [prompt]);
  const allSteps = useMemo(
    () => [...CATEGORY_STEPS[category], ...VISUAL_STEPS],
    [category],
  );

  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [fileCounts, setFileCounts] = useState<Record<string, number>>({});
  const [otherColor, setOtherColor] = useState("");
  const [freeValue, setFreeValue] = useState("");

  // Steps visíveis em tempo real (condition pode depender de respostas).
  const visibleSteps = useMemo(() => {
    return allSteps.filter((s) => {
      if (s.skipIf && s.skipIf(prompt)) return false;
      if (s.condition && !s.condition(answers)) return false;
      return true;
    });
  }, [allSteps, answers, prompt]);

  const safeIdx = Math.min(idx, Math.max(0, visibleSteps.length - 1));
  const step = visibleSteps[safeIdx];
  const isLast = safeIdx >= visibleSteps.length - 1;

  const finish = (next: Record<string, string>) => onFinish(buildBriefing(next, category, fileCounts, prompt));

  const advance = (value?: string) => {
    const next = value !== undefined && step ? { ...answers, [step.id]: value } : answers;
    if (value !== undefined) setAnswers(next);
    setFreeValue("");
    setOtherColor("");
    if (isLast) finish(next);
    else setIdx((i) => i + 1);
  };

  const skipAll = () => finish(answers);

  const onFilesPicked = (list: FileList | null) => {
    if (!step || !list || list.length === 0) return;
    setFileCounts((m) => ({ ...m, [step.id]: (m[step.id] ?? 0) + list.length }));
    advance(`${list.length} arquivo(s) enviado(s)`);
  };

  if (!step) return null;
  const kind: StepKind = step.kind ?? "choice";

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !loading) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Vamos personalizar seu {CATEGORY_LABEL[category]}</DialogTitle>
          <DialogDescription>
            Pergunta {safeIdx + 1} de {visibleSteps.length} — pule à vontade.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-base font-medium">{step.question}</p>

          {kind === "choice" && step.options && (
            <div className="flex flex-wrap gap-2">
              {step.options.map((opt) => (
                <Button
                  key={opt.value}
                  variant="outline"
                  size="sm"
                  disabled={loading}
                  onClick={() => {
                    if (step.allowOtherColor && opt.value === "Outra Cor") return;
                    advance(opt.value);
                  }}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          )}

          {step.allowOtherColor && (
            <div className="flex gap-2">
              <Input placeholder="Digite as cores desejadas" value={otherColor} onChange={(e) => setOtherColor(e.target.value)} />
              <Button size="sm" disabled={!otherColor.trim() || loading} onClick={() => advance(`Outra cor: ${otherColor.trim()}`)}>Usar</Button>
            </div>
          )}

          {(kind === "text" || kind === "number") && (
            <div className="flex gap-2">
              <Input
                type={kind === "number" ? "number" : "text"}
                placeholder={step.placeholder ?? ""}
                value={freeValue}
                onChange={(e) => setFreeValue(e.target.value)}
              />
              <Button
                size="sm"
                disabled={loading || (!!step.required && !freeValue.trim())}
                onClick={() => advance(freeValue.trim() || undefined)}
              >
                {freeValue.trim() || !step.required ? (freeValue.trim() ? "Usar" : "Pular") : "Responder"}
              </Button>
            </div>
          )}

          {kind === "longtext" && (
            <div className="space-y-2">
              <Textarea
                rows={5}
                placeholder={step.placeholder ?? ""}
                value={freeValue}
                onChange={(e) => setFreeValue(e.target.value)}
              />
              <div className="flex justify-end">
                <Button
                  size="sm"
                  disabled={loading || (!!step.required && !freeValue.trim())}
                  onClick={() => advance(freeValue.trim() || undefined)}
                >
                  {freeValue.trim() || !step.required ? (freeValue.trim() ? "Usar" : "Pular") : "Responder"}
                </Button>
              </div>
            </div>
          )}


          {kind === "files" && (
            <div className="space-y-2">
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-muted-foreground/40 px-4 py-6 text-sm text-muted-foreground hover:bg-muted/40">
                <Paperclip className="h-4 w-4" />
                Selecionar arquivos
                <input
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => onFilesPicked(e.target.files)}
                  accept="image/*,video/*,application/pdf"
                />
              </label>
              {(fileCounts[step.id] ?? 0) > 0 && (
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{fileCounts[step.id]} arquivo(s) prontos para anexar ao projeto</span>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 hover:text-foreground"
                    onClick={() => setFileCounts((m) => ({ ...m, [step.id]: 0 }))}
                  >
                    <X className="h-3 w-3" /> limpar
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={loading || !!step.required}
            title={step.required ? "Esta pergunta é obrigatória" : undefined}
            onClick={() => advance(undefined)}
          >
            Pular
          </Button>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={loading || !!step.required}
              title={step.required ? "Responda esta pergunta obrigatória para continuar" : undefined}
              onClick={skipAll}
            >
              Pular tudo e gerar
            </Button>
            {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          </div>
        </div>

      </DialogContent>
    </Dialog>
  );
}

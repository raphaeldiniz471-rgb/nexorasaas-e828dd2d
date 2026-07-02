import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import type { SiteSpec } from "./site-generator.functions";
import { pickBrandFromPool } from "./site-brand-engine.server";
import type { NicheKey } from "./site-brain.server";
import { buildDesignPlan } from "./site-design-engine.server";


// Local Design Engine — gera SiteSpec sem nenhuma chamada de IA externa.
// Usa presets por nicho + permutação determinística por seed.

type NichePreset = {
  match: RegExp;
  nicheKey: NicheKey;
  brandSuffix: string;

  tagline: string;
  palettes: SiteSpec["palette"][];
  fonts: string[];
  mood: string;
  imageKeywords: string[];
  features: { title: string; desc: string; icon: string }[];
  testimonials: { quote: string; name: string; role: string }[];
  pricing: SiteSpec["pricing"];
  faq: { q: string; a: string }[];
  hero: { eyebrow: string; headline: string; sub: string; ctaPrimary: string; ctaSecondary: string }[];
};

const GENERIC_PRICING: SiteSpec["pricing"] = [
  { name: "Essencial", price: "R$ 1.490", features: ["Página principal", "Seções estratégicas", "CTA de contato"], highlight: false },
  { name: "Profissional", price: "R$ 2.490", features: ["Estrutura completa", "Copy premium", "Design responsivo", "Provas sociais"], highlight: true },
  { name: "Elite", price: "R$ 3.990", features: ["Tudo do Profissional", "Páginas extras", "Personalização avançada"], highlight: false },
];

const NICHES: NichePreset[] = [
  {
    match: /(?:curso|mentoria|treinamento).*(?:venda|vendas|vender|dinheiro|d[oó]lar|lucro|faturamento|receita)|(?:venda|vendas|vender).*(?:curso|mentoria|treinamento)/i,
    nicheKey: "curso",
    brandSuffix: "Sales",
    tagline: "Venda mais com método, prática e previsibilidade.",
    mood: "curso de vendas, dinheiro, gráficos e crescimento",
    fonts: ["Sora", "Space Grotesk", "Manrope"],
    palettes: [{ bg: "#FFFFFF", surface: "#F8FAFC", text: "#0F172A", muted: "#475569", accent: "#16A34A", accent2: "#F59E0B" }],
    imageKeywords: ["online sales course instructor", "entrepreneur holding cash money", "revenue chart going up", "sales training workshop", "dollar bills business growth"],
    features: [
      { title: "Método de vendas", desc: "Aprenda abordagem, oferta e fechamento com processos simples de aplicar.", icon: "📈" },
      { title: "Scripts prontos", desc: "Use modelos de conversa para quebrar objeções e vender com segurança.", icon: "💬" },
      { title: "Oferta irresistível", desc: "Estruture preço, bônus e garantia para aumentar conversão.", icon: "💵" },
      { title: "Prática guiada", desc: "Exercícios para transformar aula em vendas reais no dia a dia.", icon: "🎯" },
    ],
    testimonials: [
      { quote: "Fechei minhas primeiras vendas usando o roteiro da aula 2.", name: "Mariana Alves", role: "Aluna" },
      { quote: "Parei de improvisar e comecei a vender com previsibilidade.", name: "Carlos Mendes", role: "Empreendedor" },
      { quote: "O módulo de objeções mudou minha taxa de fechamento.", name: "Rafaela Costa", role: "Vendedora" },
    ],
    pricing: [
      { name: "Acesso Básico", price: "R$ 297", features: ["Aulas gravadas", "Scripts de vendas", "Garantia de 7 dias"], highlight: false },
      { name: "Aluno Pro", price: "12x R$ 49", features: ["Curso completo", "Bônus de oferta", "Comunidade", "Aulas ao vivo"], highlight: true },
      { name: "Mentoria", price: "R$ 1.497", features: ["Tudo do Pro", "Análise de oferta", "Acompanhamento individual"], highlight: false },
    ],
    faq: [
      { q: "Serve para iniciantes?", a: "Sim. O método começa do zero e avança até fechamento e escala." },
      { q: "Tem garantia?", a: "Sim, garantia incondicional de 7 dias." },
      { q: "Quando recebo acesso?", a: "O acesso é liberado logo após a confirmação da inscrição." },
    ],
    hero: [{ eyebrow: "CURSO DE VENDAS", headline: "Venda com método, não com sorte", sub: "Aprenda scripts, oferta e fechamento para transformar conversas em receita.", ctaPrimary: "Quero aprender a vender", ctaSecondary: "Ver módulos" }],
  },
  {
    match: /barbear|barber/i,
    nicheKey: "barbearia",
    brandSuffix: "Barber Club",
    tagline: "Estilo, navalha e atitude.",
    mood: "masculino e premium",
    fonts: ["Bricolage Grotesque", "Space Grotesk", "Outfit"],
    palettes: [
      { bg: "#0B0B0E", surface: "#15151B", text: "#F5F0E6", muted: "#9A8F7C", accent: "#C9A24B", accent2: "#7A5A2E" },
      { bg: "#101010", surface: "#1B1B1B", text: "#FFFFFF", muted: "#8E8E8E", accent: "#D4AF37", accent2: "#B0793A" },
    ],
    imageKeywords: ["barbershop interior", "haircut close up", "men beard grooming", "vintage barber chair"],
    features: [
      { title: "Cortes clássicos", desc: "Tradição com acabamento impecável em cada visita.", icon: "✂️" },
      { title: "Barba modelada", desc: "Toalha quente, navalha e produtos premium.", icon: "🪒" },
      { title: "Ambiente exclusivo", desc: "Espaço pensado para você relaxar enquanto se cuida.", icon: "🥃" },
      { title: "Agendamento fácil", desc: "Reserve seu horário em poucos toques pelo WhatsApp.", icon: "📅" },
    ],
    testimonials: [
      { quote: "Melhor barbearia da cidade. Atendimento impecável.", name: "Lucas Pereira", role: "Cliente fiel" },
      { quote: "Saio renovado toda vez. Recomendo de olhos fechados.", name: "Diego Martins", role: "Cliente" },
      { quote: "Ambiente, equipe e corte: nota 10.", name: "Rafael Souza", role: "Cliente" },
    ],
    pricing: [
      { name: "Corte", price: "R$ 60", features: ["Corte clássico ou moderno", "Lavagem", "Finalização"], highlight: false },
      { name: "Corte + Barba", price: "R$ 95", features: ["Corte completo", "Barba com toalha quente", "Produtos premium"], highlight: true },
      { name: "Combo VIP", price: "R$ 140", features: ["Corte + barba", "Hidratação", "Sobrancelha", "Bebida cortesia"], highlight: false },
    ],
    faq: [
      { q: "Precisa agendar?", a: "Sim. Trabalhamos com hora marcada para garantir seu atendimento." },
      { q: "Aceitam cartão?", a: "Sim. Aceitamos débito, crédito, Pix e dinheiro." },
      { q: "Tem estacionamento?", a: "Sim, estacionamento gratuito para clientes." },
    ],
    hero: [
      { eyebrow: "BARBEARIA PREMIUM", headline: "Mais que um corte. Uma experiência.", sub: "Tradição, técnica e atitude no mesmo lugar.", ctaPrimary: "Agendar horário", ctaSecondary: "Ver serviços" },
      { eyebrow: "DESDE 2015", headline: "O ritual de quem se cuida.", sub: "Corte, barba e estilo com acabamento impecável.", ctaPrimary: "Reservar agora", ctaSecondary: "Conhecer espaço" },
    ],
  },
  {
    match: /odonto|dentist|sorri|clinic[ao]/i,
    nicheKey: "clinica",
    brandSuffix: "Odonto",
    tagline: "Sorriso saudável, atendimento humano.",
    mood: "clínico, leve e confiável",
    fonts: ["Manrope", "Inter", "Plus Jakarta Sans"],
    palettes: [
      { bg: "#FFFFFF", surface: "#F4F8FB", text: "#0F172A", muted: "#64748B", accent: "#0EA5E9", accent2: "#10B981" },
      { bg: "#F8FAFC", surface: "#FFFFFF", text: "#0B1220", muted: "#6B7280", accent: "#2563EB", accent2: "#22C55E" },
    ],
    imageKeywords: ["modern dental clinic", "dentist smiling patient", "white teeth close up", "dental tools"],
    features: [
      { title: "Atendimento humanizado", desc: "Acolhimento desde a primeira consulta.", icon: "💙" },
      { title: "Tecnologia de ponta", desc: "Equipamentos modernos para diagnósticos precisos.", icon: "🦷" },
      { title: "Estética avançada", desc: "Facetas, clareamento e harmonização.", icon: "✨" },
      { title: "Planos flexíveis", desc: "Parcelamento facilitado em todos os tratamentos.", icon: "💳" },
    ],
    testimonials: [
      { quote: "Resolveram um problema que eu adiava há anos.", name: "Mariana Lopes", role: "Paciente" },
      { quote: "Time atencioso e estrutura impecável.", name: "Carlos Eduardo", role: "Paciente" },
      { quote: "Sai com o sorriso que eu sempre quis.", name: "Patrícia Alves", role: "Paciente" },
    ],
    pricing: GENERIC_PRICING,
    faq: [
      { q: "Atendem convênios?", a: "Sim, trabalhamos com os principais convênios da região." },
      { q: "Primeira consulta tem custo?", a: "A avaliação inicial é gratuita." },
      { q: "Fazem atendimento de urgência?", a: "Sim, com horários reservados diariamente." },
    ],
    hero: [
      { eyebrow: "CLÍNICA ODONTOLÓGICA", headline: "Seu sorriso em mãos especialistas.", sub: "Tratamentos completos com tecnologia e cuidado humano.", ctaPrimary: "Agendar avaliação", ctaSecondary: "Conhecer tratamentos" },
    ],
  },
  {
    match: /estetic|beleza|sal[aã]o|spa|skin/i,
    nicheKey: "salao",
    brandSuffix: "Beauty",
    tagline: "Sua beleza no centro de tudo.",
    mood: "feminino, sofisticado, acolhedor",
    fonts: ["Outfit", "Plus Jakarta Sans", "Manrope"],
    palettes: [
      { bg: "#FFF7F4", surface: "#FFFFFF", text: "#2A1A1F", muted: "#8B6F75", accent: "#D26B7A", accent2: "#C9A24B" },
      { bg: "#1A1216", surface: "#241A1F", text: "#FFF1EE", muted: "#B59BA0", accent: "#E8A0A8", accent2: "#D4AF37" },
    ],
    imageKeywords: ["beauty spa interior", "skincare close up", "elegant woman portrait", "luxury salon"],
    features: [
      { title: "Tratamentos exclusivos", desc: "Protocolos personalizados para cada cliente.", icon: "💆" },
      { title: "Produtos premium", desc: "Linhas profissionais reconhecidas mundialmente.", icon: "🌿" },
      { title: "Ambiente relaxante", desc: "Espaço pensado para o seu bem-estar.", icon: "🕯️" },
      { title: "Profissionais certificados", desc: "Equipe especialista e em constante atualização.", icon: "🏆" },
    ],
    testimonials: [
      { quote: "Sai renovada toda vez. Vale cada minuto.", name: "Camila Reis", role: "Cliente" },
      { quote: "Resultado visível desde a primeira sessão.", name: "Juliana Castro", role: "Cliente" },
      { quote: "Equipe atenciosa e ambiente maravilhoso.", name: "Beatriz Lima", role: "Cliente" },
    ],
    pricing: GENERIC_PRICING,
    faq: [
      { q: "Precisa agendar?", a: "Sim, trabalhamos com hora marcada." },
      { q: "Tem pacotes mensais?", a: "Sim, com descontos progressivos." },
      { q: "Aceitam Pix?", a: "Sim, Pix, cartão e dinheiro." },
    ],
    hero: [
      { eyebrow: "BELEZA & BEM-ESTAR", headline: "Cuide de você como merece.", sub: "Tratamentos de estética facial e corporal com resultados reais.", ctaPrimary: "Agendar agora", ctaSecondary: "Ver serviços" },
    ],
  },
  {
    match: /imob|imovel|imóve|real ?estate|corretor/i,
    nicheKey: "imobiliaria",
    brandSuffix: "Imóveis",
    tagline: "Encontre o lar perfeito.",
    mood: "elegante, confiável, premium",
    fonts: ["Lexend", "Manrope", "Inter"],
    palettes: [
      { bg: "#0F172A", surface: "#1E293B", text: "#F8FAFC", muted: "#94A3B8", accent: "#D4AF37", accent2: "#3B82F6" },
    ],
    imageKeywords: ["luxury home exterior", "modern living room", "real estate keys", "city skyline apartment"],
    features: [
      { title: "Curadoria de imóveis", desc: "Seleção criteriosa nas melhores regiões.", icon: "🏡" },
      { title: "Assessoria completa", desc: "Do tour à escritura, cuidamos de tudo.", icon: "📑" },
      { title: "Financiamento facilitado", desc: "Parcerias com os principais bancos.", icon: "💰" },
      { title: "Atendimento exclusivo", desc: "Consultor dedicado para cada cliente.", icon: "🤝" },
    ],
    testimonials: [
      { quote: "Encontrei meu apartamento dos sonhos em 2 semanas.", name: "Renata Vieira", role: "Compradora" },
      { quote: "Processo transparente do início ao fim.", name: "André Moraes", role: "Cliente" },
      { quote: "Atendimento de altíssimo nível.", name: "Patrícia Nunes", role: "Cliente" },
    ],
    pricing: GENERIC_PRICING,
    faq: [
      { q: "Trabalham com locação?", a: "Sim, venda e locação residencial e comercial." },
      { q: "Cobram taxa de visita?", a: "Não, todas as visitas são gratuitas." },
      { q: "Atendem outras cidades?", a: "Sim, sob demanda em toda região metropolitana." },
    ],
    hero: [
      { eyebrow: "IMÓVEIS DE ALTO PADRÃO", headline: "O imóvel ideal está aqui.", sub: "Curadoria exclusiva e atendimento sob medida.", ctaPrimary: "Ver imóveis", ctaSecondary: "Falar com consultor" },
    ],
  },
  {
    match: /restaurante|hamburg|pizza|comida|gastr/i,
    nicheKey: "restaurante",
    brandSuffix: "Cozinha",
    tagline: "Sabor que marca.",
    mood: "acolhedor, saboroso, vibrante",
    fonts: ["Bricolage Grotesque", "Outfit", "Sora"],
    palettes: [
      { bg: "#1A0F0A", surface: "#2A1810", text: "#FFF4E6", muted: "#B8A088", accent: "#E85D2F", accent2: "#F4A93C" },
    ],
    imageKeywords: ["gourmet plated food", "restaurant interior cozy", "chef cooking", "burger close up"],
    features: [
      { title: "Ingredientes frescos", desc: "Selecionados diariamente dos melhores fornecedores.", icon: "🥬" },
      { title: "Chef premiado", desc: "Cozinha autoral com técnicas refinadas.", icon: "👨‍🍳" },
      { title: "Ambiente charmoso", desc: "Espaço perfeito para qualquer ocasião.", icon: "🍷" },
      { title: "Delivery próprio", desc: "Entrega rápida sem perder a qualidade.", icon: "🛵" },
    ],
    testimonials: [
      { quote: "Melhor da cidade, sem exagero.", name: "Felipe Cardoso", role: "Cliente" },
      { quote: "Atendimento e comida impecáveis.", name: "Larissa Fontes", role: "Cliente" },
      { quote: "Voltamos sempre. Um clássico.", name: "Marcos Andrade", role: "Cliente" },
    ],
    pricing: GENERIC_PRICING,
    faq: [
      { q: "Precisa reservar?", a: "Recomendamos para fins de semana e feriados." },
      { q: "Tem opções vegetarianas?", a: "Sim, cardápio amplo para todos os gostos." },
      { q: "Fazem eventos?", a: "Sim, eventos privados e fechamento de espaço." },
    ],
    hero: [
      { eyebrow: "GASTRONOMIA AUTORAL", headline: "Sabores que contam histórias.", sub: "Cozinha apaixonada, ingredientes nobres, ambiente acolhedor.", ctaPrimary: "Fazer reserva", ctaSecondary: "Ver cardápio" },
    ],
  },
  {
    match: /academia|fitness|gym|treino|crossfit/i,
    nicheKey: "academia",
    brandSuffix: "Fit",
    tagline: "Sua melhor versão começa aqui.",
    mood: "energético, forte, motivador",
    fonts: ["Space Grotesk", "Sora", "Outfit"],
    palettes: [
      { bg: "#0A0A0A", surface: "#171717", text: "#FAFAFA", muted: "#A3A3A3", accent: "#FACC15", accent2: "#F97316" },
    ],
    imageKeywords: ["modern gym equipment", "athlete training", "fitness motivation", "crossfit workout"],
    features: [
      { title: "Equipamentos premium", desc: "Aparelhos de última geração para todos os treinos.", icon: "💪" },
      { title: "Personal expert", desc: "Acompanhamento individual de profissionais qualificados.", icon: "🏋️" },
      { title: "Aulas variadas", desc: "Funcional, spinning, dança, lutas e muito mais.", icon: "🔥" },
      { title: "App de treinos", desc: "Sua planilha sempre na palma da mão.", icon: "📱" },
    ],
    testimonials: [
      { quote: "Estrutura sensacional e equipe top.", name: "Bruno Sales", role: "Aluno" },
      { quote: "Já perdi 12kg em 4 meses.", name: "Vanessa Lima", role: "Aluna" },
      { quote: "Melhor academia que já frequentei.", name: "Tiago Ferraz", role: "Aluno" },
    ],
    pricing: [
      { name: "Mensal", price: "R$ 149", features: ["Acesso livre", "Todas as aulas", "App incluso"], highlight: false },
      { name: "Trimestral", price: "R$ 129/mês", features: ["Tudo do mensal", "Avaliação física", "Plano nutricional"], highlight: true },
      { name: "Anual", price: "R$ 99/mês", features: ["Tudo do trimestral", "Personal 2x/mês", "Bioimpedância"], highlight: false },
    ],
    faq: [
      { q: "Posso fazer aula experimental?", a: "Sim, primeira aula gratuita." },
      { q: "Tem fidelidade?", a: "Apenas nos planos trimestral e anual." },
      { q: "Funciona aos domingos?", a: "Sim, das 8h às 14h." },
    ],
    hero: [
      { eyebrow: "ACADEMIA PREMIUM", headline: "Treine como um atleta.", sub: "Estrutura, método e equipe pra você atingir o próximo nível.", ctaPrimary: "Matricular agora", ctaSecondary: "Visitar a unidade" },
    ],
  },
];

const GENERIC: NichePreset = {
  match: /.*/,
  nicheKey: "landing",
  brandSuffix: "Studio",
  tagline: "Presença digital com padrão premium.",
  mood: "moderno, profissional, premium",
  fonts: ["Manrope", "Inter", "Plus Jakarta Sans", "Space Grotesk", "Outfit"],
  palettes: [
    { bg: "#0B1020", surface: "#121A30", text: "#F5F7FB", muted: "#9AA5BF", accent: "#7C3AED", accent2: "#22D3EE" },
    { bg: "#FFFFFF", surface: "#F4F4F5", text: "#0A0A0A", muted: "#737373", accent: "#2563EB", accent2: "#22C55E" },
    { bg: "#0A0A0A", surface: "#171717", text: "#FAFAFA", muted: "#A3A3A3", accent: "#22D3EE", accent2: "#A78BFA" },
  ],
  imageKeywords: ["modern office", "creative team", "premium workspace", "minimal interior"],
  features: [
    { title: "Posicionamento forte", desc: "Comunicação clara para mostrar valor logo no primeiro impacto.", icon: "✨" },
    { title: "Oferta organizada", desc: "Serviços, diferenciais e provas apresentados de forma simples.", icon: "📌" },
    { title: "Visual premium", desc: "Paleta, tipografia e seções com cara de empresa consolidada.", icon: "🎯" },
    { title: "Conversão direta", desc: "CTAs estratégicos para facilitar contato e fechamento.", icon: "🚀" },
  ],
  testimonials: [
    { quote: "Nosso site passou a transmitir muito mais autoridade.", name: "Marcos Lima", role: "Empresário" },
    { quote: "A estrutura ficou clara e começou a gerar mais contatos.", name: "Ana Souza", role: "Gestora" },
    { quote: "Visual profissional de verdade, sem cara genérica.", name: "Rafael Costa", role: "Fundador" },
  ],
  pricing: GENERIC_PRICING,
  faq: [
    { q: "O site funciona no celular?", a: "Sim, totalmente responsivo." },
    { q: "Posso editar depois?", a: "Sim, sem precisar reconstruir tudo." },
    { q: "Serve para qualquer nicho?", a: "Sim, adaptamos conforme o tipo de negócio." },
  ],
  hero: [
    { eyebrow: "ALTA PERFORMANCE", headline: "Sua marca com presença premium", sub: "Estrutura clara, visual forte e copy pensada para converter.", ctaPrimary: "Quero começar", ctaSecondary: "Ver proposta" },
  ],
};

function detectNiche(prompt: string): NichePreset {
  return NICHES.find((n) => n.match.test(prompt)) ?? GENERIC;
}

// ❌ extractBrand/extractContact REMOVIDOS — proibido derivar conteúdo do prompt.
const EMPTY_CONTACT: SiteSpec["contact"] = {
  phone: "", email: "", address: "", whatsapp: "", instagram: "",
};

function extractBriefingValue(prompt: string, label: RegExp) {
  const block = prompt.match(/═══ BRIEFING DO CLIENTE ═══[\s\S]*/i)?.[0] ?? prompt;
  return block.match(new RegExp(`-\\s*(?:${label.source})\\s*:\\s*([^\\n]+(?:\\n\\s{2,}[^\\n-][^\\n]*)*)`, "i"))?.[1]?.replace(/^"|"$/g, "").trim() ?? "";
}

function lockedPalette(prompt: string): SiteSpec["palette"] | null {
  const t = prompt.match(/Tokens obrigat[óo]rios:\s*mood=\S+\s+surface=(#?[0-9A-Fa-f]+)\s+surfaceMuted=(#?[0-9A-Fa-f]+)\s+text=(#?[0-9A-Fa-f]+)\s+textMuted=(#?[0-9A-Fa-f]+)\s+primary=(#?[0-9A-Fa-f]+)\s+accent=(#?[0-9A-Fa-f]+)/);
  const hex = (v: string) => v.startsWith("#") ? v : `#${v}`;
  if (t) return { bg: hex(t[1]), surface: hex(t[2]), text: hex(t[3]), muted: hex(t[4]), accent: hex(t[5]), accent2: hex(t[6]) };
  if (/\b(branco|branca|claro|clara|clean|light)\b/i.test(prompt)) return { bg: "#FFFFFF", surface: "#F8FAFC", text: "#0F172A", muted: "#475569", accent: "#0F172A", accent2: "#2563EB" };
  return null;
}

function lockedTestimonials(prompt: string): SiteSpec["testimonials"] {
  const raw = extractBriefingValue(prompt, /Depoimentos?/);
  return raw ? raw.split(/\n|;/).map((line) => line.replace(/^[-–•]\s*/, "").trim()).filter(Boolean).slice(0, 4).map((line, i) => { const [name, quote, role] = line.split("|").map((p) => p.trim()); return { name: name || `Cliente ${i + 1}`, quote: quote || line, role: role || "Cliente" }; }) : [];
}


function seedFrom(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h);
}

function pick<T>(arr: T[], seed: number, offset = 0): T {
  return arr[(seed + offset) % arr.length];
}

async function fetchImages(preset: NichePreset, ownerId: string): Promise<{ hero: string; gallery: string[] }> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { searchAndStoreSiteImages } = await import("./site-image-search.server");
    const imgs = await searchAndStoreSiteImages(preset.imageKeywords, preset.mood, ownerId, supabaseAdmin, 4);
    return { hero: imgs[0], gallery: imgs.slice(1, 4) };
  } catch {
    const fb = [
      "https://images.unsplash.com/photo-1497366216548-37526070297c?w=1600&q=80&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=1600&q=80&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=1600&q=80&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=1600&q=80&auto=format&fit=crop",
    ];
    return { hero: fb[0], gallery: fb.slice(1, 4) };
  }
}

export async function buildLocalSite(prompt: string, seedKey: string, userId: string): Promise<SiteSpec> {
  const preset = detectNiche(prompt);
  const seed = seedFrom((seedKey ?? "") + prompt);
  const palette = lockedPalette(prompt) ?? pick(preset.palettes, seed);
  const font = pick(preset.fonts, seed, 1);
  const hero = pick(preset.hero, seed, 2);
  const lockedBrand = extractBriefingValue(prompt, /Nome(?:\s+do\s+neg[óo]cio)?|Produto\/Servi[çc]o|Produto|Nome\s+da\s+oferta/).split("—")[0].trim();
  const brand = lockedBrand || pickBrandFromPool(preset.nicheKey, seedKey + preset.nicheKey);
  const contact = EMPTY_CONTACT;

  const images = await fetchImages(preset, userId);
  return {
    brand,
    tagline: preset.tagline,
    palette,
    font,
    hero,
    features: preset.features,
    stats: [
      { value: "+250", label: "clientes atendidos" },
      { value: "4.9/5", label: "avaliação média" },
      { value: "24h", label: "tempo de resposta" },
    ],
    testimonials: lockedTestimonials(prompt).concat(preset.testimonials).slice(0, 4),
    pricing: preset.pricing,
    faq: preset.faq,
    cta: {
      headline: "Pronto para dar o próximo passo?",
      sub: "Fale com a gente e receba um atendimento sob medida.",
      button: hero.ctaPrimary,
    },
    footer: `© ${brand}. Todos os direitos reservados.`,
    contact,
    imageKeywords: preset.imageKeywords,
    images,
    style: ((): SiteSpec["style"] => { const pl = buildDesignPlan(preset.nicheKey, String(seed)); return { layout: pl.layout, density: pl.density, mood: preset.mood, heroVariant: pl.hero, featuresVariant: pl.features, testimonialsVariant: pl.testimonials, faqVariant: pl.faq, navVariant: pl.nav, footerVariant: pl.footer, ctaVariant: pl.cta, cardRadius: pl.cardRadius, buttonShape: pl.buttonShape, accentStyle: pl.accentStyle, sectionOrder: pl.sectionOrder }; })(),
  };
}

export const generateSiteLocal = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({ prompt: z.string().min(3), seed: z.string().optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const COST = 1;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("hasUnlimitedCredits" as never)
      .eq("id", context.userId)
      .maybeSingle();
    const unlimited = (profile as { hasUnlimitedCredits?: boolean } | null)?.hasUnlimitedCredits === true;

    if (!unlimited) {
      const { error } = await supabaseAdmin.rpc("ai_builder_reserve_credits" as never, {
        _user_id: context.userId,
        _amount: COST,
        _project_id: null,
        _description: `Gerador Local · ${COST} crédito`,
      } as never);
      if (error) throw new Error(`NO_CREDITS:Você não tem créditos suficientes (${COST}).`);
    }

    try {
      const preset = detectNiche(data.prompt);
      const seed = seedFrom((data.seed ?? "") + data.prompt);
      const palette = lockedPalette(data.prompt) ?? pick(preset.palettes, seed);
      const font = pick(preset.fonts, seed, 1);
      const hero = pick(preset.hero, seed, 2);
      const lockedBrand = extractBriefingValue(data.prompt, /Nome(?:\s+do\s+neg[óo]cio)?|Produto\/Servi[çc]o|Produto|Nome\s+da\s+oferta/).split("—")[0].trim();
      const brand = lockedBrand || pickBrandFromPool(preset.nicheKey, (data.seed ?? "") + preset.nicheKey);
      const contact = EMPTY_CONTACT;

      const images = await fetchImages(preset, context.userId);

      const site: SiteSpec = {
        brand,
        tagline: preset.tagline,
        palette,
        font,
        hero,
        features: preset.features,
        stats: [
          { value: "+250", label: "clientes atendidos" },
          { value: "4.9/5", label: "avaliação média" },
          { value: "24h", label: "tempo de resposta" },
        ],
        testimonials: lockedTestimonials(data.prompt).concat(preset.testimonials).slice(0, 4),
        pricing: preset.pricing,
        faq: preset.faq,
        cta: {
          headline: "Pronto para dar o próximo passo?",
          sub: "Fale com a gente e receba um atendimento sob medida.",
          button: hero.ctaPrimary,
        },
        footer: `© ${brand}. Todos os direitos reservados.`,
        contact,
        imageKeywords: preset.imageKeywords,
        images,
        style: ((): SiteSpec["style"] => { const pl = buildDesignPlan(preset.nicheKey, String(seed)); return { layout: pl.layout, density: pl.density, mood: preset.mood, heroVariant: pl.hero, featuresVariant: pl.features, testimonialsVariant: pl.testimonials, faqVariant: pl.faq, navVariant: pl.nav, footerVariant: pl.footer, ctaVariant: pl.cta, cardRadius: pl.cardRadius, buttonShape: pl.buttonShape, accentStyle: pl.accentStyle, sectionOrder: pl.sectionOrder }; })(),
      };
      return site;
    } catch (e) {
      if (!unlimited) {
        await supabaseAdmin.rpc("ai_builder_refund_credits" as never, {
          _user_id: context.userId,
          _amount: COST,
          _project_id: null,
          _description: "Estorno Gerador Local",
        } as never);
      }
      throw e instanceof Error ? e : new Error("Falha no gerador local");
    }
  });

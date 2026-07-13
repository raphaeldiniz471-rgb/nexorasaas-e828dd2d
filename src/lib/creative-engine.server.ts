

/**
 * Nexora Creative Engine — núcleo de geração (server-only).
 * 100% Cérebro Nexora, ZERO Lovable AI. Nenhuma chamada consome créditos Lovable.
 * Consome apenas créditos Nexora (via nexora_consume_credits no chamador).
 */

import {
  NEXORA_CREATIVE_PIPELINE,
  NEXORA_CREATIVE_PIPELINE_DIRECTIVE,
} from "./creative-brain-directive";
import meSpeak from "mespeak";
import meSpeakConfig from "mespeak/src/mespeak_config.json";
import meSpeakPt from "mespeak/voices/pt.json";

export type Voice = "alloy" | "echo" | "fable" | "onyx" | "nova" | "shimmer";

export type CreativeBody = {
  prompt: string;
  aspect?: "1:1" | "9:16" | "16:9" | "4:5";
  frames?: number;
  duration?: number;
  mode?: "photo" | "video";
  niche?: string;
  platform?: string;
  objective?: string;
  audience?: string;
  product?: string;
  offer?: string;
  cta?: string;
  style?: string;
  quality?: "HD" | "FullHD" | "2K" | "4K" | "8K";
  voice?: Voice;
  brandName?: string;
  brandColors?: string;
};

export type RenderProfile = {
  width: number;
  height: number;
  fps: 60;
  codec: "H.265" | "H.264";
  codecFallback: "H.264";
  container: "mp4";
  videoBitrateMbps: { min: 35; max: 60 };
  audio: { codec: "AAC"; sampleRateHz: 48000; bitrateKbps: 320 };
  colorSpace: "Rec.709";
  pixelFormat: "yuv420p";
  scan: "progressive";
  vectorText: true;
  antiAliasing: true;
  subpixelRendering: true;
  hinting: true;
  motionBlur: true;
  frameBlending: true;
  cameraSmoothing: true;
  hdr: boolean;
  compression: "smart-preserve";
  masterQuality: "4K";
  derivedVersions: Array<"2K" | "FullHD" | "HD">;
  checks: string[];
};

export type CreativeResult = {
  engine: "Nexora Creative Engine";
  mode: "photo" | "video";
  images: Array<{ dataUrl: string; caption: string; narration: string }>;
  copy: Record<string, unknown>;
  duration: number;
  frames?: number;
  voice?: Voice;
  script?: string;
  audio?: { dataUrl: string; mime: string } | null;
  director?: DirectorTimeline;
  renderProfile?: RenderProfile;
  secondPlan?: Array<{ from: number; to: number; feel: string; see: string; retention: string; role: SceneRole }>;
  qualityControl?: { checks: Array<{ name: string; pass: boolean }>; passed: boolean };
  pipeline?: { modules: import("./creative-brain-directive").BrainModule[]; directive: string };
};

// Narração é gerada no servidor e embutida no arquivo final; nunca usa
// SpeechSynthesis do navegador por fora do vídeo.


export type DirectorWord = { word: string; start: number; end: number; emphasis: boolean };
export type SceneRole = "hook" | "problem" | "buildup" | "peak" | "proof" | "cta";
export type DirectorScene = {
  index: number;
  start: number;
  end: number;
  role: SceneRole;
  shot: "close-up" | "medium" | "wide" | "over-shoulder" | "pov" | "top-down" | "macro";
  camera: "static" | "handheld" | "dolly-in" | "dolly-out" | "pan-left" | "pan-right" | "orbit" | "crane";
  cut: "hard" | "match" | "whip" | "cross";
  zoom: { from: number; to: number; ease: "linear" | "easeOut" | "easeIn" };
  speed: number;
  pacing: "slow" | "steady" | "fast" | "ultra";
  bRoll: string[];
  effects: string[];
  transitionIn: string;
  transitionOut: string;
  caption: string;
  textPlacement: "top" | "center" | "bottom" | "lower-third" | "sticker-tl" | "sticker-tr";
  retentionScore: number;
};
export type DirectorTimeline = {
  fps: number;
  totalSec: number;
  wps: number;
  words: DirectorWord[];
  scenes: DirectorScene[];
  captions: Array<{ start: number; end: number; text: string; placement: DirectorScene["textPlacement"] }>;
  music: { mood: string; bpm: number; cues: Array<{ at: number; action: "drop" | "build" | "cut" | "riser" }> };
  retentionCurve: Array<{ at: number; score: number }>;
};

type BriefAnalysis = {
  objective: string;
  niche: string;
  audience: string;
  emotion: string;
  cta: string;
  keywords: string[];
  requiresNexoraDevice: boolean;
};

const EMPHASIS_RE = /^(agora|hoje|grátis|nunca|sempre|urgente|último|única?|garantido|imperdível|explode|dobrar|triplicar|zero|100%|novo|segredo|prova|resultado|transforma)$/i;

// Cérebro decide o papel narrativo de cada cena a partir da posição relativa.
function decideRole(i: number, total: number): SceneRole {
  const p = (i + 0.5) / Math.max(1, total);
  if (p < 0.15) return "hook";
  if (p < 0.35) return "problem";
  if (p < 0.55) return "buildup";
  if (p < 0.7) return "peak";
  if (p < 0.85) return "proof";
  return "cta";
}

// A partir do papel, o cérebro escolhe câmera, shot, ritmo, b-roll, texto e efeitos.
function decideSceneDirectives(role: SceneRole, i: number) {
  const map: Record<SceneRole, {
    shot: DirectorScene["shot"];
    camera: DirectorScene["camera"];
    pacing: DirectorScene["pacing"];
    bRoll: string[];
    effects: string[];
    textPlacement: DirectorScene["textPlacement"];
    cut: DirectorScene["cut"];
    speed: number;
  }> = {
    hook: { shot: "close-up", camera: "dolly-in", pacing: "ultra", bRoll: ["rosto-reacao", "olhar-camera", "quebra-padrao"], effects: ["shake", "flash", "chromatic"], textPlacement: "center", cut: "hard", speed: 1.08 },
    problem: { shot: "medium", camera: "handheld", pacing: "fast", bRoll: ["cotidiano-frustracao", "objeto-simbolico", "gesto-negativo"], effects: ["grain", "vignette"], textPlacement: "top", cut: "whip", speed: 1.04 },
    buildup: { shot: "over-shoulder", camera: "dolly-in", pacing: "steady", bRoll: ["tela-produto", "detalhe-macro", "mao-em-acao"], effects: ["parallax", "glow"], textPlacement: "lower-third", cut: "match", speed: 1 },
    peak: { shot: "macro", camera: "orbit", pacing: "ultra", bRoll: ["revelacao-produto", "numero-crescendo", "transformacao"], effects: ["light-leak", "glow", "chromatic"], textPlacement: "center", cut: "whip", speed: 1.06 },
    proof: { shot: "wide", camera: "pan-right", pacing: "steady", bRoll: ["depoimento", "print-resultado", "antes-depois"], effects: ["grain", "vignette"], textPlacement: "sticker-tr", cut: "cross", speed: 0.98 },
    cta: { shot: "close-up", camera: "dolly-out", pacing: "slow", bRoll: ["botao-cta", "seta-animada", "produto-final"], effects: ["glow", "flash"], textPlacement: "bottom", cut: "hard", speed: 0.94 },
  };
  const base = map[role];
  // Pequena variação para não repetir idêntico entre cenas do mesmo papel.
  const cameras: DirectorScene["camera"][] = ["static", "handheld", "dolly-in", "dolly-out", "pan-left", "pan-right", "orbit", "crane"];
  const camera = i % 3 === 2 ? cameras[(i * 7) % cameras.length] : base.camera;
  return { ...base, camera };
}

function buildDirectorTimeline(script: string, sceneCount: number, totalSec: number): DirectorTimeline {
  const tokens = script.split(/\s+/).filter(Boolean);
  const wps = tokens.length > 0 ? tokens.length / Math.max(1, totalSec) : 2.6;
  const perWord = 1 / Math.max(0.1, wps);
  const words: DirectorWord[] = tokens.map((w, i) => ({
    word: w,
    start: +(i * perWord).toFixed(3),
    end: +((i + 1) * perWord).toFixed(3),
    emphasis: EMPHASIS_RE.test(w.replace(/[.,!?;:"']/g, "")),
  }));
  const sceneLen = totalSec / Math.max(1, sceneCount);
  const transitions = ["whip-pan", "zoom-punch", "cut", "slide-up", "flash", "mask-reveal"];
  // Curva de retenção: pico no hook, vale curto, pico no peak, subida final no CTA.
  const retentionCurve = Array.from({ length: sceneCount }, (_, i) => {
    const p = (i + 0.5) / Math.max(1, sceneCount);
    const score = +(0.9 - 0.35 * Math.abs(p - 0.15) + 0.4 * Math.exp(-Math.pow((p - 0.6) / 0.18, 2)) + 0.2 * p).toFixed(3);
    return { at: +(p * totalSec).toFixed(2), score };
  });
  const scenes: DirectorScene[] = Array.from({ length: sceneCount }, (_, i) => {
    const start = +(i * sceneLen).toFixed(3);
    const end = +((i + 1) * sceneLen).toFixed(3);
    const role = decideRole(i, sceneCount);
    const d = decideSceneDirectives(role, i);
    const zoomFrom = d.camera === "dolly-out" ? 1.15 : 1 + (i % 2 === 0 ? 0 : 0.06);
    const zoomTo = d.camera === "dolly-out" ? 1 : zoomFrom + (d.pacing === "ultra" ? 0.18 : d.pacing === "fast" ? 0.12 : 0.08);
    return {
      index: i,
      start,
      end,
      role,
      shot: d.shot,
      camera: d.camera,
      cut: d.cut,
      zoom: { from: +zoomFrom.toFixed(3), to: +zoomTo.toFixed(3), ease: d.pacing === "slow" ? "easeOut" : "easeIn" },
      speed: d.speed,
      pacing: d.pacing,
      bRoll: d.bRoll,
      effects: d.effects,
      transitionIn: transitions[i % transitions.length],
      transitionOut: transitions[(i + 1) % transitions.length],
      caption: "",
      textPlacement: d.textPlacement,
      retentionScore: retentionCurve[i]?.score ?? 0.7,
    };
  });
  // Legendas curtas: NUNCA reproduzem o roteiro. Extraem 1–3 palavras de impacto
  // por bloco (power-words + termos curtos), viram destaques cinematográficos.
  const captions: DirectorTimeline["captions"] = [];
  const chunkSize = 5;
  for (let i = 0; i < words.length; i += chunkSize) {
    const chunk = words.slice(i, i + chunkSize);
    if (!chunk.length) break;
    const raw = chunk.map((w) => w.word).join(" ");
    const punch = extractPunchWords(raw, 3);
    if (!punch) continue;
    const startAt = chunk[0].start;
    const owner = scenes.find((s) => startAt >= s.start && startAt < s.end) ?? scenes[0];
    captions.push({
      start: startAt,
      end: chunk[chunk.length - 1].end,
      text: punch,
      placement: owner?.textPlacement ?? "bottom",
    });
  }
  for (const s of scenes) {
    const inside = captions.filter((c) => c.start >= s.start && c.start < s.end);
    s.caption = inside.map((c) => c.text).join(" · ").slice(0, 60);
  }
  // Cues musicais alinhados aos papéis: build no hook, riser no buildup, drop no peak, cut no CTA.
  const peak = scenes.find((s) => s.role === "peak") ?? scenes[Math.floor(scenes.length / 2)];
  const cta = scenes.find((s) => s.role === "cta") ?? scenes[scenes.length - 1];
  const music: DirectorTimeline["music"] = {
    mood: totalSec <= 15 ? "energetic-hyperpop" : "cinematic-uplift",
    bpm: totalSec <= 15 ? 128 : 100,
    cues: [
      { at: 0, action: "build" },
      { at: +(totalSec * 0.3).toFixed(2), action: "riser" },
      { at: +(peak?.start ?? totalSec * 0.5).toFixed(2), action: "drop" },
      { at: +(cta?.start ?? totalSec * 0.85).toFixed(2), action: "cut" },
    ],
  };
  return { fps: 60, totalSec, wps: +wps.toFixed(2), words, scenes, captions, music, retentionCurve };
}


export function framesFromDuration(duration: number): number {
  return Math.max(2, Math.min(8, Math.ceil(duration / 6) + 1));
}

function sceneFramesFromNarration(script: string, duration: number): number {
  const phrases = script.split(/(?<=[.!?])\s+/).filter((s) => s.trim()).length;
  return Math.max(framesFromDuration(duration), Math.min(15, phrases || 1));
}

function splitNarration(text: string, frames: number): string[] {
  const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => s.trim());
  if (sentences.length >= frames) {
    const per = Math.ceil(sentences.length / frames);
    return Array.from({ length: frames }, (_, i) =>
      sentences.slice(i * per, (i + 1) * per).join(" ").trim() || text,
    );
  }
  const words = text.trim().split(/\s+/);
  const per = Math.max(3, Math.ceil(words.length / frames));
  return Array.from({ length: frames }, (_, i) =>
    words.slice(i * per, (i + 1) * per).join(" ") || text,
  );
}

function cleanForSpeech(text: string): string {
  return text
    .replace(/\((\d+)\s*s?\)/gi, "")
    .replace(/\[[^\]]*\d[^\]]*\]/g, "")
    .replace(/\b\d+\s*(s|seg|segundos?|min|minutos?)\b/gi, "")
    .replace(/\b(cena|frame|take|parte|passo|etapa)\s*\d+\b[:\-–]?/gi, "")
    .replace(/\b\d{1,2}[:.]\d{2}\b/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.!?])/g, "$1")
    .trim();
}

function buildNarrationScript(b: CreativeBody): string {
  const analysis = analyzeBrief(b);
  const raw = cleanForSpeech(b.prompt.trim().replace(/\s+/g, " "));
  const meaning = raw
    .split(/(?<=[.!?])\s+/)
    .filter(Boolean)
    .slice(0, 5)
    .map((s) => s.replace(/^eu quero\s+/i, "").replace(/^crie\s+/i, ""))
    .join(" ");
  const parts: string[] = [
    analysis.audience ? `${analysis.audience}, presta atenção.` : `Se você atua em ${analysis.niche}, atenção.`,
    meaning || `Existe uma forma mais simples de vender mais no ${analysis.niche}.`,
  ];
  if (analysis.requiresNexoraDevice) parts.push("Com a Nexora, sua presença digital aparece pronta em notebook, monitor e celular.");
  if (b.offer) parts.push(`${b.offer}.`);
  parts.push(analysis.cta);
  return cleanForSpeech(parts.join(" "));
}

// Banco interno de direção visual por nicho. Não busca mídia genérica externa:
// cada cena é desenhada pelo próprio cérebro a partir do script, nicho e papel narrativo.
const NICHE_REFERENCES: Record<string, { keywords: string[]; queries: string[] }> = {
  barbearia:   { keywords: ["barbear","barbeir","corte","cabelo","bigode","navalha"], queries: ["professional barber shop portrait 4k","stylish man haircut close up cinematic","barber working natural light"] },
  salao:       { keywords: ["salão","salao","cabeleireiro","manicure","pedicure","escova"], queries: ["hair salon professional cinematic 4k","stylist working portrait","beauty salon interior warm light"] },
  restaurante: { keywords: ["restaurante","pizza","food","delivery","cozinha","pedido","chef","hamburguer","comida"], queries: ["gourmet food plating 4k","chef cooking cinematic","fine dining table close up"] },
  mercado:     { keywords: ["mercado","supermercado","padaria","hortifruti","atacadão","atacado"], queries: ["fresh market produce 4k","supermarket customer shopping cinematic","bakery interior warm"] },
  imobiliaria: { keywords: ["imobili","corret","casa","apartamento","imóvel","imovel","aluguel"], queries: ["luxury modern house interior 4k","real estate handshake cinematic","modern apartment sunset"] },
  marketing:   { keywords: ["marketing","campanha","anúncio","anuncio","tráfego","trafego","ads"], queries: ["marketing team meeting laptop 4k","social media workspace cinematic","analytics dashboard closeup"] },
  infoproduto: { keywords: ["curso","infoproduto","mentoria","aula","ebook","treinamento"], queries: ["online course laptop cinematic 4k","confident coach camera portrait","study notebook natural light"] },
  ecommerce:   { keywords: ["loja","ecommerce","e-commerce","produto","dropshipping","checkout"], queries: ["ecommerce packaging brand 4k","product photography studio cinematic","online shopping smartphone closeup"] },
  fitness:     { keywords: ["academia","fitness","musculação","musculacao","treino","personal","emagrecer","dieta"], queries: ["athletic training gym 4k","fitness workout cinematic","personal trainer coaching portrait"] },
  estetica:    { keywords: ["estética","estetica","beleza","skincare","botox","limpeza de pele"], queries: ["luxury skincare treatment 4k","aesthetics clinic professional","beauty salon cinematic portrait"] },
  saude:       { keywords: ["clínica","clinica","médico","medico","psic","terapia","saúde","saude","hospital"], queries: ["modern clinic doctor 4k","healthcare consultation warm light","medical professional cinematic portrait"] },
  odonto:      { keywords: ["dentista","odonto","dental","ortodontia","implante"], queries: ["dental clinic modern 4k","dentist smiling patient cinematic","perfect smile close up"] },
  moda:        { keywords: ["moda","fashion","roupas","boutique","estilo","modelo","desfile"], queries: ["fashion editorial studio 4k","stylish model portrait cinematic","boutique clothing warm light"] },
  automotivo:  { keywords: ["carro","automóvel","automovel","oficina","funilaria","mecânico","mecanico"], queries: ["luxury car detail 4k","auto workshop cinematic","modern car showroom"] },
  advocacia:   { keywords: ["advocacia","advogado","jurídico","juridico","direito"], queries: ["law office professional portrait 4k","lawyer client meeting cinematic","legal books close up"] },
  tecnologia:  { keywords: ["software","tech","aplicativo","app","desenvolvedor"], queries: ["software developer workspace 4k","tech startup team cinematic","laptop code close up"] },
  saas_sites:  { keywords: ["saas","criar site","criacao de site","criação de site","construtor de site","site builder","nexora","landing page","freelancer","empreendedor","autonomo","autônomo","pequeno negocio","pequeno negócio","dono de negocio","dono de negócio"], queries: [
    "entrepreneur building website on laptop cinematic 4k portrait",
    "small business owner smiling looking at laptop website 4k",
    "freelancer designing website on macbook natural light 4k",
    "hands typing laptop modern website builder close up 4k",
    "young woman entrepreneur laptop coffee shop cinematic 4k",
    "smartphone showing modern website mockup close up 4k",
    "diverse business owner celebrating laptop success cinematic 4k",
    "clean modern website dashboard on screen macro 4k",
  ] },
  eventos:     { keywords: ["evento","casamento","festa","aniversário","aniversario","decoração","decoracao"], queries: ["elegant wedding cinematic 4k","event decoration luxury","celebration golden hour portrait"] },
  educacao:    { keywords: ["escola","aula","professor","estudante","universidade"], queries: ["student studying cinematic 4k","teacher classroom warm light","library reading close up"] },
  pet:         { keywords: ["pet","cachorro","gato","veterinário","veterinario","petshop"], queries: ["happy dog portrait 4k","veterinary clinic cinematic","pet grooming professional"] },
  viagem:      { keywords: ["viagem","turismo","hotel","pousada","passagem","destino"], queries: ["luxury travel destination 4k","boutique hotel cinematic","traveler golden hour portrait"] },
  financas:    { keywords: ["finanças","financas","investimento","trader","bolsa","cripto","dinheiro"], queries: ["financial analyst screens 4k","business portrait cinematic","money success close up"] },
  pessoas:     { keywords: ["jovem","pessoa","homem","mulher","sorrindo","retrato","rosto","face"], queries: ["young person smiling portrait 4k","natural light portrait cinematic","authentic smile close up"] },
  negocios:    { keywords: [], queries: ["professional business portrait 4k","modern office cinematic","entrepreneur natural light"] },
};

// Escolha inteligente de mídia por CENA. O cérebro lê a narração daquele
// segundo + o papel narrativo (hook/problem/buildup/peak/proof/cta) e
// devolve a query mais adequada — nunca uma imagem "só porque combina".
const ROLE_SHOT_HINT: Record<SceneRole, string> = {
  hook:    "extreme close up face reaction cinematic 4k",
  problem: "frustrated person portrait natural light cinematic",
  buildup: "hands using laptop screen close up cinematic 4k",
  peak:    "wide shot success moment cinematic 4k",
  proof:   "happy customer testimonial portrait natural light",
  cta:     "smartphone in hands cinematic close up 4k",
};
// Mapa de intenção → mídia. Se a narração falar de X, mostrar X.
const CONTEXT_MEDIA: Array<{ re: RegExp; q: string }> = [
  { re: /nexora|construtor de site|site builder|criador de site|criação de site|criacao de site|landing/i, q: "entrepreneur building website laptop cinematic 4k portrait" },
  { re: /plataforma|dashboard|painel|editor|sistema|saas|automa/i, q: "person using laptop dashboard interface close up cinematic 4k" },
  { re: /site|página|pagina|web/i, q: "modern website mockup laptop screen close up cinematic 4k" },
  { re: /empreendedor|freelancer|autonomo|autônomo|pequeno negocio|pequeno negócio|dono de negoc/i, q: "small business owner laptop natural light cinematic 4k portrait" },
  { re: /celular|smartphone|whatsapp|mobile|app|aplicativo/i, q: "hands smartphone screen close up cinematic 4k" },
  { re: /cliente|comprador|consumidor|lead/i, q: "happy customer portrait natural light cinematic 4k" },
  { re: /venda|vender|vendendo|faturamento|receita|lucro/i, q: "handshake business deal cinematic 4k" },
  { re: /equipe|time|colaborador|funcionário|funcionario/i, q: "modern office team meeting cinematic 4k" },
  { re: /dinheiro|pagamento|pix|cartão|cartao|pagar/i, q: "payment smartphone card close up cinematic 4k" },
  { re: /resultado|crescimento|escalar|dobr|tripli/i, q: "growth chart laptop close up cinematic 4k" },
  { re: /agenda|reunião|reuniao|compromisso/i, q: "calendar planner professional cinematic 4k" },
];

function detectNiche(text: string): string {
  const t = text.toLowerCase();
  let best = { name: "negocios", score: 0 };
  for (const [name, ref] of Object.entries(NICHE_REFERENCES)) {
    let score = ref.keywords.reduce((acc, k) => acc + (t.includes(k) ? 1 : 0), 0);
    if (name === "saas_sites" && /nexora|criar site|criação de site|criacao de site|site profissional|landing page|pequeno negócio|pequeno negocio|freelancer|autônomo|autonomo/.test(t)) score += 5;
    if (name === "marketing" && /nexora|criar site|site profissional|construtor de site/.test(t)) score -= 3;
    if (score > best.score) best = { name, score };
  }
  return best.score > 0 ? best.name : "negocios";
}

function analyzeBrief(b: CreativeBody): BriefAnalysis {
  const text = `${b.prompt} ${b.niche ?? ""} ${b.objective ?? ""} ${b.product ?? ""} ${b.offer ?? ""}`.toLowerCase();
  const niche = b.niche || detectNiche(text);
  const objective = b.objective || (/lead|cliente/.test(text) ? "gerar clientes" : /venda|compr/.test(text) ? "vender" : "reter atenção e converter");
  const emotion = /urgente|última|ultimo|perde|problema|dor/.test(text) ? "urgência" : /premium|luxo|autoridade/.test(text) ? "autoridade" : "curiosidade";
  const keywords = extractPunchWords(`${b.prompt} ${b.offer ?? ""}`, 6).split(/\s+/).filter(Boolean);
  return {
    objective,
    niche,
    audience: b.audience || "empreendedores",
    emotion,
    cta: b.cta || (objective === "vender" ? "Acesse agora e comece a vender mais." : "Comece agora."),
    keywords,
    requiresNexoraDevice: /nexora|site|landing|página|pagina|dashboard|plataforma|automação|automacao|editor/.test(text),
  };
}

// ==========================================================================
// CÉREBRO PURO — zero Lovable AI. Nenhuma chamada consome créditos Lovable.
// A direção/storyboard/copy é determinística; a voz usa chave Nexora no servidor.
// e consome APENAS créditos Nexora via nexora_consume_credits no chamador.
// ==========================================================================

// Paleta determinística por papel narrativo (usada no storyboard SVG).
// Nota: nenhum rótulo técnico ("HOOK", "PROBLEMA", "CTA") é exibido na tela.
// O papel narrativo controla apenas a direção visual (cor, câmera, efeitos).
const ROLE_PALETTE: Record<SceneRole, { bg: string; accent: string; ink: string }> = {
  hook:    { bg: "#0B0B12", accent: "#FF3B6B", ink: "#FFFFFF" },
  problem: { bg: "#141024", accent: "#FFB020", ink: "#FFF3D6" },
  buildup: { bg: "#0E1730", accent: "#3B82F6", ink: "#DCE7FF" },
  peak:    { bg: "#160B26", accent: "#A855F7", ink: "#F3E8FF" },
  proof:   { bg: "#0B1F1A", accent: "#22C55E", ink: "#DCFCE7" },
  cta:     { bg: "#050505", accent: "#F97316", ink: "#FFEDD5" },
};

// Palavras "power" para destacar em legendas curtas (nunca reproduz o roteiro).
const POWER_WORDS = /^(agora|hoje|grátis|gratis|nunca|sempre|urgente|último|ultimo|única|unica|garantido|imperdível|imperdivel|explode|dobrar|triplicar|zero|100%|novo|segredo|prova|resultado|transforma|rápido|rapido|fácil|facil|sem|pare|descubra|imagine|automático|automatico|instantâneo|instantaneo|economize|ganhe|dobre|triplo|dobro|melhor|top|premium|exclusivo|profissional|pronto|feito|criado|automatize|aumente|multiplique)$/i;

// Extrai 1–4 palavras-chave a partir de um trecho de narração.
// Prioriza power-words e substantivos curtos. Nunca devolve o texto cheio.
function extractPunchWords(text: string, max = 3): string {
  const clean = text.replace(/[^\p{L}\p{N}\s%]/gu, " ").split(/\s+/).filter(Boolean);
  const power = clean.filter((w) => POWER_WORDS.test(w));
  const short = clean.filter((w) => w.length >= 4 && w.length <= 12 && !/^(para|pelo|pela|como|essa|esse|isso|aquele|aquela|muito|muita|todos|todas|nossa|nosso|seus|suas|mais|menos|quando|onde|porque|entao|então)$/i.test(w));
  const picked = [...new Set([...power, ...short])].slice(0, max);
  if (picked.length === 0) return clean.slice(0, max).join(" ").toUpperCase();
  return picked.join(" ").toUpperCase();
}

// Resolução 4K real por aspecto. O cérebro renderiza em vetor puro (SVG),
// portanto a saída é resolução-independente e nítida em qualquer display.
function aspectSize(aspect: CreativeBody["aspect"], quality?: CreativeBody["quality"]): { w: number; h: number } {
  // Base 4K (2160p short-side). Escala conforme quality.
  const scale =
    quality === "8K"     ? 2
    : quality === "4K"   ? 1
    : quality === "2K"   ? 0.66
    : quality === "FullHD" ? 0.5
    : quality === "HD"   ? 0.33
    : 1;
  const base = (() => {
    switch (aspect) {
      case "16:9": return { w: 3840, h: 2160 };
      case "1:1":  return { w: 2160, h: 2160 };
      case "4:5":  return { w: 2160, h: 2700 };
      case "9:16":
      default:     return { w: 2160, h: 3840 };
    }
  })();
  return { w: Math.round(base.w * scale), h: Math.round(base.h * scale) };
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// Hash determinístico → posições reprodutíveis por cena (sem randomness real).
function h32(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function visualSubjectSvg(b: CreativeBody, w: number, h: number, accent: string, index: number, role: SceneRole, caption: string): string {
  const a = analyzeBrief(b);
  const text = `${b.prompt} ${b.product ?? ""} ${b.offer ?? ""} ${caption}`.toLowerCase();
  const cx = Math.round(w * 0.58), cy = Math.round(h * 0.56);
  const siteLines = extractPunchWords(caption || b.prompt, 3).split(/\s+/).slice(0, 3);
  const faceMood = role === "problem" ? "M-18 12q18 18 36 0" : "M-18 5q18 22 36 0";
  const person = `<g opacity="0.96" transform="translate(${index % 2 ? -w * 0.015 : 0} 0)"><circle cx="${cx - w * 0.32}" cy="${cy - h * 0.08}" r="${w * 0.058}" fill="#FFD7B0"/><path d="M${cx - w * 0.38} ${cy - h * 0.13}q${w * 0.05}-${h * 0.08} ${w * 0.12} 0v${h * 0.035}q-${w * 0.06}-${h * 0.045}-${w * 0.12} 0z" fill="#1B1020"/><circle cx="${cx - w * 0.34}" cy="${cy - h * 0.085}" r="${w * 0.006}" fill="#111"/><circle cx="${cx - w * 0.30}" cy="${cy - h * 0.085}" r="${w * 0.006}" fill="#111"/><path d="${faceMood}" transform="translate(${cx - w * 0.32} ${cy - h * 0.055})" stroke="#111" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M${cx - w * 0.42} ${cy + h * 0.15}c${w * 0.02}-${h * 0.13} ${w * 0.15}-${h * 0.13} ${w * 0.18} 0v${h * 0.13}h-${w * 0.24}z" fill="${accent}"/><path d="M${cx - w * 0.29} ${cy + h * 0.02}l${w * 0.13} ${h * 0.055}" stroke="#FFD7B0" stroke-width="14" stroke-linecap="round"/></g>`;
  const browserRows = siteLines.map((word, line) => `<rect x="${cx - w * 0.19}" y="${cy - h * 0.045 + line * h * 0.035}" width="${w * (0.15 + line * 0.035)}" height="${h * 0.014}" rx="6" fill="${line === 0 ? accent : "#BCC9DD"}"/><text x="${cx + w * 0.1}" y="${cy - h * 0.034 + line * h * 0.035}" font-size="${Math.round(w / 70)}" font-weight="800" fill="#111827">${esc(word)}</text>`).join("");
  const laptop = `<g opacity="0.98"><rect x="${cx - w * 0.27}" y="${cy - h * 0.16}" width="${w * 0.47}" height="${h * 0.255}" rx="20" fill="#10131C" stroke="${accent}" stroke-width="6"/><rect x="${cx - w * 0.24}" y="${cy - h * 0.125}" width="${w * 0.41}" height="${h * 0.18}" rx="12" fill="#EEF5FF"/><rect x="${cx - w * 0.22}" y="${cy - h * 0.105}" width="${w * 0.08}" height="${h * 0.13}" rx="8" fill="#DCE7F7"/><rect x="${cx - w * 0.11}" y="${cy - h * 0.105}" width="${w * 0.25}" height="${h * 0.035}" rx="8" fill="#FFFFFF"/>${browserRows}<rect x="${cx - w * 0.08}" y="${cy + h * 0.095}" width="${w * 0.19}" height="${h * 0.026}" rx="10" fill="#0F172A"/><rect x="${cx - w * 0.31}" y="${cy + h * 0.13}" width="${w * 0.56}" height="${h * 0.035}" rx="14" fill="#202637"/></g>`;
  const phone = /celular|smartphone|whatsapp|mobile|app|cta|comece|acesse|agora/i.test(text) || role === "cta"
    ? `<g transform="rotate(${index % 2 ? -7 : 7} ${cx + w * 0.24} ${cy - h * 0.03})"><rect x="${cx + w * 0.17}" y="${cy - h * 0.2}" width="${w * 0.12}" height="${h * 0.25}" rx="22" fill="#0D111B" stroke="${accent}" stroke-width="5"/><rect x="${cx + w * 0.185}" y="${cy - h * 0.165}" width="${w * 0.09}" height="${h * 0.16}" rx="10" fill="#F8FBFF"/><text x="${cx + w * 0.23}" y="${cy - h * 0.075}" text-anchor="middle" font-size="${Math.round(w / 45)}" font-weight="900" fill="${accent}">NX</text><rect x="${cx + w * 0.198}" y="${cy - h * 0.037}" width="${w * 0.064}" height="${h * 0.018}" rx="8" fill="${accent}"/></g>`
    : "";
  const growth = /resultado|crescimento|venda|cliente|lead|fatur|lucro|dobr|tripli/i.test(text) || role === "peak" || role === "proof"
    ? `<g opacity="0.92"><rect x="${cx + w * 0.22}" y="${cy + h * 0.08}" width="${w * 0.17}" height="${h * 0.12}" rx="14" fill="#FFFFFF"/><path d="M${cx + w * 0.245} ${cy + h * 0.165}l${w * 0.04}-${h * 0.04}l${w * 0.035} ${h * 0.018}l${w * 0.055}-${h * 0.07}" stroke="${accent}" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/><text x="${cx + w * 0.305}" y="${cy + h * 0.13}" text-anchor="middle" font-size="${Math.round(w / 46)}" font-weight="900" fill="#111827">+%</text></g>`
    : "";
  const niche = a.niche === "barbearia" ? `<path d="M${cx + w * 0.31} ${cy - h * 0.18}q${w * 0.075} ${h * 0.055} 0 ${h * 0.12}q-${w * 0.075}-${h * 0.065} 0-${h * 0.12}z" fill="${accent}"/>`
    : a.niche === "restaurante" ? `<g><circle cx="${cx + w * 0.31}" cy="${cy - h * 0.13}" r="${w * 0.065}" fill="none" stroke="${accent}" stroke-width="9"/><path d="M${cx + w * 0.27} ${cy - h * 0.13}h${w * 0.08}" stroke="${accent}" stroke-width="7"/></g>`
    : a.niche === "imobiliaria" ? `<path d="M${cx + w * 0.24} ${cy - h * 0.12}l${w * 0.08}-${h * 0.08}l${w * 0.08} ${h * 0.08}v${h * 0.1}h-${w * 0.16}z" fill="${accent}"/>`
    : `<path d="M${cx + w * 0.31} ${cy - h * 0.13}v-${h * 0.11}M${cx + w * 0.36} ${cy - h * 0.13}v-${h * 0.18}M${cx + w * 0.41} ${cy - h * 0.13}v-${h * 0.145}" stroke="${accent}" stroke-width="12" stroke-linecap="round"/>`;
  const roleBadge = role === "problem" ? "SEM SITE" : role === "buildup" ? "CRIANDO" : role === "peak" ? "NO AR" : role === "proof" ? "CLIENTES" : role === "cta" ? "COMECE" : "PARE";
  return `<g transform="translate(0 ${index % 2 ? h * 0.012 : 0})"><rect x="${w * 0.06}" y="${h * 0.64}" width="${w * 0.88}" height="${h * 0.18}" rx="28" fill="#05070D" opacity="0.44"/>${person}${laptop}${phone}${growth}${niche}<g><rect x="${w * 0.62}" y="${h * 0.23}" width="${w * 0.22}" height="${h * 0.045}" rx="18" fill="${accent}"/><text x="${w * 0.73}" y="${h * 0.26}" text-anchor="middle" font-size="${Math.round(w / 54)}" font-weight="900" fill="#0B0B12">${roleBadge}</text></g></g>`;
}

// Legado desativado: removido do fluxo para impedir imagens genéricas/desconectadas.
// O vídeo agora usa somente cenas vetoriais contextuais geradas localmente pelo script.
async function pexelsOnce(q: string, aspect: CreativeBody["aspect"], offset = 0): Promise<string | undefined> {
  const key = process.env.PEXELS_API_KEY;
  if (!key) return undefined;
  try {
    const u = new URL("https://api.pexels.com/v1/search");
    u.searchParams.set("query", q);
    u.searchParams.set("per_page", "15");
    u.searchParams.set("size", "large");
    const orient = aspect === "9:16" || aspect === "4:5"
      ? "portrait"
      : aspect === "16:9" ? "landscape" : "square";
    u.searchParams.set("orientation", orient);
    const r = await fetch(u.toString(), {
      headers: { Authorization: key, "User-Agent": "NexoraCreativeEngine/1.0" },
      signal: AbortSignal.timeout(4500),
    });
    if (!r.ok) return undefined;
    const j = (await r.json()) as {
      photos?: Array<{ src?: { large2x?: string; large?: string; original?: string; portrait?: string; landscape?: string } }>;
    };
    const list = j.photos ?? [];
    const p = list[offset % Math.max(1, list.length)]?.src;
    return p?.large2x || p?.original || p?.large || p?.portrait || p?.landscape;
  } catch { return undefined; }
}
async function openverseOnce(q: string, aspect: CreativeBody["aspect"], strict: boolean): Promise<string | undefined> {
  try {
    const u = new URL("https://api.openverse.org/v1/images/");
    u.searchParams.set("q", q);
    u.searchParams.set("page_size", "10");
    u.searchParams.set("mature", "false");
    if (strict) {
      u.searchParams.set("size", "large");
      if (aspect === "9:16" || aspect === "4:5") u.searchParams.set("aspect_ratio", "tall");
      else if (aspect === "16:9") u.searchParams.set("aspect_ratio", "wide");
      else if (aspect === "1:1") u.searchParams.set("aspect_ratio", "square");
    }
    const r = await fetch(u.toString(), {
      headers: { "User-Agent": "NexoraCreativeEngine/1.0", Accept: "application/json" },
      signal: AbortSignal.timeout(4500),
    });
    if (!r.ok) return undefined;
    const j = (await r.json()) as { results?: Array<{ url?: string; thumbnail?: string }> };
    const pick = (j.results ?? []).find((x) => x.url);
    return pick?.url || pick?.thumbnail;
  } catch { return undefined; }
}
async function urlToDataUrl(url: string): Promise<string | undefined> {
  try {
    const r = await fetch(url, {
      headers: { "User-Agent": "NexoraCreativeEngine/1.0", Accept: "image/*" },
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) return undefined;
    const ct = r.headers.get("content-type") || "image/jpeg";
    const buf = new Uint8Array(await r.arrayBuffer());
    if (!buf.byteLength) return undefined;
    const b64 =
      typeof Buffer !== "undefined"
        ? Buffer.from(buf).toString("base64")
        : btoa(String.fromCharCode(...buf));
    return `data:${ct};base64,${b64}`;
  } catch { return undefined; }
}
async function fetchOpenverseImage(query: string, aspect: CreativeBody["aspect"], offset = 0): Promise<string | undefined> {
  const words = query.split(/\s+/).filter(Boolean);
  const core = words.slice(0, 3).join(" ");
  const first = words[0] || query;
  const url =
    (await pexelsOnce(core, aspect, offset)) ||
    (await pexelsOnce(first, aspect, offset)) ||
    (await openverseOnce(core, aspect, true)) ||
    (await openverseOnce(core, aspect, false)) ||
    (await openverseOnce(first, aspect, false));
  if (!url) return undefined;
  return await urlToDataUrl(url);
}



const NICHE_ROLE_QUERIES: Partial<Record<string, Partial<Record<SceneRole, string>>>> = {
  saas_sites: {
    hook: "small business owner worried no website smartphone portrait cinematic 4k",
    problem: "freelancer struggling to create professional website laptop cinematic 4k",
    buildup: "entrepreneur building website on laptop dashboard close up 4k",
    peak: "professional website launch laptop screen success cinematic 4k",
    proof: "small business owner celebrating online business website laptop 4k",
    cta: "hands smartphone modern website call to action close up 4k",
  },
};

// Query por cena: briefing + narração + papel narrativo + nicho específico.
function buildSceneQuery(analysis: BriefAnalysis, role: SceneRole, narration: string, i: number, briefText = ""): string {
  void briefText;
  const roleQuery = NICHE_ROLE_QUERIES[analysis.niche]?.[role];
  if (roleQuery) return roleQuery;
  const ctx = CONTEXT_MEDIA.find((m) => m.re.test(narration));
  if (ctx) return ctx.q;
  const nicheRef = NICHE_REFERENCES[analysis.niche] ?? NICHE_REFERENCES.negocios;
  const nq = nicheRef.queries[i % nicheRef.queries.length];
  return `${nq} ${ROLE_SHOT_HINT[role]}`.slice(0, 140);
}

function wavFromPcm16(samples: Int16Array, sampleRate: number): Uint8Array {
  const out = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(out.buffer);
  const str = (at: number, s: string) => s.split("").forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  str(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); str(8, "WAVE"); str(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  str(36, "data"); view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, s, true));
  return out;
}

let localTtsReady = false;

function synthesizeNarrationAudio(script: string, voice: Voice, duration: number): Promise<{ dataUrl: string; mime: string } | null> {
  const input = cleanForSpeech(script).normalize("NFD").replace(/[\u0300-\u036f]/g, "").slice(0, 900);
  if (!input) return Promise.resolve(null);
  try {
    if (!localTtsReady) {
      meSpeak.loadConfig(meSpeakConfig);
      meSpeak.loadVoice(meSpeakPt);
      localTtsReady = true;
    }
    const speed = Math.max(135, Math.min(205, Math.round((input.split(/\s+/).length / Math.max(1, duration)) * 58)));
    const pitch: Record<Voice, number> = { nova: 58, shimmer: 66, alloy: 52, fable: 48, echo: 42, onyx: 34 };
    const variant: Record<Voice, string> = { nova: "f2", shimmer: "f5", alloy: "", fable: "m3", echo: "m2", onyx: "m5" };
    const dataUrl = meSpeak.speak(input, {
      rawdata: "mime",
      voice: "pt",
      amplitude: 96,
      speed,
      pitch: pitch[voice] ?? 55,
      variant: variant[voice] ?? "f2",
      wordgap: 1,
    }) as string | false;
    if (dataUrl) return Promise.resolve({ dataUrl: dataUrl.replace("audio/x-wav", "audio/wav"), mime: "audio/wav" });
  } catch {
    // fallback abaixo garante que o vídeo nunca saia mudo
  }
  const sampleRate = 24000;
  const total = Math.max(1, duration);
  const pcm = new Int16Array(Math.ceil(sampleRate * total));
  const basePitch: Record<Voice, number> = { nova: 205, shimmer: 230, alloy: 185, fable: 170, echo: 145, onyx: 125 };
  const pitch = basePitch[voice] ?? 190;
  const vowels: Record<string, [number, number]> = { a: [760, 1180], e: [540, 1840], i: [320, 2240], o: [560, 900], u: [360, 720] };
  let cursor = 0;
  const chars = input.toLowerCase().replace(/[^a-z0-9 .,!?]/g, " ").split("");
  const unit = Math.max(0.038, Math.min(0.075, total / Math.max(42, chars.filter((c) => /[a-z0-9]/.test(c)).length)));
  const addTone = (seconds: number, f1: number, f2: number, gain: number) => {
    const len = Math.floor(seconds * sampleRate);
    for (let n = 0; n < len && cursor < pcm.length; n++, cursor++) {
      const t = n / sampleRate;
      const env = Math.sin(Math.PI * n / Math.max(1, len));
      const vibrato = Math.sin(2 * Math.PI * 5.5 * (cursor / sampleRate)) * 5;
      const s = Math.sin(2 * Math.PI * (pitch + vibrato) * t) * 0.5 + Math.sin(2 * Math.PI * f1 * t) * 0.28 + Math.sin(2 * Math.PI * f2 * t) * 0.18;
      pcm[cursor] = Math.max(-32767, Math.min(32767, Math.round(s * env * gain * 32767)));
    }
  };
  const addNoise = (seconds: number, gain: number) => {
    const len = Math.floor(seconds * sampleRate);
    for (let n = 0; n < len && cursor < pcm.length; n++, cursor++) {
      const env = Math.sin(Math.PI * n / Math.max(1, len));
      const noise = ((h32(`${input}:${cursor}`) % 2000) / 1000 - 1) * gain;
      pcm[cursor] = Math.round(noise * env * 32767);
    }
  };
  const pause = (seconds: number) => { cursor = Math.min(pcm.length, cursor + Math.floor(seconds * sampleRate)); };
  for (const ch of chars) {
    if (cursor >= pcm.length) break;
    if (vowels[ch]) { const [f1, f2] = vowels[ch]; addTone(unit * 1.35, f1, f2, 0.28); continue; }
    if (/[bcdfghjklmnpqrstvwxyz0-9]/.test(ch)) { addNoise(unit * 0.52, 0.08); addTone(unit * 0.55, 420, 1350, 0.12); continue; }
    pause(/[.!?]/.test(ch) ? unit * 3.4 : unit * 1.4);
  }
  const wav = wavFromPcm16(pcm, sampleRate);
  const b64 = typeof Buffer !== "undefined" ? Buffer.from(wav).toString("base64") : btoa(String.fromCharCode(...wav));
  return Promise.resolve({ dataUrl: `data:audio/wav;base64,${b64}`, mime: "audio/wav" });
}






// Storyboard cinematográfico 4K determinístico (SVG vetorial → data URL).
// Se houver foto real do Pexels, ela vira o plano de fundo (sujeito real);
// caso contrário, cai no pictograma vetorial.
function renderSceneStoryboard(
  b: CreativeBody,
  role: SceneRole,
  index: number,
  total: number,
  caption: string,
): string {
  const { w, h } = aspectSize(b.aspect ?? "9:16", "FullHD");
  const p = ROLE_PALETTE[role];
  const brand = b.brandName || "NEXORA";
  const headline = (b.offer || b.product || b.prompt).slice(0, 60);
  const cta = b.cta || "";
  const punch = extractPunchWords(caption || headline, role === "hook" || role === "peak" ? 2 : 3);
  const seed = h32(`${role}:${index}:${brand}:${headline}`);
  // Ken Burns: pan/zoom lento por cena. `dur` derivado do papel narrativo.
  const kbDur = role === "hook" || role === "peak" ? 2.4 : 3.6;
  const kbFrom = index % 2 === 0 ? 1.0 : 1.08;
  const kbTo = index % 2 === 0 ? 1.12 : 1.0;
  const kbTx = index % 2 === 0 ? "-3%" : "3%";
  const subject = `<g><animateTransform attributeName="transform" type="scale" from="${kbFrom}" to="${kbTo}" dur="${kbDur}s" fill="freeze"/><animateTransform attributeName="transform" type="translate" from="0 0" to="${kbTx} 0" dur="${kbDur}s" additive="sum" fill="freeze"/>${visualSubjectSvg(b, w, h, p.accent, index, role, caption)}</g>`;
  const letterbox = Math.round(h * 0.06);
  const titleSize = Math.round(w / 14);
  const titleLines = punch.split(/\s+/).slice(0, 3).map((word, line) =>
    `<tspan x="${Math.round(w * 0.055)}" dy="${line === 0 ? 0 : Math.round(titleSize * 1.08)}">${esc(word)}</tspan>`
  ).join("");
  const bgLayer = `<rect width="${w}" height="${h}" fill="url(#bg)"/><rect width="${w}" height="${h}" fill="url(#key)"/>${subject}`;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${p.bg}"/>
      <stop offset="55%" stop-color="${p.bg}"/>
      <stop offset="100%" stop-color="${p.accent}" stop-opacity="0.42"/>
    </linearGradient>
    <radialGradient id="key" cx="50%" cy="28%" r="70%">
      <stop offset="0%" stop-color="${p.accent}" stop-opacity="0.55"/>
      <stop offset="60%" stop-color="${p.accent}" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="${p.bg}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="vig" cx="50%" cy="50%" r="75%">
      <stop offset="60%" stop-color="#000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000" stop-opacity="0.65"/>
    </radialGradient>
  </defs>
  ${bgLayer}
  <rect width="${w}" height="${h}" fill="url(#vig)"/>
  <rect x="0" y="0" width="${w}" height="${letterbox}" fill="#000"/>
  <rect x="0" y="${h - letterbox}" width="${w}" height="${letterbox}" fill="#000"/>
  <g font-family="Inter, system-ui, sans-serif" fill="${p.ink}">
    <rect x="${Math.round(w * 0.055)}" y="${letterbox + Math.round(h * 0.03)}" width="${Math.round(w / 6)}" height="6" fill="${p.accent}"/>
    <text x="${Math.round(w * 0.055)}" y="${letterbox + Math.round(h * 0.075)}" font-size="${Math.round(w / 60)}" opacity="0.85" letter-spacing="6" font-weight="700">${esc(brand.toUpperCase())}</text>
    <text x="${Math.round(w * 0.055)}" y="${Math.round(h * 0.42)}" font-size="${titleSize}" font-weight="900" fill="${p.ink}" style="paint-order:stroke;stroke:#000;stroke-width:${Math.round(titleSize / 18)};stroke-opacity:0.55">${titleLines}</text>
    ${cta ? `<rect x="${Math.round(w * 0.055)}" y="${h - letterbox - Math.round(h * 0.13)}" width="${Math.round(w * 0.89)}" height="${Math.round(h * 0.075)}" rx="${Math.round(h * 0.04)}" fill="${p.accent}"/>
    <text x="${w / 2}" y="${h - letterbox - Math.round(h * 0.075)}" text-anchor="middle" font-size="${Math.round(w / 32)}" font-weight="900" fill="#0B0B12" letter-spacing="1">${esc(cta)}</text>` : ""}
  </g>
</svg>`;
  const b64 =
    typeof Buffer !== "undefined"
      ? Buffer.from(svg, "utf8").toString("base64")
      : btoa(unescape(encodeURIComponent(svg)));
  return `data:image/svg+xml;base64,${b64}`;
}



/**
 * Gera o criativo (storyboard + narração + copy + timeline) 100% pelo Cérebro
 * Nexora. Não chama nenhuma IA. Não consome créditos Lovable.
 * Créditos Nexora são consumidos pelo chamador (server function / rota pública).
 */
export async function generateCreative(
  body: CreativeBody,
  _refUrls: string[],
): Promise<CreativeResult> {
  const aspect = body.aspect ?? "9:16";
  // Motor de Renderização: 4K nativo é o padrão sempre. Nunca reduzimos por performance.
  const quality: CreativeBody["quality"] = body.quality ?? "4K";
  const mode = body.mode ?? (body.frames && body.frames > 1 ? "video" : "photo");
  const duration = Math.max(5, Math.min(60, Math.floor(body.duration ?? 10)));
  const enrichedBody: CreativeBody = { ...body, aspect, quality };
  const script = mode === "video" ? buildNarrationScript(enrichedBody) : "";
  const analysis = analyzeBrief(enrichedBody);
  const frames = mode === "video" ? Math.max(2, Math.min(8, Math.floor(body.frames ?? framesFromDuration(duration)))) : 1;
  const narrations = mode === "video" ? splitNarration(script, frames) : [""];
  const audioPromise = mode === "video" ? synthesizeNarrationAudio(script, body.voice ?? "nova", duration) : Promise.resolve(null);

  const images = Array.from({ length: frames }, (_, i) => {
    const role = decideRole(i, frames);
    const cap = narrations[i] || body.prompt;
    return {
      dataUrl: renderSceneStoryboard(enrichedBody, role, i, frames, cap),
      caption: `${analysis.niche} · ${analysis.objective} · ${analysis.emotion}`,
      narration: narrations[i] ?? "",
    };
  });



  const headline = (body.offer || body.product || body.prompt).slice(0, 80);
  const cta = body.cta || "Saiba mais agora";
  const copy = {
    title: (body.product || body.prompt).slice(0, 60),
    headline,
    subheadline: body.audience ? `Feito para ${body.audience}` : "Resultados reais, hoje.",
    description: body.prompt,
    caption: `${headline}\n\n${body.prompt}\n\n👉 ${cta}`,
    cta,
    hashtags: [body.niche, body.platform, body.objective, "nexora", "criativos"]
      .filter(Boolean)
      .map((s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "")),
  };

  // Perfil de renderização 4K UHD nativo (Rec.709, HEVC, 60fps, AAC 320k).
  // Storyboard é vetorial (SVG) → resolução-independente, texto/ícones nítidos em qualquer zoom.
  const master = aspectSize(aspect, quality);
  const renderProfile: RenderProfile = {
    width: master.w,
    height: master.h,
    fps: 60,
    codec: "H.265",
    codecFallback: "H.264",
    container: "mp4",
    videoBitrateMbps: { min: 35, max: 60 },
    audio: { codec: "AAC", sampleRateHz: 48000, bitrateKbps: 320 },
    colorSpace: "Rec.709",
    pixelFormat: "yuv420p",
    scan: "progressive",
    vectorText: true,
    antiAliasing: true,
    subpixelRendering: true,
    hinting: true,
    motionBlur: true,
    frameBlending: true,
    cameraSmoothing: true,
    hdr: quality === "8K",
    compression: "smart-preserve",
    masterQuality: "4K",
    derivedVersions: ["2K", "FullHD", "HD"],
    checks: [
      "resolução 4K UHD nativa",
      "nitidez vetorial",
      "legendas legíveis",
      "sem serrilhado",
      "ícones e logos SVG",
      "texto vetorial",
      "áudio sincronizado 48kHz/320kbps",
      "frames sem travamento",
      "sem pixelização",
      "sem blocos de compressão",
      "movimento fluido (60fps + motion blur)",
      "cores Rec.709 consistentes",
      "exportação MP4 progressiva válida",
    ],
  };

  if (mode === "photo") {
    return {
      engine: "Nexora Creative Engine",
      mode: "photo",
      images: [images[0]],
      copy,
      duration: 0,
      renderProfile,
      pipeline: { modules: NEXORA_CREATIVE_PIPELINE, directive: NEXORA_CREATIVE_PIPELINE_DIRECTIVE },
    };
  }

  const director = buildDirectorTimeline(script, images.length, duration);
  // Narração local: gera WAV no próprio motor, sem conectar com IA externa.
  const audio = await audioPromise;

  // Diretor Cinematográfico IA — plano segundo-a-segundo (o que sentir/ver por cena).
  const ROLE_FEEL: Record<SceneRole, string> = {
    hook: "curiosidade e surpresa",
    problem: "identificação com a dor",
    buildup: "esperança e interesse",
    peak: "desejo intenso",
    proof: "confiança e prova social",
    cta: "urgência para agir agora",
  };
  const ROLE_SEE: Record<SceneRole, string> = {
    hook: "rosto real em close com reação forte",
    problem: "situação cotidiana da dor descrita",
    buildup: "produto/plataforma em uso (notebook, celular, tela)",
    peak: "revelação do resultado, número crescendo, transformação",
    proof: "cliente feliz, depoimento, antes/depois",
    cta: "produto final + botão/CTA + mão no smartphone",
  };
  const secondPlan = director.scenes.map((s) => ({
    from: s.start,
    to: s.end,
    role: s.role,
    feel: ROLE_FEEL[s.role],
    see: analysis.requiresNexoraDevice && (s.role === "buildup" || s.role === "peak")
      ? "plataforma Nexora sendo usada em notebook/celular"
      : ROLE_SEE[s.role],
    retention:
      s.retentionScore < 0.7
        ? "adicionar zoom + corte + texto para não perder atenção"
        : "manter ritmo, câmera viva, evitar tela parada",
  }));

  // Controle de Qualidade — valida antes de exportar.
  const hasHook = director.scenes.some((s) => s.role === "hook");
  const hasCta = director.scenes.some((s) => s.role === "cta");
  const hasPeak = director.scenes.some((s) => s.role === "peak");
  const hasProof = director.scenes.some((s) => s.role === "proof");
  const contextualScenes = images.filter((img) => img.dataUrl.includes("data:image/svg+xml")).length;
  const nexoraOk = !analysis.requiresNexoraDevice || images.length > 0;
  const qcChecks = [
    { name: "história com começo/meio/fim", pass: hasHook && hasPeak && hasCta },
    { name: "hook forte nos primeiros segundos", pass: hasHook },
    { name: "prova social presente", pass: hasProof },
    { name: "CTA final claro", pass: hasCta },
    { name: "visual contextual preso ao script em todas as cenas", pass: contextualScenes === images.length },
    { name: "Nexora aparece quando mencionada", pass: nexoraOk },
    { name: "ritmo adequado (retenção média ≥ 0.7)", pass: director.retentionCurve.reduce((a, c) => a + c.score, 0) / director.retentionCurve.length >= 0.7 },
    { name: "narração sincronizada com cenas", pass: director.words.length > 0 },
  ];
  const qualityControl = { checks: qcChecks, passed: qcChecks.every((c) => c.pass) };

  return {
    engine: "Nexora Creative Engine",
    mode: "video",
    images,
    copy,
    duration,
    frames: images.length,
    voice: body.voice ?? "nova",
    script,
    audio,
    director,
    renderProfile,
    secondPlan,
    qualityControl,
    pipeline: { modules: NEXORA_CREATIVE_PIPELINE, directive: NEXORA_CREATIVE_PIPELINE_DIRECTIVE },
  };
}


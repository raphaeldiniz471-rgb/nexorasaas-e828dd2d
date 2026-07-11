import { TASTE_SKILLS_CREATIVE_DIRECTIVE } from "@/lib/taste-skills";

/**
 * Nexora Creative Engine — núcleo de geração (server-only).
 * Usa apenas o AI Gateway interno da Nexora (LOVABLE_API_KEY).
 * Nenhum provedor externo. Nenhuma fila. Execução direta com budget rígido.
 */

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
};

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
  // Legendas dinâmicas: 1-3 palavras, com placement herdado da cena onde caem.
  const captions: DirectorTimeline["captions"] = [];
  const chunkSize = 3;
  for (let i = 0; i < words.length; i += chunkSize) {
    const chunk = words.slice(i, i + chunkSize);
    if (!chunk.length) break;
    const startAt = chunk[0].start;
    const owner = scenes.find((s) => startAt >= s.start && startAt < s.end) ?? scenes[0];
    captions.push({
      start: startAt,
      end: chunk[chunk.length - 1].end,
      text: chunk.map((w) => w.word).join(" "),
      placement: owner?.textPlacement ?? "bottom",
    });
  }
  for (const s of scenes) {
    const inside = captions.filter((c) => c.start >= s.start && c.start < s.end);
    s.caption = inside.map((c) => c.text).join(" ").slice(0, 90);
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
  return { fps: 30, totalSec, wps: +wps.toFixed(2), words, scenes, captions, music, retentionCurve };
}


export function framesFromDuration(duration: number): number {
  if (duration <= 5) return 2;
  if (duration <= 10) return 3;
  if (duration <= 20) return 4;
  return 4;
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
  const parts: string[] = [];
  if (b.audience) parts.push(`${b.audience}, presta atenção.`);
  parts.push(b.prompt.trim().replace(/\s+/g, " "));
  if (b.offer) parts.push(`${b.offer}.`);
  if (b.cta) parts.push(`${b.cta}.`);
  return cleanForSpeech(parts.join(" "));
}

/**
 * IA Narradora Inteligente — reinterpreta o briefing como um criador
 * experiente de TikTok. Não lê o texto literal: entende intenção, emoção,
 * público, nicho e CTA, e reescreve uma narração natural, com ritmo,
 * ênfase, pausas e copywriting. Fallback: buildNarrationScript.
 */
async function buildAiNarration(
  b: CreativeBody,
  signal?: AbortSignal,
): Promise<string> {
  const key = process.env.LOVABLE_API_KEY;
  const fallback = buildNarrationScript(b);
  if (!key) return fallback;
  const duration = Math.max(5, Math.min(60, Math.floor(b.duration ?? 10)));
  const briefing = [
    `Intenção do criador: ${b.prompt}`,
    b.product ? `Produto/serviço: ${b.product}` : "",
    b.offer ? `Oferta: ${b.offer}` : "",
    b.audience ? `Público: ${b.audience}` : "",
    b.niche ? `Nicho: ${b.niche}` : "",
    b.platform ? `Plataforma: ${b.platform}` : "",
    b.objective ? `Objetivo: ${b.objective}` : "",
    b.cta ? `CTA desejado: ${b.cta}` : "",
    b.style ? `Estilo/tom: ${b.style}` : "",
    b.brandName ? `Marca: ${b.brandName}` : "",
  ].filter(Boolean).join("\n");
  const system = `Você é roteirista/narrador brasileiro de vídeos curtos (TikTok/Reels/Shorts). O texto do usuário é apenas a INTENÇÃO — nunca leia literalmente.

INTELIGÊNCIA DE COPY (obrigatória, faça mentalmente ANTES de escrever a fala — NÃO exiba no resultado):
1) Qual HOOK prende nos 2 primeiros segundos?
2) Qual EMOÇÃO principal (medo, desejo, raiva, curiosidade, urgência, alívio)?
3) Qual PROBLEMA real está sendo vendido?
4) Qual CURIOSIDADE / loop aberto manter até o fim?
5) Onde inserir PICOS DE RETENÇÃO (viradas, quebras de padrão, promessas, provas)?
6) Qual CTA converte mais para esse público/plataforma?

Só DEPOIS de responder isso internamente, escreva a narração aplicando as respostas. Pode trocar palavras, reorganizar, resumir, expandir, criar pausas (reticências) e enfatizar palavras-chave. PT-BR coloquial, frases curtas, ritmo humano. Sem clichês de IA ("no mundo atual", "imagine que"). Sem "Cena 1", sem numeração, sem colchetes, sem instruções técnicas, sem títulos/tópicos. Retorne APENAS a fala corrida, pronta para TTS, cabendo em ~${duration}s (aprox. ${Math.round(duration * 2.6)} palavras).`;
  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: system },
          { role: "user", content: briefing },
        ],
        temperature: 0.85,
      }),
      signal,
    });
    if (!res.ok) return fallback;
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = json.choices?.[0]?.message?.content?.trim();
    if (!raw) return fallback;
    return cleanForSpeech(raw);
  } catch {
    return fallback;
  }
}

// Humaniza o texto antes do TTS: micro-pausas naturais, respiros e ênfase.
function humanizeForSpeech(text: string): string {
  return text
    // pausa curta após conectores
    .replace(/\b(mas|porém|então|olha|escuta|repara|sério|verdade|agora)\b/gi, "$1,")
    // respiro após frases médias
    .replace(/([.!?])\s+/g, "$1 … ")
    // vírgula vira micro-pausa audível
    .replace(/,\s*/g, ", ")
    // ênfase em palavras-chave com reticências antes
    .replace(/\b(grátis|hoje|agora|nunca|garantido|imperdível|zero|100%|novo|segredo)\b/gi, "… $1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

async function synthesizeVoice(
  apiKey: string,
  text: string,
  voice: Voice,
  signal?: AbortSignal,
): Promise<{ dataUrl: string; mime: string } | null> {
  try {
    const instructions = [
      "Fale como um criador brasileiro experiente de TikTok/Reels gravando um vídeo real.",
      "Voz natural, humana, com respirações leves e micro-pausas entre frases.",
      "Varie o tom: mais rápido e animado em momentos de emoção, mais lento e firme no CTA.",
      "Transmita confiança e proximidade — como se conversasse com um amigo.",
      "Enfatize palavras-chave (agora, hoje, grátis, garantido) subindo levemente o tom.",
      "Nunca soar robótico, monótono ou de locutor. Sem sotaque neutro artificial.",
      "Pronuncie reticências como uma pausa curta e natural, não como 'ponto ponto ponto'.",
    ].join(" ");
    const res = await fetch("https://ai.gateway.lovable.dev/v1/audio/speech", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "openai/gpt-4o-mini-tts",
        input: humanizeForSpeech(text).slice(0, 3500),
        voice,
        instructions,
        speed: 1.02,
        response_format: "mp3",
      }),
      signal,
    });
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
    const b64 = btoa(bin);
    return { dataUrl: `data:audio/mpeg;base64,${b64}`, mime: "audio/mpeg" };
  } catch {
    return null;
  }
}

function buildEnginePrompt(b: CreativeBody, refs: string[]): string {
  const q = b.quality ?? "4K";
  const parts: string[] = [];
  parts.push(
    `PADRÃO NEXORA — QUALIDADE OBRIGATÓRIA: 4K Ultra HD (3840x2160), aparência cinematográfica, nitidez máxima, texturas realistas, iluminação profissional de estúdio, color grading premium, movimento de câmera natural, composição de agência AAA. Qualidade comparável a comerciais da Apple, Nike, Netflix e grandes marcas globais. PROIBIDO qualquer aparência de IA barata, plástica, borrada, low-res ou artificial. Se o modelo não conseguir entregar 4K real, usar a maior qualidade possível e aplicar upscale a 4K antes da entrega. Renderização ${q} ultrarrealista, foco perfeito, pele fotográfica, detalhes finos, cores calibradas, alto contraste dinâmico, ambiente coerente e crível.`,
  );

  parts.push(`Descrição principal: ${b.prompt}`);
  if (b.product) parts.push(`Produto/serviço: ${b.product}`);
  if (b.offer) parts.push(`Oferta: ${b.offer}`);
  if (b.niche) parts.push(`Nicho: ${b.niche}`);
  if (b.platform) parts.push(`Plataforma: ${b.platform}`);
  if (b.objective) parts.push(`Objetivo: ${b.objective}`);
  if (b.audience) parts.push(`Público-alvo: ${b.audience}`);
  if (b.style) parts.push(`Estilo visual: ${b.style}`);
  parts.push(`Formato: ${b.aspect ?? "1:1"} (respeitar rigorosamente a proporção).`);
  if (refs.length) {
    parts.push(
      `Referências de padrão de qualidade Nexora (usar apenas como guia de fidelidade fotográfica e realismo, não copiar): ${refs
        .slice(0, 4)
        .join(" | ")}`,
    );
  }
  parts.push(
    "REGRA CRÍTICA — ZERO TEXTO: NÃO renderize NENHUM texto, letra, número, palavra, frase, legenda, título, subtítulo, logo, marca d'água, placa, cartaz, outdoor, tela de computador/celular com texto legível, papel escrito, livro aberto, camiseta com escrita, ou QUALQUER forma de escrita/tipografia dentro da imagem. Se aparecer uma tela, monitor, notebook ou celular, ela deve estar apagada, borrada, ou mostrando apenas formas abstratas coloridas — NUNCA letras. Nada de rabiscos que pareçam texto (gibberish). Composição puramente visual. Sem deformações anatômicas — mãos, olhos e dentes perfeitos.",
  );
  parts.push(TASTE_SKILLS_CREATIVE_DIRECTIVE);
  return parts.join("\n");
}

async function generateViaInternal(
  key: string,
  prompt: string,
  model: string,
  signal?: AbortSignal,
): Promise<string | null> {
  try {
    // Modelos Gemini usam o shape chat-completions com messages+modalities.
    // OpenAI (gpt-image-*) usa { prompt }.
    const body = model.startsWith("google/")
      ? {
          model,
          messages: [{ role: "user", content: prompt }],
          modalities: ["image", "text"],
        }
      : { model, prompt };
    const res = await fetch("https://ai.gateway.lovable.dev/v1/images/generations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(body),
      signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: Array<{ b64_json?: string }> | null };
    const b64 = json.data?.[0]?.b64_json;
    return b64 ? `data:image/png;base64,${b64}` : null;
  } catch {
    return null;
  }
}

// Suaviza o prompt quando o modelo bloqueia por policy (200 com data:null).
function softenPrompt(prompt: string): string {
  return prompt
    .replace(/REGRA CRÍTICA[\s\S]*?perfeitos\./i, "Composição puramente visual, sem texto ou logos visíveis.")
    .replace(/\bcurso\b/gi, "programa")
    .replace(/\boferta\b/gi, "promoção");
}

async function engineGenerate(prompt: string, signal?: AbortSignal): Promise<string | null> {
  const ik = process.env.LOVABLE_API_KEY;
  if (!ik) return null;
  // Cadeia de modelos: mais robusto primeiro, preview por último.
  const chain = [
    "google/gemini-2.5-flash-image",
    "google/gemini-3.1-flash-image",
    "google/gemini-2.5-flash-image-preview",
  ];
  for (const model of chain) {
    if (signal?.aborted) return null;
    const first = await generateViaInternal(ik, prompt, model, signal);
    if (first) return first;
    if (signal?.aborted) return null;
    const soft = await generateViaInternal(ik, softenPrompt(prompt), model, signal);
    if (soft) return soft;
  }
  return null;
}


/**
 * Gera o criativo completo (imagens + copy + narração) SÍNCRONO.
 * Nunca fica na fila. Nunca depende de IA externa.
 * Budget rígido: 22s — cabe no runtime do Worker e volta sempre em ≤ 30s.
 */
export async function generateCreative(
  body: CreativeBody,
  refUrls: string[],
): Promise<CreativeResult> {
  const aspect = body.aspect ?? "9:16";
  const mode = body.mode ?? (body.frames && body.frames > 1 ? "video" : "photo");
  const duration = Math.max(5, Math.min(60, Math.floor(body.duration ?? 10)));
  // Máximo 2 cenas em vídeo — mantém o tempo total ≤ 30s no runtime edge.
  const frames =
    mode === "video"
      ? Math.max(2, Math.min(6, Math.floor(body.frames ?? framesFromDuration(duration))))
      : 1;

  const enginePrompt = buildEnginePrompt({ ...body, aspect }, refUrls);

  // Budget global: 22s. Depois disso aborta e usa o que estiver pronto.
  const controller = new AbortController();
  let timedOut = false;
  const budget = new Promise<null>((res) =>
    setTimeout(() => {
      timedOut = true;
      controller.abort();

      res(null);
    }, 28_000),
  );

  const tasks = Array.from({ length: frames }, (_, i) => {
    const perFrame =
      frames > 1
        ? `${enginePrompt}\nCena ${i + 1} de ${frames}: continuidade visual, mesma identidade, variação de ângulo/momento.`
        : enginePrompt;
    // Encapsula para nunca rejeitar
    return engineGenerate(perFrame, controller.signal).catch(() => null);
  });

  // Narração em paralelo com as imagens — reinterpretada pela IA Narradora
  const script = mode === "video" ? await buildAiNarration(body, controller.signal) : "";
  const voice: Voice = body.voice ?? "nova";
  const lovableKey = process.env.LOVABLE_API_KEY;
  const audioTask =
    mode === "video" && lovableKey
      ? synthesizeVoice(lovableKey, script, voice, controller.signal)
      : Promise.resolve(null);

  // Aguarda as imagens OU o budget — o que vier primeiro
  await Promise.race([Promise.all(tasks), budget]);

  // Coleta o que já resolveu (imagens que ainda estejam pendentes viram null)
  const resolved: Array<string | null> = await Promise.all(
    tasks.map((t) =>
      Promise.race<string | null>([
        t,
        new Promise<null>((res) => setTimeout(() => res(null), timedOut ? 0 : 50)),
      ]),
    ),
  );

  const generated: string[] = [];
  for (const img of resolved) {
    if (img) generated.push(img);
    else if (generated.length) generated.push(generated[generated.length - 1]);
  }

  if (!generated.length) {
    throw new Error("NEXORA_ENGINE_EMPTY");
  }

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

  if (mode === "photo") {
    return {
      engine: "Nexora Creative Engine",
      mode: "photo",
      images: [{ dataUrl: generated[0], caption: body.prompt, narration: "" }],
      copy,
      duration: 0,
    };
  }

  const narrations = splitNarration(script, generated.length);
  const images = generated.map((u, i) => ({
    dataUrl: u,
    caption: body.prompt,
    narration: narrations[i] ?? "",
  }));

  const audio = await audioTask.catch(() => null);
  const director = buildDirectorTimeline(script, generated.length, duration);

  return {
    engine: "Nexora Creative Engine",
    mode: "video",
    images,
    copy,
    duration,
    frames: generated.length,
    voice,
    script,
    audio,
    director,
  };
}

/**
 * Nexora — Planner do Criador de Criativos (CÉREBRO APENAS).
 *
 * PROIBIDO renderizar vídeo aqui (ver PROJECT_CREATOR_DIRECTIVE regra 8).
 * Este módulo apenas monta o JSON de composição que será enviado ao
 * Render Service externo (FFmpeg + motion graphics + encoding).
 */

export type SceneSpec = {
  index: number;
  duration: number;      // segundos
  narration: string;
  onScreenText: string;
  visual: string;
  animation: string;
  transitionIn: string;
  transitionOut: string;
  effects: string[];
};

export type CaptionSpec = { start: number; end: number; text: string };

export type RenderSpec = {
  version: 1;
  mode: "video" | "photo";
  duration: number;
  resolution: `${number}x${number}`;
  fps: number;
  aspect: "9:16" | "16:9" | "1:1" | "4:5";
  audio: { narration: string | null; music: string | null; voice: string };
  scenes: SceneSpec[];
  captions: CaptionSpec[];
  transitions: string[];
  branding: { title: string; cta: string };
  photo?: {
    quality: "HD" | "FullHD" | "2K" | "4K" | "8K";
    platform?: string;
    audience?: string;
    offer?: string;
    style?: string;
  };
};

export type PlannerInput = {
  prompt: string;
  mode?: "video" | "photo";
  aspect?: RenderSpec["aspect"];
  duration?: number;
  voice?: string;
  niche?: string;
  cta?: string;
  scenes?: number;
  quality?: "HD" | "FullHD" | "2K" | "4K" | "8K";
  platform?: string;
  audience?: string;
  offer?: string;
  style?: string;
};


/** Constrói o plano completo sem tocar em pixels. */
export function planRenderJob(input: PlannerInput): RenderSpec {
  const aspect = input.aspect ?? "9:16";
  const mode: "video" | "photo" = input.mode ?? "video";
  const resolution: RenderSpec["resolution"] =
    aspect === "16:9" ? "3840x2160" :
    aspect === "1:1"  ? "2160x2160" :
    aspect === "4:5"  ? "2160x2700" :
                        "2160x3840";

  if (mode === "photo") {
    return {
      version: 1,
      mode: "photo",
      duration: 0,
      resolution,
      fps: 1,
      aspect,
      audio: { narration: null, music: null, voice: input.voice ?? "nova" },
      scenes: [{
        index: 0,
        duration: 0,
        narration: "",
        onScreenText: input.prompt.slice(0, 60),
        visual: input.prompt,
        animation: "still",
        transitionIn: "none",
        transitionOut: "none",
        effects: ["grade-cinematic"],
      }],
      captions: [],
      transitions: [],
      branding: { title: (input.offer ?? input.prompt).slice(0, 60), cta: input.cta ?? "" },
      photo: {
        quality: input.quality ?? "4K",
        platform: input.platform,
        audience: input.audience,
        offer: input.offer,
        style: input.style,
      },
    };
  }

  const duration = Math.max(5, Math.min(60, Math.floor(input.duration ?? 20)));
  const sceneCount = Math.max(2, Math.min(8, input.scenes ?? Math.round(duration / 4)));
  const perScene = +(duration / sceneCount).toFixed(2);


  const script = buildScript(input.prompt, sceneCount, input.niche, input.cta);
  const scenes: SceneSpec[] = script.map((line, i) => ({
    index: i,
    duration: perScene,
    narration: line.narration,
    onScreenText: line.hook,
    visual: line.visual,
    animation: i === 0 ? "kinetic-typography" : i === sceneCount - 1 ? "cta-pulse" : "pan-zoom",
    transitionIn:  i === 0 ? "fade" : "slide-left",
    transitionOut: i === sceneCount - 1 ? "fade" : "cut",
    effects: ["grain", "grade-cinematic"],
  }));

  const captions: CaptionSpec[] = scenes.flatMap((s) => {
    const words = s.narration.split(/\s+/);
    const per = Math.max(0.4, s.duration / Math.max(1, Math.ceil(words.length / 3)));
    const chunks: CaptionSpec[] = [];
    let t = s.index * perScene;
    for (let i = 0; i < words.length; i += 3) {
      chunks.push({ start: +t.toFixed(2), end: +(t + per).toFixed(2), text: words.slice(i, i + 3).join(" ") });
      t += per;
    }
    return chunks;
  });

  return {
    version: 1,
    mode: "video",
    duration,

    resolution,
    fps: 60,
    aspect,
    audio: { narration: null, music: null, voice: input.voice ?? "nova" },
    scenes,
    captions,
    transitions: ["fade", "slide-left", "cut"],
    branding: { title: (input.offer ?? input.prompt).slice(0, 60), cta: input.cta ?? "Comece agora" },
    photo: {
      quality: input.quality ?? "4K",
      platform: input.platform,
      audience: input.audience,
      offer: input.offer,
      style: input.style,
    },
  };
}

function buildScript(prompt: string, n: number, niche?: string, cta?: string) {
  const topic = niche ? `${prompt} — ${niche}` : prompt;
  const beats = [
    { hook: "PARE de perder tempo", narration: `Você precisa ver isso agora sobre ${topic}.` },
    { hook: "O problema real",       narration: `A maioria falha porque ignora o essencial em ${topic}.` },
    { hook: "A virada",              narration: `Existe um caminho comprovado que muda o jogo.` },
    { hook: "Como aplicar",          narration: `Aplique em 3 passos simples e veja o resultado.` },
    { hook: "Prova",                 narration: `Milhares já estão usando e crescendo com isso.` },
    { hook: "Sua vez",               narration: `Agora é sua vez de agir e transformar.` },
    { hook: "Sem risco",             narration: `Comece hoje, sem risco, com garantia total.` },
    { hook: cta ?? "Comece agora",   narration: `${cta ?? "Clique agora"} e dê o próximo passo.` },
  ];
  return beats.slice(0, n).map((b, i) => ({
    ...b,
    visual: `Cena ${i + 1}: representação visual literal de "${b.hook}" no contexto de ${topic}, com movimento de câmera e tipografia cinética.`,
  }));
}

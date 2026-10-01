import type { PresentationModel, SlideAsset, SlidePage, SlideTheme } from "./model";

const clean = (value: string) => value.replace(/\s+/g, " ").trim();
const id = (index: number) => `slide_${String(index + 1).padStart(2, "0")}`;

function topicFromRequest(request: string) {
  const topic = request
    .replace(/^.*?\b(apresenta[cç][aã]o|pitch deck)\b(?:\s+de\s+\d+\s+slides?)?\s*(sobre|de|do|da|para)?\s*/i, "")
    .replace(/^.*?\b\d+\s+slides?\b\s*(sobre|de|do|da|para)?\s*/i, "")
    .replace(/\b(com|em)\s+\d+\s+slides?\b.*$/i, "")
    .replace(/[.!?]+$/, "");
  return clean(topic) || "Apresentação Nexora";
}

function requestedCount(request: string) {
  const found = request.match(/\b(\d{1,2})\s+slides?\b/i);
  return Math.min(20, Math.max(5, Number(found?.[1] ?? 8)));
}

function detectTheme(request: string): SlideTheme {
  if (/aula|curso|estudo|ensinar|educa/i.test(request)) return "classroom";
  if (/pitch|startup|investidor|vendas/i.test(request)) return "pitch";
  if (/empresa|negocio|relatorio|resultado/i.test(request)) return "corporate";
  return "editorial";
}

async function encyclopedia(topic: string, preferredLanguage = "pt-BR") {
  const preferred = preferredLanguage.startsWith("pt") ? "pt" : preferredLanguage;
  for (const lang of [...new Set([preferred, "pt", "en"])]) {
    try {
      const url = `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=${encodeURIComponent(topic)}&gsrlimit=1&prop=extracts&explaintext=1&redirects=1`;
      const response = await fetch(url, { headers: { "user-agent": "NexoraSlides/1.0" }, signal: AbortSignal.timeout(7000) });
      if (!response.ok) continue;
      const payload = await response.json() as { query?: { pages?: Record<string, { title?: string; extract?: string }> } };
      const page = Object.values(payload.query?.pages ?? {})[0];
      if (page?.extract && page.extract.length > 180) return { title: page.title ?? topic, text: clean(page.extract) };
    } catch { /* tenta a próxima fonte */ }
  }
  return null;
}

async function images(topic: string, limit: number): Promise<SlideAsset[]> {
  try {
    const query = new URLSearchParams({ q: topic, page_size: String(Math.min(10, limit + 3)), license_type: "commercial", mature: "false" });
    const response = await fetch(`https://api.openverse.org/v1/images/?${query}`, { headers: { "user-agent": "NexoraSlides/1.0" }, signal: AbortSignal.timeout(9000) });
    if (!response.ok) return [];
    const payload = await response.json() as { results?: Array<{ url?: string; title?: string; creator?: string; license?: string; license_version?: string; foreign_landing_url?: string; width?: number; height?: number }> };
    const seen = new Set<string>();
    return (payload.results ?? []).filter((item) => {
      const ratio = Number(item.width ?? 0) / Math.max(1, Number(item.height ?? 1));
      if (!item.url || !/^https:\/\//.test(item.url) || (item.width && item.height && ratio < 1.15) || seen.has(item.url)) return false;
      seen.add(item.url); return true;
    }).slice(0, limit).map((item) => ({
      url: String(item.url), sourceUrl: item.foreign_landing_url || String(item.url), title: item.title || topic,
      author: item.creator || undefined, license: [item.license?.toUpperCase(), item.license_version].filter(Boolean).join(" ") || undefined,
    }));
  } catch { return []; }
}

export async function buildPresentation(request: string, preferredLanguage = "pt-BR"): Promise<PresentationModel> {
  const topic = topicFromRequest(request);
  const count = requestedCount(request);
  const [source, assets] = await Promise.all([encyclopedia(topic, preferredLanguage), images(topic, Math.min(5, count - 2))]);
  const raw = source?.text ?? `Esta apresentação organiza os principais aspectos de ${topic}. O conteúdo deve ser validado com as fontes fornecidas pelo usuário antes de decisões importantes.`;
  const sentences = raw.split(/(?<=[.!?])\s+/).map(clean).filter((sentence) => sentence.length > 45);
  const sections = Array.from({ length: Math.max(3, count - 2) }, (_, index) => sentences.slice(index * 2, index * 2 + 2).join(" ") || `Aspecto essencial ${index + 1} de ${topic}.`);
  const cover: SlidePage = { id: id(0), layout: "cover", eyebrow: "NEXORA SLIDES", title: source?.title || topic, body: "Uma visão clara, visual e orientada a decisões.", image: assets[0] };
  const summary: SlidePage = { id: id(count - 1), layout: "summary", eyebrow: "SÍNTESE", title: `O que levar de ${topic}`, bullets: sections.slice(0, 4).map((part) => part.split(/[.!?]/)[0].slice(0, 120)), image: assets.at(-1) };
  const slides: SlidePage[] = [
    cover,
    ...sections.slice(0, count - 2).map((body, index): SlidePage => ({
      id: id(index + 1), layout: index % 3 === 0 ? "split" : index % 3 === 1 ? "statement" : "image",
      eyebrow: `${String(index + 1).padStart(2, "0")} · IDEIA-CHAVE`,
      title: clean(body.split(/[.:;]/)[0]).slice(0, 78), body: body.slice(0, 460),
      bullets: body.split(/[,;]/).map(clean).filter((part) => part.length > 24).slice(0, 3),
      image: assets[index + 1],
      speakerNotes: body,
    })),
    summary,
  ].slice(0, count);
  return { title: source?.title || topic, subtitle: "Apresentação criada pelo Assistente Nexora", objective: `Apresentar ${topic} com clareza`, audience: "Público geral", theme: detectTheme(request), ratio: "16:9", slides, createdAt: new Date().toISOString() };
}
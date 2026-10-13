/**
 * Research Engine — pesquisa web real para o Assistente IA.
 * Sem chaves proprietárias: usa o endpoint público do DuckDuckGo (HTML lite)
 * e classifica as fontes por hierarquia de confiança (Nível 1 a 5).
 * Nunca fabrica resultados: se a busca falhar, retorna lista vazia.
 */

export type SourceTier = 1 | 2 | 3 | 4 | 5;

export type ResearchHit = {
  title: string;
  url: string;
  snippet: string;
  domain: string;
  tier: SourceTier;
};

export type ResearchResult = {
  ok: boolean;
  queries: string[];
  hits: ResearchHit[];
  error?: string;
  verdict?: import("./epistemic").EpistemicVerdict;
};

const TIER1 = [".gov", ".gov.br", "who.int", "un.org", "europa.eu", "bcb.gov.br", "ibge.gov.br", "inpe.br", "planalto.gov.br", "imf.org", "worldbank.org", "oecd.org", "ipea.gov.br", ".jus.br", ".leg.br", ".mil.br"];
const TIER2 = [".edu", ".edu.br", ".ac.uk", "nasa.gov", "nature.com", "science.org", "nih.gov", "fiocruz.br", "usp.br", "fgv.br", "scielo.org", "scielo.br", "embrapa.br", "dieese.org.br", "fipe.org.br", "unicamp.br", "unesp.br", "ufrj.br", "ufmg.br", "ufrgs.br", "unb.br", "butantan.gov.br", "capes.gov.br", "cnpq.br", "sciencedirect.com", "springer.com", "jstor.org", "pubmed.ncbi.nlm.nih.gov", "thelancet.com", "nejm.org", "britannica.com"];
const TIER3 = ["reuters.com", "apnews.com", "bbc.com", "bbc.co.uk", "folha.uol.com.br", "estadao.com.br", "g1.globo.com", "valor.globo.com", "bloomberg.com", "ft.com", "developer.mozilla.org", "docs.python.org", "arxiv.org",
  "ge.globo.com", "globo.com", "uol.com.br", "cnnbrasil.com.br", "cnn.com", "espn.com", "espn.com.br", "transfermarkt", "goal.com", "fifa.com", "uefa.com", "cbf.com.br", "olympics.com", "nba.com", "formula1.com", "sofascore.com", "flashscore", "ogol.com.br", "infomoney.com.br", "exame.com", "nytimes.com", "theguardian.com", "theverge.com", "techcrunch.com", "tecmundo.com.br", "wikipedia.org"];
const TIER5 = ["reddit.com", "quora.com", "x.com", "twitter.com", "facebook.com", "tiktok.com", "medium.com", "blogspot.", "wordpress.com"];

export function classifySource(domain: string): SourceTier {
  const d = domain.toLowerCase();
  if (TIER1.some((s) => d.endsWith(s) || d.includes(s))) return 1;
  if (TIER2.some((s) => d.endsWith(s) || d.includes(s))) return 2;
  if (TIER3.some((s) => d.includes(s))) return 3;
  if (TIER5.some((s) => d.includes(s))) return 5;
  return 4;
}

const decode = (s: string) =>
  s
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

function realUrl(href: string): string | null {
  try {
    const raw = href.startsWith("//") ? `https:${href}` : href;
    const u = new URL(raw, "https://duckduckgo.com");
    const target = u.searchParams.get("uddg");
    const final = target ? new URL(target) : u;
    if (!/^https?:$/.test(final.protocol)) return null;
    if (final.hostname.includes("duckduckgo.com")) return null;
    return final.toString();
  } catch {
    return null;
  }
}

async function searchOnce(query: string, limit: number): Promise<ResearchHit[]> {
  const res = await fetch(
    `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(query)}&kl=br-pt`,
    {
      headers: {
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        "accept-language": "pt-BR,pt;q=0.9,en;q=0.8",
      },
    },
  );
  if (!res.ok) throw new Error(`busca indisponível (${res.status})`);
  const html = await res.text();

  const hits: ResearchHit[] = [];
  const re = /<a[^>]+href="([^"]+)"[^>]+class=['"]result-link['"][^>]*>([\s\S]*?)<\/a>([\s\S]{0,1500}?)(?=class=['"]result-link['"]|$)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) && hits.length < limit) {
    const url = realUrl(m[1] ?? "");
    if (!url) continue;
    const title = decode(m[2] ?? "");
    const snipMatch = (m[3] ?? "").match(/class=['"]result-snippet['"][^>]*>([\s\S]*?)<\/td>/);
    const snippet = decode(snipMatch?.[1] ?? "").slice(0, 400);
    const domain = new URL(url).hostname.replace(/^www\./, "");
    if (!title) continue;
    if (hits.some((h) => h.domain === domain)) continue;
    hits.push({ title, url, snippet, domain, tier: classifySource(domain) });
  }
  return hits.length ? hits : wikiSearch(query, limit);
}

/** Fallback quando o buscador bloqueia (captcha/202): busca textual da Wikipédia. */
async function wikiSearch(rawQuery: string, limit: number): Promise<ResearchHit[]> {
  const hits: ResearchHit[] = [];
  const DROP = /^(quantos?|quantas?|qual|quais|quem|nesse|neste|momento|agora|hoje|atual|atualmente|ao|vivo|tempo|real|dados|oficiais|fonte|oficial|tem|possui|20\d\d)$/i;
  const query = rawQuery.split(/\s+/).filter((w) => w.length > 2 && !DROP.test(w.normalize("NFD").replace(/[\u0300-\u036f]/g, ""))).join(" ") || rawQuery;
  for (const lang of ["pt", "en"]) {
    try {
      const r = await fetch(`https://${lang}.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=${limit}&srsearch=${encodeURIComponent(query)}`, { headers: { "user-agent": "NexoraAssistant/1.0 (https://mynexora.org)" } });
      if (!r.ok) continue;
      const j = (await r.json()) as { query?: { search?: { title: string; snippet: string }[] } };
      for (const s of j.query?.search ?? []) {
        hits.push({ title: s.title, url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(s.title.replace(/ /g, "_"))}`, snippet: decode(s.snippet).slice(0, 400), domain: `${lang}.wikipedia.org`, tier: 3 });
      }
      if (hits.length) break;
    } catch { /* tenta próximo idioma */ }
  }
  return hits.slice(0, limit);
}

/** Executa as consultas, deduplica por domínio e ordena por confiança. */
export async function research(queries: string[], limitPerQuery = 5): Promise<ResearchResult> {
  const { interpretQuery } = await import("./epistemic");
  const base = queries.filter(Boolean);
  const expanded = base.length ? [...base, ...interpretQuery(base[0]!).queries] : [];
  const qs = Array.from(new Set(expanded.map((q) => q.trim()).filter(Boolean))).slice(0, 3);
  if (!qs.length) return { ok: false, queries: [], hits: [], error: "sem consulta" };
  try {
    const batches = await Promise.all(qs.map((q) => searchOnce(q, limitPerQuery).catch(() => [] as ResearchHit[])));
    const seen = new Set<string>();
    const hits: ResearchHit[] = [];
    for (const b of batches) {
      for (const h of b) {
        if (seen.has(h.url)) continue;
        seen.add(h.url);
        hits.push(h);
      }
    }
    hits.sort((a, b) => a.tier - b.tier);
    const { evaluateEvidence } = await import("./epistemic");
    const verdict = evaluateEvidence(interpretQuery(qs[0]!).topic, hits);
    // Redes sociais/fóruns nunca entram como fato.
    const trusted = hits.filter((h) => h.tier <= 4).slice(0, 8);
    return { ok: trusted.length > 0, queries: qs, hits: trusted, verdict };
  } catch (err: unknown) {
    return { ok: false, queries: qs, hits: [], error: err instanceof Error ? err.message : "falha na pesquisa" };
  }
}

/** Bloco textual pronto para o prompt, com data e nível de confiança. */
export function formatResearchBlock(r: ResearchResult): string {
  if (!r.ok || !r.hits.length) {
    return `PESQUISA WEB: nenhuma fonte recuperada${r.error ? ` (${r.error})` : ""}. Não afirme fatos recentes sem evidência; diga que não conseguiu confirmar.`;
  }
  const lines = r.hits.map(
    (h, i) => `[${i + 1}] (nível ${h.tier}) ${h.title} — ${h.domain}\n    ${h.snippet}\n    ${h.url}`,
  );
  const v = r.verdict;
  const critic = v
    ? `\nCRÍTICO EPISTÊMICO: veredito=${v.status}. Afirmações validadas por triangulação:\n${v.claims.map((c) => `- (${c.confidence}, ${c.domains.length} fonte(s)) ${c.text}`).join("\n") || "- nenhuma"}${v.rejected.length ? `\nDESCARTADAS (não use): ${v.rejected.slice(0, 5).map((x) => `"${x.text.slice(0, 80)}" — ${x.reason}`).join("; ")}` : ""}\nSe o veredito for insufficient, diga que não foi possível confirmar.`
    : "";
  return `PESQUISA WEB (consultas: ${r.queries.join(" | ")}). Use apenas o que está aqui como fato externo e cite as fontes usadas com o link:\n${lines.join("\n")}${critic}`;
}

/** Resumo objetivo sem expor fontes — usado nas respostas ao usuário. */
import { renderVerdict as renderVerdictSafe } from "./epistemic";

export function summarizeResearch(r: ResearchResult): string {
  if (!r.ok || !r.hits.length) {
    return "Não encontrei informações suficientes para responder com segurança.";
  }
  if (r.verdict) {
    return renderVerdictSafe(r.verdict);
  }
  const lines = r.hits
    .slice(0, 3)
    .map((h) => h.snippet.trim())
    .filter((s) => s.length > 30)
    .map((s) => `- ${s}`);
  if (!lines.length) return "Não encontrei informações suficientes para responder com segurança.";
  return lines.join("\n");
}

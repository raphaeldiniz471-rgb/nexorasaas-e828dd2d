/**
 * Resolve hostname público → site publicado (slug + versão publicada).
 * Usado pelo roteador de hostname em `src/server.ts`.
 *
 * Cache curto em memória para evitar consultar o banco a cada visita.
 */
import { classifyHost, normalizeHostname } from "./public-site-routing";

export type ResolvedPublicSite =
  | { ok: true; slug: string; status: string }
  | { ok: false; reason: "not-found" | "unpublished" };

const TTL_MS = 60_000;
const cache = new Map<string, { at: number; value: ResolvedPublicSite }>();

function fromCache(host: string): ResolvedPublicSite | null {
  const hit = cache.get(host);
  if (!hit) return null;
  if (Date.now() - hit.at > TTL_MS) {
    cache.delete(host);
    return null;
  }
  return hit.value;
}

function remember(host: string, value: ResolvedPublicSite): ResolvedPublicSite {
  cache.set(host, { at: Date.now(), value });
  return value;
}

/** Limpa o cache de um host (chamado após publicar/despublicar). */
export function invalidatePublicHost(host: string) {
  cache.delete(normalizeHostname(host));
}

export function invalidateAllPublicHosts() {
  cache.clear();
}

export async function resolvePublicHost(rawHost: string): Promise<ResolvedPublicSite | null> {
  const host = normalizeHostname(rawHost);
  const classified = classifyHost(host);
  if (classified.kind === "app") return null;

  const cached = fromCache(host);
  if (cached) return cached;

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  if (classified.kind === "nexora-subdomain") {
    const { data } = await supabaseAdmin
      .from("published_sites")
      .select("slug,is_published,publication_status")
      .eq("slug", classified.slug)
      .maybeSingle();
    if (!data) return remember(host, { ok: false, reason: "not-found" });
    const status = String((data as { publication_status?: string }).publication_status ?? "published");
    if (data.is_published === false || status === "unpublished" || status === "draft")
      return remember(host, { ok: false, reason: "unpublished" });
    return remember(host, { ok: true, slug: data.slug, status });
  }

  // Domínio personalizado → projeto → site publicado.
  const bare = classified.domain.replace(/^www\./, "");
  const { data: domains } = await supabaseAdmin
    .from("custom_domains")
    .select("domain,status,project_id")
    .in("domain", [classified.domain, bare, `www.${bare}`]);

  const active = (domains ?? []).find(
    (d) => d.project_id && ["active", "connected", "ready"].includes(String(d.status ?? "").toLowerCase()),
  );
  if (!active?.project_id) return remember(host, { ok: false, reason: "not-found" });

  const { data: site } = await supabaseAdmin
    .from("published_sites")
    .select("slug,is_published,publication_status")
    .eq("project_id", active.project_id)
    .maybeSingle();
  if (!site) return remember(host, { ok: false, reason: "unpublished" });
  const status = String((site as { publication_status?: string }).publication_status ?? "published");
  if (site.is_published === false || status === "unpublished" || status === "draft")
    return remember(host, { ok: false, reason: "unpublished" });
  return remember(host, { ok: true, slug: site.slug, status });
}

/** Read only the canonical route manifest, never HTML scripts or preview credentials. */
export type PreviewScreen = { id: string; label: string; path: string; audience: "Público" | "Dono" | "Cliente" };
export function previewScreens(html: string): PreviewScreen[] {
  try {
    const json = /<script\b[^>]*\bid="nx-data"[^>]*>([\s\S]*?)<\/script>/i.exec(html)?.[1];
    if (!json) return [];
    const data = JSON.parse(json) as { runtimeScreens?: unknown; semantic?: { screens?: unknown } };
    const screens = data.runtimeScreens ?? data.semantic?.screens;
    if (!Array.isArray(screens)) return [];
    return screens.flatMap((s: unknown) => {
      if (!s || typeof s !== "object") return [];
      const r = s as Record<string, unknown>;
      if (typeof r["id"] !== "string" || !/^[a-z0-9_-]{1,80}$/i.test(r["id"]) || typeof r["label"] !== "string" || typeof r["path"] !== "string" || !r["path"].startsWith("/")) return [];
      return [{ id: r["id"], label: r["label"], path: r["path"], audience: r["access"] === "public" ? "Público" as const : r["aud"] === "owner" || r["audience"] === "owner" ? "Dono" as const : "Cliente" as const }];
    });
  } catch { return []; }
}
/** The preview capability stays private: the displayed URL never includes query tokens. */
export function previewAddress(base: string, hash: string): string {
  try { const url = new URL(base); return url.origin + url.pathname + (/^#s-[a-z0-9_-]{1,80}$/i.test(hash) ? hash : ""); }
  catch { return hash || "/"; }
}
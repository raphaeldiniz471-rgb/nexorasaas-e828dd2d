/**
 * NEXORA — USER ASSETS
 * Imagens anexadas pelo usuário no chat do criador. Elas têm prioridade
 * absoluta sobre qualquer banco de imagens: se o usuário anexou, o projeto usa.
 */

export const USER_ASSETS_MARKER = "IMAGENS ENVIADAS PELO USUÁRIO (USO OBRIGATÓRIO)";

/** Bloco anexado ao prompt para que toda a pipeline enxergue os anexos. */
export function formatUserAssetsBlock(urls: string[]): string {
  const list = urls.filter((u) => /^https?:\/\//i.test(u));
  if (!list.length) return "";
  return `\n\n${USER_ASSETS_MARKER}:\n${list
    .map((u, i) => `${i + 1}. ${u}`)
    .join("\n")}\nUse estas imagens no site/aplicativo (hero, galeria, destaques). Não substitua por imagens de banco.`;
}

/** Recupera as URLs anexadas pelo usuário a partir do prompt. */
export function extractUserAssetUrls(prompt: string): string[] {
  const raw = String(prompt || "");
  const idx = raw.indexOf(USER_ASSETS_MARKER);
  if (idx < 0) return [];
  const block = raw.slice(idx);
  const urls = block.match(/https?:\/\/\S+/gi) ?? [];
  const cleaned = urls.map((u) => u.replace(/[),.;]+$/, ""));
  return [...new Set(cleaned)].slice(0, 12);
}

// ── Registro ativo (mesmo padrão do creative blueprint) ──────────────────────
let activeUserAssets: string[] = [];

export function setActiveUserAssets(urls: string[]): void {
  activeUserAssets = urls.filter((u) => /^https?:\/\//i.test(u)).slice(0, 12);
}

export function getActiveUserAssets(): string[] {
  return activeUserAssets;
}

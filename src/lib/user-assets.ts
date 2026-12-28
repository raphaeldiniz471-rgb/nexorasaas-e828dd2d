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

// ── Intenção declarada pelo usuário para os anexos ───────────────────────────
export type UserAssetRole = "background" | "all-images" | "gallery";

const BACKGROUND_RE = /\b(de\s+)?(fundo|background|plano de fundo|papel de parede|wallpaper|capa do hero|imagem de topo)\b/i;
const ALL_IMAGES_RE =
  /\b(todas as (imagens|fotos)|as imagens do site|as fotos do site|nas imagens|nas fotos|imagens que (vao|vão|ficam|ficarão|ficarao) no site|usar? (essas|estas|essa|esta) imagens? (no|do|em todo o|nas) site|usa essa imagem|em todas as (imagens|fotos)|no lugar das (que|imagens|fotos)|substitu\w* (todas )?as (imagens|fotos))\b/i;

/** Descobre como o usuário quer que os anexos sejam usados. */
export function detectUserAssetRole(prompt: string): UserAssetRole {
  const p = String(prompt || "");
  if (BACKGROUND_RE.test(p)) return "background";
  if (ALL_IMAGES_RE.test(p)) return "all-images";
  return "gallery";
}

const esc = (u: string) => u.replace(/"/g, "&quot;");

/**
 * Aplica os anexos no HTML final conforme a intenção:
 * - background: primeira seção (hero) recebe a imagem como fundo real;
 * - all-images / gallery: todos os <img> passam a usar os anexos em ciclo.
 */
export function applyUserAssetsToHtml(html: string, prompt: string, assets?: string[]): string {
  const urls = (assets && assets.length ? assets : getActiveUserAssets()).filter((u) =>
    /^https?:\/\//i.test(u),
  );
  if (!html || !urls.length) return html;
  const role = detectUserAssetRole(prompt);
  let out = html;

  if (role === "background") {
    const bg = esc(urls[0]!);
    const style = `<style id="nexora-user-background">
html,body{min-height:100%}
body{background-image:linear-gradient(rgba(0,0,0,.55),rgba(0,0,0,.55)),url("${bg}")!important;background-size:cover!important;background-position:center!important;background-repeat:no-repeat!important;background-attachment:fixed!important}
main,main>section,header.hero,section.hero,[data-nx-hero]{background:transparent!important}
main>section:first-of-type h1,header.hero h1,section.hero h1{color:#fff!important}
</style>`;
    const existingBackground = /<style\b[^>]*id=["']nexora-user-background["'][^>]*>[\s\S]*?<\/style>/i;
    out = existingBackground.test(out)
      ? out.replace(existingBackground, style)
      : out.includes("</head>")
        ? out.replace("</head>", `${style}</head>`)
        : `${style}${out}`;
    if (urls.length === 1) return out;
  }

  // Substitui as fontes das <img> pelos anexos, em ciclo.
  let i = 0;
  out = out.replace(/<img\b[^>]*>/gi, (tag) => {
    const url = urls[i++ % urls.length]!;
    return /\bsrc\s*=\s*("[^"]*"|'[^']*')/i.test(tag)
      ? tag.replace(/\bsrc\s*=\s*("[^"]*"|'[^']*')/i, `src="${esc(url)}"`)
      : tag.replace(/<img\b/i, `<img src="${esc(url)}"`);
  });
  return out;
}

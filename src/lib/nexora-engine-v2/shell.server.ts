/**
 * Gerador da Casca Livre via Lovable AI Gateway: devolve só CSS. Falha → null (visual nativo).
 * Ligado apenas com NEXORA_SHELL_V1="1".
 */
import { SHELL_SELECTORS } from "./shell";

export function isShellActive(): boolean {
  return process.env["NEXORA_SHELL_V1"] === "1";
}

export async function requestShellCss(prompt: string, brand: string): Promise<string | null> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return null;
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 30_000);
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      signal: ctl.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: `Você é diretor de arte de apps mobile premium. Escreva SOMENTE CSS puro (sem comentários, sem markdown, sem @import, sem url externas, sem fontes externas) que dê identidade visual única ao app descrito. Use apenas estes seletores e descendentes deles: ${SHELL_SELECTORS.join(", ")}. Variáveis disponíveis em :root: --bg --fg --card --bd --mu --ac (pode redefini-las). Explore gradientes, sombras, raios, tipografia (font-weight, letter-spacing, text-transform), bordas, espaçamento e microanimações (transition, @keyframes). Nunca esconda ou mova .m-nav; áreas de toque com no mínimo 44px; contraste legível. Máximo 6000 caracteres.` },
          { role: "user", content: `App: ${brand}\nPedido do dono:\n${prompt.slice(0, 4000)}` },
        ],
      }),
    });
    clearTimeout(t);
    if (!res.ok) { console.warn("[shell] gateway", res.status); return null; }
    const j = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return j.choices?.[0]?.message?.content ?? null;
  } catch (e) {
    console.warn("[shell] IA indisponível, visual nativo", (e as Error).message);
    return null;
  }
}

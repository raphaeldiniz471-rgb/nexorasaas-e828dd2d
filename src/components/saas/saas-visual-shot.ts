/** Fotografa o SaaS entregue numa janela invisível (só no navegador). Falha → null. */
export async function captureSaasShot(html: string, timeoutMs = 6000): Promise<string | null> {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;left:-10000px;top:0;width:1280px;height:800px;border:0;opacity:0;pointer-events:none";
  document.body.appendChild(frame);
  try {
    const run = (async () => {
      await new Promise<void>((ok) => { frame.onload = () => ok(); frame.srcdoc = html; });
      await new Promise((r) => setTimeout(r, 1200)); // runtime monta o painel
      const doc = frame.contentDocument;
      if (!doc?.body) return null;
      const { domToJpeg } = await import("modern-screenshot");
      return await domToJpeg(doc.documentElement, { width: 1280, height: 800, quality: 0.6, scale: 1 });
    })();
    return await Promise.race([run, new Promise<null>((r) => setTimeout(() => r(null), timeoutMs))]);
  } catch { return null; } finally { frame.remove(); }
}

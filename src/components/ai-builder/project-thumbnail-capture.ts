/** Static, inert render: a gallery preview cannot run app actions or read account storage. */
export async function captureProjectThumbnail(html: string): Promise<string | null> {
  const [{ default: DOMPurify }, { domToJpeg }] = await Promise.all([
    import("dompurify"), import("modern-screenshot"),
  ]);
  const safe = DOMPurify.sanitize(html, {
    WHOLE_DOCUMENT: true,
    ADD_TAGS: ["style", "link"],
    ADD_ATTR: ["rel", "media"],
    FORBID_TAGS: ["script", "iframe", "object", "embed", "base"],
  });
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.setAttribute("sandbox", "allow-same-origin");
  frame.className = "project-thumbnail-capture";
  document.body.appendChild(frame);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      (async () => {
        await new Promise<void>((resolve) => {
          frame.onload = () => resolve();
          frame.srcdoc = safe;
        });
        const doc = frame.contentDocument;
        if (!doc?.body || !doc.body.textContent?.trim()) return null;
        await Promise.race([
          Promise.all([doc.fonts.ready, ...Array.from(doc.images).map((img) => img.decode().catch(() => null))]),
          new Promise((resolve) => setTimeout(resolve, 2000)),
        ]);
        return await domToJpeg(doc.documentElement, { width: 1280, height: 800, quality: 0.72, scale: 0.5 });
      })(),
      new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), 12_000); }),
    ]);
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
    frame.remove();
  }
}
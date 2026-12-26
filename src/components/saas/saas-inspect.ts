import { INSPECT_WIDTHS, withProbe } from "@/lib/nexora-engine-v2/saas/inspect-probe";
import type { Inspection } from "@/lib/nexora-engine-v2/saas/inspect";

/** Opens the built app in an isolated frame (scripts only: no origin, no session, no Nexora storage) at each width. Browser only. */
export async function inspectSaas(html: string, timeoutMs = 15_000): Promise<Inspection> {
  const runs: Inspection["runs"] = [];
  for (const width of INSPECT_WIDTHS) {
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
    const doc = withProbe(html, nonce);
    if (!doc) return { unavailable: true, runs: [] };
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.setAttribute("sandbox", "allow-scripts");
    frame.tabIndex = -1;
    frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${width}px;height:900px;border:0;opacity:0;pointer-events:none`;
    const run = await new Promise<Inspection["runs"][number] | null>((resolve) => {
      const done = (v: Inspection["runs"][number] | null) => { clearTimeout(timer); removeEventListener("message", onMessage); resolve(v); };
      const onMessage = (e: MessageEvent) => {
        const d = e.data as { nx?: string; errors?: unknown; screens?: unknown } | null;
        if (e.source !== frame.contentWindow || !d || d.nx !== nonce) return;
        done({ width, errors: Array.isArray(d.errors) ? (d.errors as string[]) : [], screens: Array.isArray(d.screens) ? (d.screens as Inspection["runs"][number]["screens"]) : [] });
      };
      const timer = setTimeout(() => done(null), timeoutMs);
      addEventListener("message", onMessage);
      frame.srcdoc = doc;
      document.body.appendChild(frame);
    });
    frame.remove();
    if (!run) return { unavailable: true, runs: [] };
    runs.push(run);
  }
  return { runs };
}

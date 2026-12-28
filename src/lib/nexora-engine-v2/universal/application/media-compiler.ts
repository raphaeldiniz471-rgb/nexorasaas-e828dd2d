import { appAccent, type AppInput } from "../../apps";
import { renderMediaApp, embedUrl } from "../../media-app";
import type { V2Input } from "../../index";
import type { UniversalIR } from "../../ir/schema";
import { auditHtmlLeaks } from "../../core/sanitizer";
import type { UniversalContract, UniversalCreation } from "../../universal-engine";

export function isMediaApplication(ir: UniversalIR): boolean {
  return ir.application?.lane === "media";
}

export function compileUniversalMedia(
  ir: UniversalIR,
  input: V2Input,
  contract: UniversalContract,
): UniversalCreation {
  const application = ir.application;
  if (application?.lane !== "media") {
    return { ok: false, reason: "INVALID_MEDIA_CONTRACT", stages: ["universal:ir"], contract };
  }

  const appInput: AppInput = {
    kind: "media",
    brand: application.brand,
    lead: application.tagline ?? "",
    prompt: input.prompt,
    wa: "",
    items: application.media.tracks.map((track) => ({
      name: track.name,
      price: null,
      description: track.description ?? null,
      image: track.image ?? null,
    })),
    visuals: input.visuals,
  };

  const rendered = renderMediaApp(appInput, appAccent(input.prompt));
  const matches = [...rendered.matchAll(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/g)];
  if (matches.length !== 1 || !matches[0]?.[1]) {
    return {
      ok: false,
      reason: "INVALID_MEDIA_CONTRACT",
      stages: ["universal:ir", "universal:application", "universal:media"],
      contract,
    };
  }

  try {
    const current = JSON.parse(matches[0][1]) as Record<string, unknown>;
    const items = application.media.tracks.map((track) => {
      const type = track.type;
      const isVideo = application.media.isVideo;
      return {
        name: track.name,
        by: track.by,
        genre: track.genre,
        src: track.src,
        type,
        image: track.image,
        description: track.description,
        duration: track.duration,
        kind: type === "audio" || (type === "hls" && !isVideo) ? "a" : type ? "v" : null,
        embed: track.src && type ? embedUrl(track.src, type) : null,
      };
    });
    const manifest = { ...current, video: application.media.isVideo, items };
    const serialized = JSON.stringify(manifest).replace(/</g, "\\u003c");
    const html = rendered.replace(matches[0][0], () =>
      `<script type="application/json" id="nx-data">${serialized}</script>`,
    );
    const projected = [...html.matchAll(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/g)];
    if (projected.length !== 1 || !projected[0]?.[1]) {
      return {
        ok: false,
        reason: "INVALID_MEDIA_CONTRACT",
        stages: ["universal:ir", "universal:application", "universal:media"],
        contract,
      };
    }
    JSON.parse(projected[0][1]);
    if (auditHtmlLeaks(html).length) {
      return {
        ok: false,
        reason: "LEAK",
        stages: ["universal:ir", "universal:application", "universal:media"],
        contract,
      };
    }

    return {
      ok: true,
      html,
      stages: ["universal:ir", "universal:application", "universal:media", "gate"],
      repaired: [],
      contract,
    };
  } catch {
    return {
      ok: false,
      reason: "INVALID_MEDIA_CONTRACT",
      stages: ["universal:ir", "universal:application", "universal:media"],
      contract,
    };
  }
}

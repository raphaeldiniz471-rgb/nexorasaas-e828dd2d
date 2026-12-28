import { renderModularApp, type ModularSpec } from "../../app-modular";
import type { V2Input } from "../../index";
import type { UniversalIR } from "../../ir/schema";
import { auditHtmlLeaks } from "../../core/sanitizer";
import { visualDna } from "../../visual-dna";
import type { UniversalContract, UniversalCreation } from "../../universal-engine";

export function isModularApplication(ir: UniversalIR): boolean {
  return ir.application?.lane === "modular";
}

/** Compila a rotina declarada no UniversalIR sem reconstruir semântica a partir do prompt. */
export function compileUniversalModular(
  ir: UniversalIR,
  input: V2Input,
  contract: UniversalContract,
): UniversalCreation {
  const application = ir.application;
  if (application?.lane !== "modular") {
    return { ok: false, reason: "INVALID_MODULAR_CONTRACT", stages: ["universal:ir"], contract };
  }

  const routine = application.routine;
  if (!Number.isInteger(routine.timerSeconds) || routine.timerSeconds < 0) {
    return { ok: false, reason: "INVALID_MODULAR_CONTRACT", stages: ["universal:ir"], contract };
  }

  const dna = visualDna(application.brand, input.prompt);
  const spec: ModularSpec = {
    brand: application.brand,
    lead: application.tagline ?? "",
    theme: /\b(tema\s+claro|fundo\s+(branco|claro)|clean|minimalista\s+claro)\b/i.test(input.prompt) ? "light" : "dark",
    dna,
    color: application.accentColor ?? `oklch(0.6 0.15 ${dna.hue})`,
    timer: routine.timerSeconds,
    features: routine.features.map((feature) => ({
      name: feature.name,
      detail: feature.detail,
      k: feature.widgetKind,
    })),
    flow: routine.onboarding?.flow ?? null,
  };

  const html = renderModularApp(spec, {
    hero: input.visuals?.hero ?? input.images?.find(Boolean) ?? null,
    cloud: input.cloud ? { url: input.cloud.url, key: input.cloud.key, app: input.cloud.app } : null,
  });
  const matches = [...html.matchAll(/<script type="application\\/json" id="m-data">([\\s\\S]*?)<\\/script>/g)];
  if (matches.length !== 1 || !matches[0]?.[1]) {
    return {
      ok: false,
      reason: "INVALID_MODULAR_CONTRACT",
      stages: ["universal:ir", "universal:application", "universal:app-modular"],
      contract,
    };
  }

  try {
    JSON.parse(matches[0][1]);
  } catch {
    return {
      ok: false,
      reason: "INVALID_MODULAR_CONTRACT",
      stages: ["universal:ir", "universal:application", "universal:app-modular"],
      contract,
    };
  }

  if (auditHtmlLeaks(html).length) {
    return {
      ok: false,
      reason: "LEAK",
      stages: ["universal:ir", "universal:application", "universal:app-modular"],
      contract,
    };
  }

  return {
    ok: true,
    html,
    stages: ["universal:ir", "universal:application", "universal:app-modular", "gate"],
    repaired: [],
    contract,
  };
}

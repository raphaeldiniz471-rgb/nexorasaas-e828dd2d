import { renderTabbedApp, type DeclaredTab } from "../../prompt-tabs";
import type { V2Input } from "../../index";
import type { UniversalIR } from "../../ir/schema";
import { auditHtmlLeaks } from "../../core/sanitizer";
import type { UniversalContract, UniversalCreation } from "../../universal-engine";

const gateOf = (input: V2Input) =>
  input.architect ? { ...input.architect.allow, digital: input.architect.nature === "digital" } : null;
const heroOf = (input: V2Input) => input.visuals?.hero ?? input.images?.find(Boolean) ?? null;

export function isScreensApplication(ir: UniversalIR): boolean {
  return ir.application?.lane === "screens";
}

export function compileUniversalScreens(
  ir: UniversalIR,
  input: V2Input,
  contract: UniversalContract,
): UniversalCreation {
  const application = ir.application;
  if (application?.lane !== "screens" || !application.screens.length) {
    return { ok: false, reason: "INVALID_SCREENS_CONTRACT", stages: ["universal:ir"], contract };
  }

  const tabs: DeclaredTab[] = application.screens.map((screen) => ({
    title: screen.title,
    lines: screen.lines,
  }));
  const html = renderTabbedApp(
    application.brand,
    input.prompt,
    tabs,
    heroOf(input),
    input.itemImages ?? {},
    gateOf(input),
  );

  if (auditHtmlLeaks(html).length) {
    return {
      ok: false,
      reason: "LEAK",
      stages: ["universal:ir", "universal:application", "universal:screens"],
      contract,
    };
  }

  return {
    ok: true,
    html,
    stages: ["universal:ir", "universal:application", "universal:screens", "gate"],
    repaired: [],
    contract,
  };
}

import { renderTabbedApp, type DeclaredTab } from "../../prompt-tabs";
import type { V2Input } from "../../index";
import type { UniversalIR } from "../../ir/schema";
import { auditHtmlLeaks } from "../../core/sanitizer";
import type { UniversalContract, UniversalCreation } from "../../universal-engine";

const gateOf = (input: V2Input) =>
  input.architect ? { ...input.architect.allow, digital: input.architect.nature === "digital" } : null;
const heroOf = (input: V2Input) => input.visuals?.hero ?? input.images?.find(Boolean) ?? null;

export function isTabsApplication(ir: UniversalIR): boolean {
  return ir.application?.lane === "tabs";
}

export function compileUniversalTabs(
  ir: UniversalIR,
  input: V2Input,
  contract: UniversalContract,
): UniversalCreation {
  const application = ir.application;
  if (application?.lane !== "tabs" || application.tabs.declaredTabs.length < 2) {
    return { ok: false, reason: "INVALID_TABS_CONTRACT", stages: ["universal:ir"], contract };
  }

  const declaredTabs: DeclaredTab[] = application.tabs.declaredTabs.map((tab) => ({
    title: tab.title,
    lines: tab.lines,
  }));
  const html = renderTabbedApp(
    application.brand,
    input.prompt,
    declaredTabs,
    heroOf(input),
    input.itemImages ?? {},
    gateOf(input),
  );

  if (auditHtmlLeaks(html).length) {
    return {
      ok: false,
      reason: "LEAK",
      stages: ["universal:ir", "universal:application", "universal:tabs"],
      contract,
    };
  }

  return {
    ok: true,
    html,
    stages: ["universal:ir", "universal:application", "universal:tabs", "gate"],
    repaired: [],
    contract,
  };
}

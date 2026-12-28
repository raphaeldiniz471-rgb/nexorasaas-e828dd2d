import { renderChameleonApp, type ChamSpec } from "../../chameleon";
import { withDeclaredTabs } from "../../chameleon";
import type { V2Input } from "../../index";
import type { UniversalIR } from "../../ir/schema";
import { auditHtmlLeaks } from "../../core/sanitizer";
import type { UniversalContract, UniversalCreation } from "../../universal-engine";

export function chameleonSpecOf(
  application: Extract<NonNullable<UniversalIR["application"]>, { lane: "chameleon" | "chameleon-tabs" }>,
  input: V2Input,
): ChamSpec {
  const collection = application.collection;
  return {
    brand: application.brand,
    noun: collection.noun,
    plural: collection.plural,
    icon: collection.icon,
    color: application.accentColor ?? collection.color,
    categories: collection.categories,
    fields: collection.fields.map((field) => ({
      key: field.key,
      label: field.label,
      type: (field.type === "money" ? "number" : field.type) as ChamSpec["fields"][number]["type"],
      ...(field.options ? { options: field.options } : {}),
    })),
    tabs: collection.tabs,
    samples: collection.samples,
    tools: collection.tools as ChamSpec["tools"],
    hero: input.visuals?.hero ?? input.images?.find(Boolean) ?? null,
    lead: application.tagline ?? "",
    img: input.itemImages ?? {},
    prompt: input.prompt,
  };
}

export function isChameleonTabsApplication(ir: UniversalIR): boolean {
  return ir.application?.lane === "chameleon-tabs";
}

export function compileUniversalChameleonTabs(
  ir: UniversalIR,
  input: V2Input,
  contract: UniversalContract,
): UniversalCreation {
  const application = ir.application;
  if (application?.lane !== "chameleon-tabs" || application.declaredTabs.length < 2) {
    return { ok: false, reason: "INVALID_CHAMELEON_TABS_CONTRACT", stages: ["universal:ir"], contract };
  }

  const spec = withDeclaredTabs(
    chameleonSpecOf(application, input),
    application.declaredTabs.map((tab) => ({ title: tab.title, lines: tab.lines })),
  );
  const html = renderChameleonApp(spec);
  if (auditHtmlLeaks(html).length) {
    return {
      ok: false,
      reason: "LEAK",
      stages: ["universal:ir", "universal:application", "universal:chameleon-tabs"],
      contract,
    };
  }

  return {
    ok: true,
    html,
    stages: ["universal:ir", "universal:application", "universal:chameleon-tabs", "gate"],
    repaired: [],
    contract,
  };
}

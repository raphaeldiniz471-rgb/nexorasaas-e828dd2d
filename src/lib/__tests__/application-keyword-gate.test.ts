import { describe, expect, it } from "bun:test";
import { classifyProjectIntent, requiresDiscoveryInterview, detectExplicitApplicationIntent } from "../project-intent-classifier";
const cases: [string,string][] = [
 ["Crie um aplicativo de tarefas.","application"],
 ["Crie um app de controle financeiro.","application"],
 ["Quero criar uma aplicação de agenda.","application"],
 ["Crie um aplicativo SaaS de gestão.","application"],
 ["Crie um SaaS para clínicas.","saas"],
 ["Crie um site institucional para uma clínica.","website"],
];
describe("keyword gate", () => {
 for (const [p,e] of cases) it(p, () => { expect(classifyProjectIntent(p)).toBe(e as any); expect(requiresDiscoveryInterview(p)).toBe(e==="saas"); });
 it("detect", () => expect(detectExplicitApplicationIntent("Faça um APLICATIVO!")).toBe(true));
});

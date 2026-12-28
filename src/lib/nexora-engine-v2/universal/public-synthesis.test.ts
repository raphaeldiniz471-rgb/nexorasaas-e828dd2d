import { it, expect } from "vitest";
import { buildUniversalIR } from "../ir/builder";
import { compileUniversalProject } from "../universal-compiler";
import { validateSynthesis, type UniversalSynthesis } from "./synthesis";
const ir = buildUniversalIR({ prompt: "Crie um site institucional da Lumina, com página inicial e FAQ.", brand: "Lumina" });
const first = ir.screens.find(s => s.blocks.includes("presentation"))!;
function synthesis(): UniversalSynthesis { return { version: "nexora.synthesis.v1", warnings: [], bindings: [], screens: [{ id: first.id, root: "root", nodes: [
 { id: "root", tag: "section", text: null, children: ["title", "cta"], styles: [{ property: "padding", value: "clamp(20px,5vw,80px)" }], mobile: [], binding: null, block: null, target: null },
 { id: "title", tag: "h1", text: "Movimento com propósito", children: [], styles: [], mobile: [], binding: null, block: null, target: null },
 { id: "cta", tag: "a", text: "Conheça a Lumina", children: [], styles: [], mobile: [], binding: null, block: null, target: first.id }
 ] }] }; }
it("compõe a página pública sem bloco fixo e com navegação de contrato", () => { expect(validateSynthesis(synthesis(), ir).ok).toBe(true); const result = compileUniversalProject({ ir, synthesis: synthesis() }); expect(result.ok).toBe(true); if (!result.ok) return; expect(result.project.screens[0]!.html).toContain('href="#screen_' + first.id + '"'); expect(result.project.screens[0]!.html).toContain("Movimento com propósito"); expect(result.project.screens[0]!.html).not.toContain('data-nx-block="presentation"'); });
it("recusa link para página inventada e alvo sem anchor", () => { const s = synthesis(); s.screens[0]!.nodes[2]!.target = "private_token"; expect(validateSynthesis(s, ir).ok).toBe(false); s.screens[0]!.nodes[2]!.target = first.id; s.screens[0]!.nodes[2]!.tag = "div"; expect(validateSynthesis(s, ir).ok).toBe(false); });

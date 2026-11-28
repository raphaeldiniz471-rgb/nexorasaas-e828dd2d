import { describe, expect, it } from "vitest";
import { parseRequirements } from "../structure";
import { nativeSemanticPlan } from "./semantic-contract";
import { compileSemanticApp } from "./visual-compiler";
import { SAAS_RUNTIME } from "./runtime";
import { guardCompiledVisualEdit } from "./visual-edit-guard";
import { organizeSiteHtml, repairSiteHtmlImages, sanitizeSiteHtmlImages } from "../../site-image-utils";

const prompt = "Clínica. Pacientes (Nome, E-mail). Atendimentos (Paciente, Valor, Status: Agendado/Concluído).";
const result = compileSemanticApp({ brand: "Clínica", prompt, plan: nativeSemanticPlan(parseRequirements(prompt)) });
if (!result) throw new Error("Compilação inválida");
const html = result;

describe("proteção da execução durante edições visuais", () => {
  it.each([organizeSiteHtml, repairSiteHtmlImages, sanitizeSiteHtmlImages])("filtro estático não altera nem invalida o executor SaaS", (transform) => {
    const transformed = transform(html);
    const runtime = transformed.match(/<script id="nx-runtime">([\s\S]*?)<\/script>/)?.[1];
    expect(runtime).toBe(SAAS_RUNTIME);
    expect(() => new Function(runtime ?? "invalid code")).not.toThrow();
  });
  it("aceita edição de aparência preservando executor e dados", () => {
    expect(() => guardCompiledVisualEdit(html.replace("<title>Clínica</title>", "<title>Nova marca</title>"), html)).not.toThrow();
  });
  it("recusa executor corrompido antes de persistir", () => {
    expect(() => guardCompiledVisualEdit(html.replace(SAAS_RUNTIME, SAAS_RUNTIME + "return'none'bad"), html)).toThrow("Edição bloqueada");
  });
  it("recusa mudança de mapeamento dos dados por ferramenta visual", () => {
    expect(() => guardCompiledVisualEdit(html.replace('"tables":null', '"tables":{"pacientes":"outra_tabela"}'), html)).toThrow("campos ou tabelas");
  });
  it("não permite retirar identidade nem acrescentar executor", () => {
    expect(() => guardCompiledVisualEdit(html.replace('data-compiler="nexora.visual.v1"', ""), html)).toThrow("identidade");
    expect(() => guardCompiledVisualEdit(html.replace("</body>", "<script>fetch('/steal')</script></body>"), html)).toThrow("Edição bloqueada");
  });
  it("preserva compatibilidade de sites não compilados", () => {
    expect(() => guardCompiledVisualEdit("<html>Site editado</html>", "<html>Site</html>")).not.toThrow();
  });
});
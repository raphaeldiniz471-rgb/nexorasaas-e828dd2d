import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import { parseRequirements } from "../structure";
import { nativeSemanticPlan } from "./semantic-contract";
import { compileSemanticApp } from "./visual-compiler";

const prompt = "SaaS Clínica. Pacientes (nome, CPF, telefone, e-mail, diagnóstico, convênio). Prontuários (paciente, data, anotações). Negócios (cliente, valor, etapa: Novo/Ganho/Perdido).";
function required<T>(v: T | null | undefined): T { if (v == null) throw new Error("Valor esperado ausente"); return v; }
function open(seed?: Record<string, unknown[]>) {
  const html = required(compileSemanticApp({ brand: "Clínica", prompt, plan: nativeSemanticPlan(parseRequirements(prompt)) }));
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://app.test/#s-ent_pacientes", beforeParse(w) { w.scrollTo = () => {}; w.confirm = () => true; for (const [k, v] of Object.entries(seed ?? {})) w.localStorage.setItem(`nx:clinica:${k}`, JSON.stringify(v)); } });
  const w = dom.window, d = w.document;
  const click = (sel: string) => required(d.querySelector<HTMLElement>(sel)).click();
  const form = () => required(d.querySelector<HTMLFormElement>("dialog form"));
  const value = (name: string, text: string) => { const el = form().elements.namedItem(name); if (!(el instanceof w.HTMLInputElement || el instanceof w.HTMLSelectElement || el instanceof w.HTMLTextAreaElement)) throw new Error(name); el.value = text; return el; };
  const submit = () => form().dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
  const add = (s: string, fields: Record<string, string>) => { click(`[data-nx-new="${s}"]`); for (const [k, v] of Object.entries(fields)) value(k, v); submit(); };
  return { w, d, click, form, value, submit, add };
}
describe("Etapas 3–6 · comportamentos enterprise", () => {
  it("seleção, edição e exclusão atualizam a ficha sem perder os registros", () => {
    const x = open();
    x.add("pacientes", { nome: "Ana", diagnostico: "Reabilitação" });
    x.add("pacientes", { nome: "Bruno", convenio: "Particular" });
    x.click('[data-nx-select]:last-child');
    expect(x.d.querySelector("[data-nx-detail] h2")?.textContent).toBe("Ana");
    x.click('[data-nx-detail] [data-nx-edit]'); x.value("nome", "Ana Lima"); x.submit();
    expect(x.d.querySelector("[data-nx-detail]")?.textContent).toContain("Ana Lima");
    x.click('[data-nx-detail] [data-nx-del]');
    expect(x.d.querySelector("[data-nx-detail] h2")?.textContent).toBe("Bruno");
    expect(x.d.querySelectorAll("[data-nx-select]")).toHaveLength(1);
    x.w.close();
  });
  it("cronologia usa a data real e mantém narrativa completa", () => {
    const x = open();
    x.add("prontuarios", { paciente: "Ana", data: "2026-11-20", anotacoes: "Primeira avaliação" });
    x.add("prontuarios", { paciente: "Bruno", data: "2026-11-10", anotacoes: "Evolução registrada" });
    const events = x.d.querySelectorAll(".nx-event");
    expect(events[0]?.querySelector("time")?.getAttribute("datetime")).toBe("2026-11-20");
    expect(events[1]?.textContent).toContain("Evolução registrada");
    x.w.close();
  });
  it("busca combinada com etapa e avançar persistem o mesmo registro", () => {
    const x = open(); x.add("negocios", { cliente: "Ana", valor: "1.250,50", etapa: "Novo" });
    x.click('[data-col="Novo"] [data-nx-move]');
    expect(x.d.querySelector('[data-col="Ganho"] .nx-card strong')?.textContent).toBe("Ana");
    const filter = required(x.d.querySelector<HTMLSelectElement>('[data-nx-filter="negocios"]'));
    filter.value = "Novo"; filter.dispatchEvent(new x.w.Event("change", { bubbles: true }));
    expect(x.d.querySelectorAll('[data-nx-list="negocios"] .nx-card')).toHaveLength(0);
    filter.value = "Ganho"; filter.dispatchEvent(new x.w.Event("change", { bubbles: true }));
    expect(x.d.querySelectorAll('[data-nx-list="negocios"] .nx-card')).toHaveLength(1);
    expect(JSON.parse(x.w.localStorage.getItem("nx:clinica:negocios") ?? "[]")[0].valor).toBe(1250.5);
    expect(JSON.parse(x.w.localStorage.getItem("nx:clinica:negocios") ?? "[]")[0].etapa).toBe("Ganho"); x.w.close();
  });
  it("máscaras preservam CPF, DDD e centavos sem truncar digitação", () => {
    const x = open(); x.click('[data-nx-new="pacientes"]');
    const cpf = x.value("cpf", "12345678901"); cpf.dispatchEvent(new x.w.FocusEvent("focusout", { bubbles: true }));
    expect(cpf.value).toBe("123.456.789-01");
    const tel = x.value("telefone", "11988887777"); tel.dispatchEvent(new x.w.FocusEvent("focusout", { bubbles: true }));
    expect(tel.value).toBe("(11) 98888-7777"); x.w.close();
  });
  it("data impossível é rejeitada e não gera atividade", () => {
    const x = open(); x.click('[data-nx-new="prontuarios"]'); x.value("paciente", "Ana");
    const date = x.value("data", ""); if (!(date instanceof x.w.HTMLInputElement)) throw new Error("Data ausente");
    date.type = "text"; date.value = "2026-02-31"; x.submit();
    expect(x.w.localStorage.getItem("nx:clinica:prontuarios")).toBeNull(); x.w.close();
  });
  it("painel deriva contagens, atividade e distribuição dos registros, sem percentuais sem base", () => {
    const x = open(); x.add("negocios", { cliente: "Ana", valor: "250", etapa: "Ganho" });
    expect(x.d.querySelector('[data-kpi="negocios:count"]')?.textContent).toBe("1");
    expect(x.d.querySelector('[data-nx-feed]')?.textContent).toContain("Ana");
    expect(x.d.querySelector('[data-nx-distributions] progress[aria-label="Ganho"]')?.getAttribute("value")).toBe("1");
    expect(x.d.querySelector('[data-nx-spark="negocios"]')?.parentElement?.querySelector("small")?.textContent).not.toContain("%"); x.w.close();
  });
  it("selo de variação e gráfico de 30 dias nascem só de registros reais datados", () => {
    const ago = (days: number, i: number) => ({ id: `r${days}-${i}`, cliente: `C${i}`, valor: 100, etapa: "Novo", created_at: new Date(Date.now() - days * 86400000 - 3600000).toISOString() });
    const x = open({ negocios: [ago(0, 1), ago(2, 2), ago(5, 3), ago(8, 4), ago(12, 5)] });
    const card = required(x.d.querySelector('[data-nx-spark="negocios"]')?.parentElement);
    const pill = required(card.querySelector<HTMLElement>(".nx-delta"));
    expect(pill.hidden).toBe(false); expect(pill.textContent).toBe("↑ +50,0%"); expect(pill.dataset["dir"]).toBe("up");
    expect(card.querySelectorAll("svg circle")).toHaveLength(1); expect(card.querySelector("svg path")).not.toBeNull();
    const area = required(x.d.querySelector<HTMLElement>(".nx-area"));
    expect(area.hidden).toBe(false); expect(area.querySelector("[data-nx-area-total]")?.textContent).toBe("5 registros criados nos últimos 30 dias");
    expect(area.querySelectorAll("svg circle")).toHaveLength(2); x.w.close();
    const y = open({ negocios: [ago(1, 1)] });
    expect(required(y.d.querySelector<HTMLElement>('[data-nx-spark="negocios"]')?.parentElement?.querySelector<HTMLElement>(".nx-delta")).hidden).toBe(true);
    const empty = open();
    expect(required(empty.d.querySelector<HTMLElement>(".nx-area")).hidden).toBe(true); expect(empty.d.querySelector(".nx-area svg")?.innerHTML).toBe(""); y.w.close(); empty.w.close();
  });
  it("exportação protege células executáveis e inclui somente o filtro atual", async () => {
    const x = open(); x.add("negocios", { cliente: "=HYPERLINK(1)", valor: "250", etapa: "Ganho" });
    x.add("negocios", { cliente: "Outro", valor: "100", etapa: "Novo" });
    const filter = required(x.d.querySelector<HTMLSelectElement>('[data-nx-filter="negocios"]')); filter.value = "Ganho"; filter.dispatchEvent(new x.w.Event("change", { bubbles: true }));
    const artifact: { blob: Blob | null } = { blob: null };
    Object.defineProperty(x.w, "Blob", { value: Blob });
    x.w.URL.createObjectURL = (blob: Blob) => { artifact.blob = blob; return "blob:test"; };
    x.w.URL.revokeObjectURL = () => {};
    x.w.HTMLAnchorElement.prototype.click = () => {};
    x.click('[data-nx-export="negocios"]');
    const csv = await required(artifact.blob).text();
    expect(csv).toContain("'=HYPERLINK(1)"); expect(csv).toContain('"250"'); expect(csv).not.toContain("Outro"); x.w.close();
  });
});
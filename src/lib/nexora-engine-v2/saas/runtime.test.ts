import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import { parseRequirements } from "../structure";
import { nativeSemanticPlan } from "./semantic-contract";
import { auditCompiledApp, compileSemanticApp } from "./visual-compiler";
import { SAAS_RUNTIME } from "./runtime";

const prompt = "Clínica Horizonte. Pacientes (Nome, E-mail, Telefone). Orçamentos (Paciente, Valor, Etapa: Enviado/Aprovado/Recusado).";
const plan = nativeSemanticPlan(parseRequirements(prompt));
const html = compileSemanticApp({ brand: "Clínica Horizonte", prompt, plan })!;

function open(hash: string) {
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://app.test/" + hash });
  const w = dom.window as any, d = w.document as Document;
  w.confirm = () => true;
  const dlgForm = () => d.querySelector("dialog.nx-dlg form") as HTMLFormElement;
  const submit = () => dlgForm().dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
  const err = (name: string) => (dlgForm().elements.namedItem(name) as HTMLElement).closest(".nx-f")!.querySelector(".nx-err")!;
  return { w, d, dlgForm, submit, err };
}

describe("micro-runtime do app compilado (etapa 4)", () => {
  it("só o runtime nativo íntegro passa na auditoria", () => {
    expect(html).not.toMatch(/<\/script[^>]*>[\s\S]*<\/script[\s\S]*<\/script/);
    expect(auditCompiledApp(html, plan, prompt)).toEqual([]);
    expect(auditCompiledApp(html.replace(SAAS_RUNTIME, SAAS_RUNTIME + "fetch('//x')"), plan, prompt)).toContain("Script executável não permitido.");
  });

  it("cadastro: campo obrigatório e e-mail inválido bloqueiam; válido salva, conta e some o vazio", () => {
    const { w, d, dlgForm, submit, err } = open("#s-ent_pacientes");
    (d.querySelector('[data-nx-new="pacientes"]') as HTMLElement).click();
    expect(d.querySelector("dialog.nx-dlg")!.hasAttribute("open")).toBe(true);
    submit();
    expect(err("nome").textContent).toBe("Informe nome.");
    const f = dlgForm(); (f.elements.namedItem("nome") as HTMLInputElement).value = "Ana Souza";
    (f.elements.namedItem("e_mail") as HTMLInputElement).value = "ana@";
    submit();
    expect(err("e_mail").textContent).toBe("E-mail inválido.");
    expect(w.localStorage.getItem("nx:clinica-horizonte:pacientes")).toBeNull();
    (f.elements.namedItem("e_mail") as HTMLInputElement).value = "ana@clinica.com.br"; submit();
    expect(d.querySelector("dialog.nx-dlg")!.hasAttribute("open")).toBe(false);
    expect(d.querySelectorAll('[data-nx-list="pacientes"] tbody tr').length).toBe(1);
    expect((d.querySelector('[data-nx-list="pacientes"] [data-nx-empty]') as HTMLElement).hidden).toBe(true);
    expect(d.querySelector("#s-ent_pacientes [data-nx-count]")!.textContent).toBe("1 registro");
    expect(JSON.parse(w.localStorage.getItem("nx:clinica-horizonte:pacientes"))[0].nome).toBe("Ana Souza");
  });

  it("validação em tempo real depois que o campo é visitado", () => {
    const { w, d, dlgForm, err } = open("#s-ent_pacientes");
    (d.querySelector('[data-nx-new="pacientes"]') as HTMLElement).click();
    const tel = dlgForm().elements.namedItem("telefone") as HTMLInputElement;
    tel.value = "1234"; tel.dispatchEvent(new w.FocusEvent("focusout", { bubbles: true }));
    expect(err("telefone").textContent).toBe("Informe DDD e número.");
    tel.value = "(11) 98888-7777"; tel.dispatchEvent(new w.Event("input", { bubbles: true }));
    expect((err("telefone") as HTMLElement).hidden).toBe(true);
  });

  it("busca, edição e exclusão", () => {
    const { w, d, dlgForm, submit } = open("#s-ent_pacientes");
    for (const n of ["Ana", "Bruno"]) {
      (d.querySelector('[data-nx-new="pacientes"]') as HTMLElement).click();
      (dlgForm().elements.namedItem("nome") as HTMLInputElement).value = n; submit();
    }
    const q = d.querySelector('[data-nx-q="pacientes"]') as HTMLInputElement;
    q.value = "bru"; q.dispatchEvent(new w.Event("input", { bubbles: true }));
    expect(d.querySelectorAll('[data-nx-list="pacientes"] tbody tr').length).toBe(1);
    q.value = "zzz"; q.dispatchEvent(new w.Event("input", { bubbles: true }));
    expect((d.querySelector("[data-nx-none]") as HTMLElement).hidden).toBe(false);
    q.value = ""; q.dispatchEvent(new w.Event("input", { bubbles: true }));
    (d.querySelector("[data-nx-edit]") as HTMLElement).click();
    expect((dlgForm().elements.namedItem("nome") as HTMLInputElement).value).toBe("Bruno");
    (dlgForm().elements.namedItem("nome") as HTMLInputElement).value = "Bruno Lima"; submit();
    expect(d.querySelectorAll('[data-nx-list="pacientes"] tbody tr').length).toBe(2);
    expect(d.querySelector('[data-nx-list="pacientes"] tbody')!.textContent).toContain("Bruno Lima");
    (d.querySelector("[data-nx-del]") as HTMLElement).click();
    (d.querySelector("[data-nx-del]") as HTMLElement).click();
    expect((d.querySelector('[data-nx-list="pacientes"] [data-nx-empty]') as HTMLElement).hidden).toBe(false);
  });

  it("valor negativo é recusado; valor brasileiro vira número e o cartão entra na etapa certa", () => {
    const { w, d, dlgForm, submit, err } = open("#s-ent_orcamentos");
    (d.querySelector('[data-nx-new="orcamentos"]') as HTMLElement).click();
    const f = dlgForm(); (f.elements.namedItem("paciente") as HTMLInputElement).value = "Ana";
    (f.elements.namedItem("valor") as HTMLInputElement).value = "-5"; submit();
    expect(err("valor").textContent).toBe("O valor não pode ser negativo.");
    (f.elements.namedItem("valor") as HTMLInputElement).value = "1.250,50";
    (f.elements.namedItem("etapa") as HTMLSelectElement).value = "Aprovado"; submit();
    expect(JSON.parse(w.localStorage.getItem("nx:clinica-horizonte:orcamentos"))[0].valor).toBe(1250.5);
    expect(d.querySelector('[data-col="Aprovado"] .nx-card')!.textContent).toContain("Ana");
    expect(d.querySelector('[data-col="Enviado"] .nx-card')).toBeNull();
    expect(d.querySelector('[data-kpi="orcamentos:count"]')!.textContent).toBe("1");
  });

  it("entrar exige e-mail válido e senha de 6+ caracteres", () => {
    const { w, d } = open("#s-conta");
    const a = d.querySelector("[data-nx-login]") as HTMLAnchorElement;
    const ev = new w.MouseEvent("click", { bubbles: true, cancelable: true });
    a.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(d.querySelector("#s-conta .nx-err:not([hidden])")!.textContent).toBe("E-mail inválido.");
  });
});

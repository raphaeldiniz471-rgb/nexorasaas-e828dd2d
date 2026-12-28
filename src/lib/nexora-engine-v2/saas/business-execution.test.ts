import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import { attachmentMime } from "@/lib/app-attachments";
import { planningHold, planningWarnings } from "./business-contract";
import { businessBindings, ruleMatches } from "./business-execution";
import { manifest, prompt } from "./business-execution.fixture";
import { normalizeSemanticPlan } from "./semantic-contract";
import { compileSemanticApp } from "./visual-compiler";

function plan() {
  const r = normalizeSemanticPlan(manifest(), prompt);
  if (!r.ok) throw new Error(r.issues.join("; "));
  return r.plan;
}
function open() {
  const p = plan(), html = compileSemanticApp({ brand: "LocaMaq", prompt, plan: p });
  if (!html) throw new Error("Contrato inválido");
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://locamaq.test/#s-contratos", beforeParse(w) { w.scrollTo = () => {}; w.confirm = () => true; w.matchMedia = () => ({ matches: false }) as MediaQueryList; } });
  const w = dom.window, d = w.document, slug = (label: string) => p.requirements.entities.find((e) => e.label === label)?.slug ?? "";
  const store = (w as unknown as { nxStore: { put: (s: string, r: Record<string, unknown>) => boolean; del: (s: string, id: string) => boolean; list: (s: string) => Array<Record<string, unknown>> } }).nxStore;
  return { p, w, d, store, slug, b: businessBindings(p.semantic.business, p.requirements) };
}

describe("execução das capacidades de negócio", () => {
  it("vínculo vira seletor real e recusa registro inexistente", () => {
    const x = open(), relation = x.b.relations.find((r) => r.id === "contrato_maquina");
    if (!relation) throw new Error("Vínculo ausente");
    x.store.put(relation.to, { id: "m1", nome: "Escavadeira" });
    x.d.querySelector<HTMLButtonElement>(`[data-nx-new="${relation.from}"]`)?.click();
    const select = x.d.querySelector<HTMLSelectElement>(`dialog form [name="${relation.field}"]`);
    expect(select?.tagName).toBe("SELECT");
    expect([...(select?.options ?? [])].map((o) => o.textContent)).toContain("Escavadeira");
    expect(x.store.put(relation.from, { id: "c1", titulo: "Contrato", [relation.field]: "inexistente" })).toBe(false);
    expect(x.store.put(relation.from, { id: "c1", titulo: "Contrato", [relation.field]: "m1" })).toBe(true);
    expect(x.d.querySelector("#s-contratos")?.textContent).toContain("Escavadeira");
    x.w.close();
  });
  it("busca encontra o registro pelo nome do vínculo, não pelo identificador", () => {
    const x = open(), relation = x.b.relations.find((r) => r.id === "contrato_maquina");
    if (!relation) throw new Error("Vínculo ausente");
    x.store.put(relation.to, { id: "m1", nome: "Escavadeira" }); x.store.put(relation.to, { id: "m2", nome: "Guindaste" });
    x.store.put(relation.from, { id: "c1", titulo: "Obra Norte", [relation.field]: "m1" }); x.store.put(relation.from, { id: "c2", titulo: "Obra Sul", [relation.field]: "m2" });
    const q = x.d.querySelector<HTMLInputElement>("#s-contratos [data-nx-q]");
    if (!q) throw new Error("Busca ausente");
    q.value = "guindaste"; q.dispatchEvent(new x.w.Event("input", { bubbles: true }));
    const cards = [...x.d.querySelectorAll("#s-contratos .nx-synth-record")];
    expect(cards).toHaveLength(1); expect(cards[0]?.textContent).toContain("Obra Sul");
    x.w.close();
  });
  it("ficha do registro principal lista só os vinculados dele e cria novo já vinculado", () => {
    const x = open(), relation = x.b.relations.find((r) => r.id === "contrato_maquina");
    if (!relation) throw new Error("Vínculo ausente");
    x.store.put(relation.to, { id: "m1", nome: "Escavadeira" }); x.store.put(relation.to, { id: "m2", nome: "Guindaste" });
    x.store.put(relation.from, { id: "c1", titulo: "Obra Norte", [relation.field]: "m1" }); x.store.put(relation.from, { id: "c2", titulo: "Obra Sul", [relation.field]: "m2" }); x.store.put(relation.from, { id: "c3", titulo: "Obra Leste", [relation.field]: "m1" });
    const btn = x.d.querySelector<HTMLButtonElement>(`[data-nx-related="contrato_maquina"][data-parent="m1"]`);
    expect(btn?.textContent).toMatch(/· 2$/);
    expect(x.d.querySelector(`[data-nx-related="contrato_maquina"][data-parent="m2"]`)?.textContent).toMatch(/· 1$/);
    btn?.click();
    const body = x.d.querySelector(".nx-business-body");
    expect(body?.querySelectorAll(".nx-business-item")).toHaveLength(2);
    expect(body?.textContent).toContain("Obra Norte"); expect(body?.textContent).toContain("Obra Leste"); expect(body?.textContent).not.toContain("Obra Sul");
    x.store.del(relation.from, "c3");
    expect(x.d.querySelectorAll(".nx-business-body .nx-business-item")).toHaveLength(1);
    x.d.querySelector<HTMLButtonElement>("[data-business-new]")?.click();
    expect(x.d.querySelector<HTMLSelectElement>(`dialog form [name="${relation.field}"]`)?.value).toBe("m1");
    x.w.close();
  });
  it("não exclui registro principal que ainda possui vínculos", () => {
    const x = open(), relation = x.b.relations[0];
    if (!relation) throw new Error("Vínculo ausente");
    x.store.put(relation.to, { id: "m1", nome: "Escavadeira" });
    x.store.put(relation.from, { id: "c1", titulo: "Contrato", [relation.field]: "m1" });
    expect(x.store.del(relation.to, "m1")).toBe(false);
    expect(x.store.del(relation.from, "c1")).toBe(true);
    expect(x.store.del(relation.to, "m1")).toBe(true);
    x.w.close();
  });
  it("checklist salva o item marcado e desmarcado na vistoria correta", () => {
    const x = open(), c = x.b.checklists[0], relation = x.b.relations.find((r) => r.to === c?.parent);
    if (!c || !relation) throw new Error("Checklist ausente");
    x.store.put(relation.to, { id: "m1", nome: "Escavadeira" });
    x.store.put(c.parent, { id: "v1", titulo: "Entrega", [relation.field]: "m1" });
    x.store.put(c.entity, { id: "i1", [c.item]: "Pneus", [c.parentField]: "v1", [c.checked]: c.unchecked });
    x.d.querySelector<HTMLButtonElement>(`[data-nx-checklist="${c.id}"][data-parent="v1"]`)?.click();
    const box = x.d.querySelector<HTMLInputElement>('[data-business-check][data-record="i1"]');
    if (!box) throw new Error("Item ausente");
    box.checked = true; box.dispatchEvent(new x.w.Event("change", { bubbles: true }));
    expect(x.store.list(c.entity)[0]?.[c.checked]).toBe(c.value);
    const again = x.d.querySelector<HTMLInputElement>('[data-business-check][data-record="i1"]');
    if (!again?.checked) throw new Error("Item marcado não redesenhado");
    again.checked = false; again.dispatchEvent(new x.w.Event("change", { bubbles: true }));
    expect(x.store.list(c.entity)[0]?.[c.checked]).toBe(c.unchecked);
    x.w.close();
  });
  it("item do checklist com campo chamado Item é cadastrado pela própria vistoria", () => {
    const x = open(), c = x.b.checklists[0], relation = x.b.relations.find((r) => r.to === c?.parent);
    if (!c || !relation) throw new Error("Checklist ausente");
    x.store.put(relation.to, { id: "m1", nome: "Escavadeira" }); x.store.put(c.parent, { id: "v1", titulo: "Entrega", [relation.field]: "m1" });
    x.d.querySelector<HTMLButtonElement>(`[data-nx-checklist="${c.id}"][data-parent="v1"]`)?.click();
    x.d.querySelector<HTMLButtonElement>("[data-business-add]")?.click();
    const form = [...x.d.querySelectorAll<HTMLFormElement>("dialog form")].pop(), item = form?.elements.namedItem(c.item);
    if (!form || !(item instanceof x.w.HTMLInputElement)) throw new Error("Formulário ausente");
    item.value = "Pneus"; form.dispatchEvent(new x.w.Event("submit", { bubbles: true, cancelable: true }));
    expect(x.store.list(c.entity)[0]).toMatchObject({ [c.item]: "Pneus", [c.parentField]: "v1", [c.checked]: c.unchecked });
    x.w.close();
  });
  it("alerta aparece só quando horímetro atinge a próxima revisão escrita no registro", () => {
    const x = open(), rule = x.b.rules[0];
    if (!rule?.field) throw new Error("Regra ausente");
    x.store.put(rule.entity, { id: "m1", nome: "Escavadeira", [rule.left]: 499, [rule.field]: 500 });
    expect(x.d.querySelector(".nx-business-alert")).toBeNull();
    x.store.put(rule.entity, { id: "m1", nome: "Escavadeira", [rule.left]: 500, [rule.field]: 500 });
    expect(x.d.querySelector(".nx-business-alert")?.textContent).toBe("Revisão necessária");
    expect(ruleMatches(rule, { [rule.left]: null, [rule.field]: 500 })).toBe(false);
    x.w.close();
  });
  it("fila mantém o cadastro principal antes do vinculado mesmo após edição", () => {
    const x = open(), relation = x.b.relations[0];
    if (!relation) throw new Error("Vínculo ausente");
    const html = compileSemanticApp({ brand: "LocaMaq", prompt, plan: { ...x.p, requirements: { ...x.p.requirements, tables: Object.fromEntries(x.p.requirements.entities.map((e) => [e.slug, `sx_v2abc_${e.slug}`])) } } });
    if (!html) throw new Error("Contrato inválido");
    const project = "11111111-1111-4111-8111-111111111111", token = Buffer.from(JSON.stringify({ p: project, k: "s", u: "u1", x: 9999999999 })).toString("base64url") + ".sig";
    const dom = new JSDOM(html.replace("</head>", `<meta name="nx-app" content="${project}" data-api="https://api.test"></head>`), { runScripts: "dangerously", url: "https://locamaq.test/#s-contratos", beforeParse(w) { w.scrollTo = () => {}; w.localStorage.setItem(`nx-sess:${project}`, JSON.stringify({ s: token })); w.fetch = (() => new Promise(() => {})) as unknown as typeof fetch; } });
    const s = (dom.window as unknown as { nxStore: typeof x.store }).nxStore;
    s.put(relation.to, { id: "parent", nome: "A" }); s.put(relation.to, { id: "other", nome: "B" }); s.put(relation.from, { id: "child", titulo: "C", [relation.field]: "other" }); s.put(relation.to, { id: "other", nome: "B2" });
    const queue = JSON.parse(Object.entries(dom.window.localStorage).find(([k]) => k.endsWith("~q"))?.[1] ?? "[]") as Array<{ id: string }>;
    expect(queue.map((q) => q.id)).toEqual(["parent", "other", "child", "other"]);
    // Repointing the child to a parent created later must not jump ahead of that parent.
    s.put(relation.to, { id: "late", nome: "L" }); s.put(relation.from, { id: "child", titulo: "C", [relation.field]: "late" }); s.put(relation.from, { id: "child", titulo: "C2", [relation.field]: "late" });
    const after = JSON.parse(Object.entries(dom.window.localStorage).find(([k]) => k.endsWith("~q"))?.[1] ?? "[]") as Array<{ id: string; row?: { titulo?: string } }>;
    expect(after.map((q) => q.id)).toEqual(["parent", "other", "child", "other", "late", "child"]);
    expect(after.at(-1)?.row?.titulo).toBe("C2");
    dom.window.close(); x.w.close();
  });
  it("aceita somente bytes reais de imagem/PDF e libera capacidades instaladas", () => {
    expect(attachmentMime(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]))).toBe("application/pdf");
    expect(attachmentMime(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    const p = plan();
    expect(planningHold(p.semantic)).toBeNull();
    p.semantic.business?.rules.forEach((r) => { r.when = "scheduled"; });
    expect(planningHold(p.semantic)).toBeNull();
    expect(planningWarnings(p.semantic)).toHaveLength(1);
    expect(businessBindings(p.semantic.business, p.requirements).rules).toEqual([]);
    const r = manifest().business.rules[0];
    if (!r) throw new Error("Regra ausente");
    const binding = businessBindings(manifest().business, p.requirements).rules[0];
    if (!binding) throw new Error("Vínculo de regra ausente");
    expect(ruleMatches({ ...binding, when: "scheduled" }, { [binding.left]: 1000, ...(binding.field ? { [binding.field]: 500 } : {}) })).toBe(false);
  });
});

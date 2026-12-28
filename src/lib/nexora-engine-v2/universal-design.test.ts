import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import { compileUniversalProject, type CompileUniversalInput } from "./universal-compiler";
import { buildUniversalIR } from "./ir/builder";
import type { UniversalIR } from "./ir/schema";
import { resolveCapabilities, CAPABILITY_REGISTRY, type CapabilityId } from "./capabilities/registry";
import { designSignature, universalDesign } from "./universal/design";
import { runUniversalEngine } from "./universal-engine";

/** Management contract: three linked cadastros behind the owner's access. */
function managementIR(access: "owner" | "public" = "owner"): UniversalIR {
  const base = buildUniversalIR({ prompt: "Crie um site institucional para Aurora" });
  const r = resolveCapabilities(["records.crud", "dashboard.metrics"] as CapabilityId[]);
  const text = (name: string, label: string, required = false) => ({ name, label, type: "text" as const, required });
  const entities: UniversalIR["entities"] = [
    { slug: "clientes", label: "Clientes", singular: "Cliente", view: "table", relations: [], fields: [text("nome", "Nome", true), { name: "email", label: "E-mail", type: "email", required: false }] },
    { slug: "pedidos", label: "Pedidos", singular: "Pedido", view: "kanban", relations: [{ field: "cliente", targetEntity: "clientes", cardinality: "many_to_one", onDelete: "restrict" }], fields: [text("titulo", "Título", true), text("cliente", "Cliente"), { name: "etapa", label: "Etapa", type: "status", required: true, options: ["Novo", "Em preparo", "Entregue"] }, { name: "valor", label: "Valor", type: "money", required: false }] },
    { slug: "notas", label: "Notas", singular: "Nota", view: "timeline", relations: [{ field: "cliente", targetEntity: "clientes", cardinality: "many_to_one", onDelete: "set_null" }], fields: [text("texto", "Texto", true), text("cliente", "Cliente")] },
  ];
  const screens: UniversalIR["screens"] = [
    { id: "dashboard", path: "/", label: "Painel", access, blocks: ["dashboard"], entitySlug: null },
    ...entities.map(e => ({ id: e.slug, path: `/${e.slug}`, label: e.label, access, blocks: ["records" as const], entitySlug: e.slug })),
  ];
  return {
    ...base, flows: [], entities, screens,
    meta: { ...base.meta, primaryKind: "saas" },
    modules: r.blocks.map(block => ({ id: `mod_${block}`, block, label: block, capabilities: r.resolved.filter(c => CAPABILITY_REGISTRY[c].block === block), entitySlugs: block === "records" ? entities.map(e => e.slug) : [], screenIds: block === "records" ? entities.map(e => e.slug) : block === "dashboard" ? ["dashboard"] : [] })),
    permissions: { mode: "role_based", roles: ["owner"], privateRecordsByDefault: true, serverAuthRequired: true, tenantIsolation: true },
    capabilities: { requested: r.requested, resolved: r.resolved, autoAdded: r.autoAdded, serverEnforced: r.serverEnforced, unmetConditions: [] },
  };
}
function compile(input: CompileUniversalInput) {
  const res = compileUniversalProject(input);
  if (!res.ok) throw new Error(res.issues.join("; "));
  return res.project;
}
function boot(html: string, storage: Record<string, string> = {}) {
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://app.test/", beforeParse(w) { for (const [k, v] of Object.entries(storage)) w.localStorage.setItem(k, v); } });
  const w = dom.window, d = w.document;
  return {
    w, d,
    $: <T extends Element = HTMLElement>(sel: string) => d.querySelector<T>(sel)!,
    all: <T extends Element = HTMLElement>(sel: string) => [...d.querySelectorAll<T>(sel)],
    text: (sel: string) => (d.querySelector(sel)?.textContent ?? "").replace(/\u00a0/g, " "),
    set: (name: string, value: string) => { d.querySelector<HTMLInputElement>(`[data-nx-mount="records"] [name="${name}"]`)!.value = value; },
    save: () => d.querySelector<HTMLButtonElement>('[data-nx-action="save_record"]')!.click(),
    dump: () => Object.fromEntries(Array.from({ length: w.localStorage.length }, (_, i) => { const k = w.localStorage.key(i)!; return [k, w.localStorage.getItem(k)!]; })),
  };
}
const preview = (id: string, storage: Record<string, string> = {}) => boot(compile({ ir: managementIR(), runtime: { projectKey: "aurora", privatePreview: true } }).screens.find(s => s.id === id)!.html, storage);

describe("Motor Universal — design próprio por projeto", () => {
  const PROMPTS = [
    "Crie um site institucional para a Clínica Vida Plena com seções Sobre, Serviços e Contato",
    "Crie uma loja virtual chamada Casa Tupi. Produtos: Tapete R$ 190,00, Vaso R$ 59,90, Manta R$ 120,00, Cesto R$ 45,00",
    "Crie um aplicativo de rotina chamado Foco Diário com beber água, treinar e ler",
    "Crie um site para a Barbearia Navalha com agendamento. Serviços: Corte R$ 40, Barba R$ 30",
    "Crie um sistema SaaS chamado OficinaPro com cadastros: Clientes (nome, telefone), Veículos (placa, modelo), Ordens (descrição, valor, status)",
    "Crie um site para o Estúdio Lume de fotografia com portfólio e contato",
  ];
  it("é determinístico e dá silhuetas diferentes a projetos diferentes", () => {
    const sig = (p: string) => { const ir = buildUniversalIR({ prompt: p }); return designSignature(universalDesign(ir, p)); };
    for (const p of PROMPTS) expect(sig(p)).toBe(sig(p));
    expect(new Set(PROMPTS.map(sig)).size).toBeGreaterThanOrEqual(5);
  });
  it("texto do dono vence a escolha derivada, e a direção explícita vence o texto", () => {
    const ir = managementIR("public");
    expect(universalDesign(ir, "quero menu lateral e visual minimalista bem espaçoso").shell).toBe("sidebar");
    expect(universalDesign(ir, "quero menu lateral e visual minimalista bem espaçoso")).toMatchObject({ cards: "outline", density: "airy" });
    expect(universalDesign(ir, "quero barra inferior e botões arredondados")).toMatchObject({ shell: "tabbar", buttons: "pill" });
    expect(universalDesign(ir, "quero menu lateral", { shell: "topbar", catalog: "bento" })).toMatchObject({ shell: "topbar", catalog: "bento" });
  });
  it("não usa barra inferior com mais de cinco destinos nem menu lateral com uma só tela", () => {
    const many = managementIR("public");
    many.screens.push({ id: "extra_a", path: "/extra_a", label: "Extra A", access: "public", blocks: ["dashboard"], entitySlug: null }, { id: "extra_b", path: "/extra_b", label: "Extra B", access: "public", blocks: ["dashboard"], entitySlug: null });
    expect(universalDesign(many, "", { shell: "tabbar" }).shell).toBe("topbar");
    const one = buildUniversalIR({ prompt: "Crie um site institucional para Aurora" });
    one.screens = one.screens.slice(0, 1);
    expect(universalDesign(one, "", { shell: "sidebar" }).shell).toBe("topbar");
  });
  it("recusa direção desconhecida em vez de aplicar um padrão", () => {
    const res = compileUniversalProject({ ir: managementIR(), design: { shell: "mega" } as never });
    expect(res.ok).toBe(false);
  });
  it("marca cada tela com a direção e abre a página inicial com título e descrição uma única vez", () => {
    const run = runUniversalEngine({ prompt: PROMPTS[0]!, design: { hero: "band", cards: "tinted" } });
    if (!run.ok) throw new Error(run.issues.join("; "));
    const home = new JSDOM(run.project.screens.find(s => s.path === "/")!.html).window.document;
    expect(home.body.getAttribute("data-nu-hero")).toBe("band");
    expect(home.body.getAttribute("data-nu-cards")).toBe("tinted");
    expect(home.body.getAttribute("data-nu-design")).toBe(designSignature(run.project.design));
    expect(home.querySelectorAll("h1")).toHaveLength(1);
    expect(home.querySelector(".nu-hero h1")).not.toBeNull();
    expect(home.querySelectorAll(".nu-lead").length).toBeLessThanOrEqual(1);
    for (const s of run.project.screens) expect(new JSDOM(s.html).window.document.body.getAttribute("data-nu-design")).toBe(designSignature(run.project.design));
  });
  it("aceita só foto https do dono e libera imagens na política apenas quando há foto", () => {
    const ir = buildUniversalIR({ prompt: PROMPTS[1]! });
    const none = compile({ ir, content: { catalog: [{ id: "tapete", title: "Tapete", price: 190 }] }, runtime: { projectKey: "tupi" } });
    expect(none.screens[0]!.html).toContain("img-src data:;");
    expect(none.screens.every(s => !/<img/.test(s.html))).toBe(true);
    const withPhoto = compile({ ir, content: { cover: "https://cdn.test/capa.jpg", catalog: [{ id: "tapete", title: "Tapete", price: 190, image: "https://cdn.test/tapete.jpg" }] }, runtime: { projectKey: "tupi" } });
    const html = withPhoto.screens.map(s => s.html).join("");
    expect(html).toContain("img-src data: https:;");
    expect(html).toContain('<img src="https://cdn.test/tapete.jpg" alt="Tapete"');
    for (const bad of ["javascript:alert(1)", "data:image/svg+xml,<svg onload=alert(1)>", "http://cdn.test/a.jpg", 'https://cdn.test/a.jpg" onerror="alert(1)', "/local.png"]) {
      expect(compileUniversalProject({ ir, content: { cover: bad } }).ok).toBe(false);
      expect(compileUniversalProject({ ir, content: { catalog: [{ id: "tapete", title: "Tapete", image: bad }] } }).ok).toBe(false);
    }
  });
});

describe("Motor Universal — telas de gestão e cadastros livres", () => {
  it("mantém a área privada fechada por padrão e só abre a prévia de gestão quando pedida", () => {
    const closed = compile({ ir: managementIR(), runtime: { projectKey: "aurora" } });
    for (const s of closed.screens) { expect(s.protected).toBe(true); expect(s.devicePreview).toBe(false); expect(s.html).not.toContain("<script id=\"nx-universal-runtime\">"); expect(s.html).not.toContain("<input"); }
    const open = compile({ ir: managementIR(), runtime: { projectKey: "aurora", privatePreview: true } });
    for (const s of open.screens) { expect(s.protected).toBe(false); expect(s.devicePreview).toBe(true); expect(s.html).toContain("qualquer pessoa com este aparelho pode ver"); }
    expect(open.warnings.join(" ")).toContain("não é isolamento entre usuários");
    expect(open.warnings.join(" ")).toContain('Notas: a visão "timeline"');
    expect(open.bindings.find(b => b.capability === "records.crud")!.execution).toBe("pending_server");
  });
  it("cria, busca, edita e soma registros em tabela sem perder o identificador", () => {
    const b = preview("clientes");
    expect(b.$("details.nu-new").hasAttribute("open")).toBe(true);
    b.set("nome", "Ana Lima"); b.set("email", "ana@teste.com"); b.save();
    b.set("nome", "Bruno Sá"); b.save();
    expect(b.all("table tbody tr[data-nx-record]")).toHaveLength(2);
    expect(b.text("[data-nx-count]")).toBe("2 registros");
    const id = b.$("tr[data-nx-record]").getAttribute("data-nx-record");
    b.$<HTMLButtonElement>("tr[data-nx-record] [data-nx-edit]").click();
    expect(b.$<HTMLInputElement>('[name="nome"]').value).toBe("Ana Lima");
    expect(b.text('[data-nx-action="save_record"]')).toBe("Salvar alterações");
    b.set("nome", "Ana Lima Souza"); b.save();
    expect(b.all("tr[data-nx-record]")).toHaveLength(2);
    expect(b.$("tr[data-nx-record]").getAttribute("data-nx-record")).toBe(id);
    expect(b.text("tr[data-nx-record]")).toContain("Ana Lima Souza");
    expect(b.text("tr[data-nx-record]")).toContain("ana@teste.com");
    const q = b.$<HTMLInputElement>("[data-nx-search]"); q.value = "bruno"; q.dispatchEvent(new b.w.Event("input"));
    expect(b.all("tr[data-nx-record]")).toHaveLength(1);
    expect(b.text("[data-nx-count]")).toBe("1 de 2");
    q.value = "zzz"; q.dispatchEvent(new b.w.Event("input"));
    expect(b.text(".nu-list")).toContain("Nenhum registro corresponde à busca");
  });
  it("quadro por etapa: vínculo só com registro existente, mover etapa, filtro e total real", () => {
    const c = preview("clientes"); c.set("nome", "Ana Lima"); c.save();
    const b = preview("pedidos", c.dump());
    const link = b.$<HTMLSelectElement>('[name="cliente"]');
    expect([...link.options].map(o => o.textContent)).toEqual(["Selecione", "Ana Lima"]);
    b.set("titulo", "Bolo"); link.value = link.options[1]!.value; b.set("valor", "150.50"); b.save();
    b.set("titulo", "Torta"); b.set("valor", "49.50"); b.$<HTMLSelectElement>('[name="etapa"]').value = "Entregue"; b.save();
    expect(b.all("[data-nx-col]").map(x => x.querySelector("h3")!.textContent)).toEqual(["Novo · 1", "Em preparo · 0", "Entregue · 1"]);
    expect(b.text('[data-nx-col="Novo"] [data-nx-record]')).toContain("Ana Lima");
    expect(b.text('[data-nx-sum="valor"]')).toContain("R$ 200,00");
    b.all<HTMLButtonElement>('[data-nx-col="Novo"] [data-nx-record] button').find(x => x.textContent === "Em preparo →")!.click();
    expect(b.all("[data-nx-col]").map(x => x.querySelector("h3")!.textContent)).toEqual(["Novo · 0", "Em preparo · 1", "Entregue · 1"]);
    const f = b.$<HTMLSelectElement>("[data-nx-filter]"); f.value = "Entregue"; f.dispatchEvent(new b.w.Event("change"));
    expect(b.all("[data-nx-record]")).toHaveLength(1);
    expect(b.text('[data-nx-sum="valor"]')).toContain("R$ 49,50");
    const stored = JSON.parse(b.w.localStorage.getItem("nxu:aurora:rec:pedidos")!) as Array<{ v: Record<string, unknown> }>;
    expect(stored.map(r => r.v["valor"])).toEqual([15050, 4950]);
    link.appendChild(Object.assign(b.d.createElement("option"), { value: "RFALSO", textContent: "x" })); link.value = "RFALSO";
    b.set("titulo", "Pão"); b.save();
    expect(b.text(".nu-status")).toContain("Cliente precisa ser um registro existente");
    expect(JSON.parse(b.w.localStorage.getItem("nxu:aurora:rec:pedidos")!)).toHaveLength(2);
  });
  it("exclusão respeita vínculos: recusa quando restrito e limpa quando permitido", () => {
    const c = preview("clientes"); c.set("nome", "Ana Lima"); c.save();
    const idAna = c.$("[data-nx-record]").getAttribute("data-nx-record")!;
    const n = preview("notas", c.dump()); n.set("texto", "Ligar amanhã"); n.$<HTMLSelectElement>('[name="cliente"]').value = idAna; n.save();
    expect(n.all("ul.nu-lines [data-nx-record]")).toHaveLength(1);
    const p = preview("pedidos", n.dump()); p.set("titulo", "Bolo"); p.$<HTMLSelectElement>('[name="cliente"]').value = idAna; p.save();
    const blocked = preview("clientes", p.dump());
    blocked.$<HTMLButtonElement>("[data-nx-del]").click(); blocked.$<HTMLButtonElement>("[data-nx-del]").click();
    expect(blocked.text(".nu-status")).toContain("há registros de Pedidos ligados");
    expect(blocked.all("[data-nx-record]")).toHaveLength(1);
    const withoutOrder = { ...p.dump(), "nxu:aurora:rec:pedidos": "[]" };
    const free = preview("clientes", withoutOrder);
    free.$<HTMLButtonElement>("[data-nx-del]").click(); free.$<HTMLButtonElement>("[data-nx-del]").click();
    expect(free.all("[data-nx-record]")).toHaveLength(0);
    const notes = JSON.parse(free.w.localStorage.getItem("nxu:aurora:rec:notas")!) as Array<{ v: Record<string, unknown> }>;
    expect(notes).toHaveLength(1);
    expect(notes[0]!.v["cliente"]).toBeUndefined();
    expect(notes[0]!.v["texto"]).toBe("Ligar amanhã");
  });
  it("painel mostra só contagens, somas e etapas reais dos cadastros", () => {
    const empty = preview("dashboard");
    expect(empty.all(".nu-metrics dd").map(x => x.textContent)).toEqual(["0", "0", "0"]);
    expect(empty.all("[data-nx-bars]")).toHaveLength(0);
    const p = preview("pedidos"); p.set("titulo", "Bolo"); p.set("valor", "150.50"); p.save(); p.set("titulo", "Torta"); p.set("valor", "49.50"); p.save();
    const full = preview("dashboard", p.dump());
    expect(full.all(".nu-metrics div").map(x => x.textContent!.replace(/\u00a0/g, " "))).toEqual(["Clientes0", "Pedidos2", "Valor · PedidosR$ 200,00", "Notas0"]);
    expect(full.text("[data-nx-bars] h3")).toBe("Pedidos por etapa");
    expect(full.all<HTMLProgressElement>("[data-nx-bars] progress").map(x => [x.getAttribute("aria-label"), x.getAttribute("value"), x.getAttribute("max")])).toEqual([["Novo", "2", "2"], ["Em preparo", "0", "2"], ["Entregue", "0", "2"]]);
  });
  it("texto hostil em registro e em rótulo nunca vira marcação", () => {
    const ir = managementIR();
    ir.entities[0]!.label = '<img src=x onerror="alert(1)">'; ir.entities[0]!.fields[0]!.label = "<script>alert(1)</script>";
    const b = boot(compile({ ir, runtime: { projectKey: "aurora", privatePreview: true } }).screens.find(s => s.id === "clientes")!.html);
    b.set("nome", '<img src=x onerror="alert(1)">'); b.save();
    expect(b.d.querySelector("main img, table script, th script")).toBeNull();
    expect(b.text("tr[data-nx-record]")).toContain("<img src=x");
  });
});

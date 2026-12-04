import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import { parseRequirements } from "../structure";
import { nativeSemanticPlan } from "./semantic-contract";
import { auditCompiledApp, compileSemanticApp } from "./visual-compiler";

// Etapa 5 — ponte de banco: o mesmo app compilado, marcado pelo servidor (meta nx-app) e com tabelas do projeto.
const prompt = "Clínica Horizonte. Pacientes (Nome, E-mail, Telefone). Orçamentos (Paciente, Valor, Etapa: Enviado/Aprovado/Recusado).";
const P = "11111111-2222-4333-8444-555555555555";
const req = { ...parseRequirements(prompt), tables: { pacientes: "sx_v21111111122_pacientes", orcamentos: "sx_v21111111122_orcamentos" } };
const plan = nativeSemanticPlan(req);
const compiled = compileSemanticApp({ brand: "Clínica Horizonte", prompt, plan });
if (!compiled) throw new Error("Compilação inválida");
const html = compiled;
const served = html.replace("</head>", `<meta name="nx-app" content="${P}" data-api="https://api.test"></head>`);
const b64u = (s: string) => Buffer.from(s).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const token = (u: string, p = P) => `${b64u(JSON.stringify({ u, p, k: "s", x: Math.floor(Date.now() / 1000) + 3600 }))}.assinatura`;
function required<T>(v: T | null | undefined): T { if (v == null) throw new Error("Valor esperado ausente"); return v; }
const tick = async (n = 12) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

type Call = { url: string; body: any; auth: string | undefined };
function server() {
  const db: Record<string, any[]> = {}; const calls: Call[] = []; let offline = false; let expired = false;
  const fetch = async (url: string, init: any) => {
    const body = JSON.parse(init.body), auth = init.headers.authorization;
    calls.push({ url, body, auth });
    if (offline) throw new TypeError("Failed to fetch");
    const res = (status: number, j: unknown) => ({ ok: status < 300, status, json: async () => j });
    if (url.endsWith("/app-auth")) return body.a === "signup" ? res(200, { s: token("u-ana"), n: body.n, e: body.e }) : res(401, { error: "E-mail ou senha incorretos" });
    if (expired) return res(401, { error: "Entre novamente" });
    const u = JSON.parse(Buffer.from(required(String(auth).slice(7).split(".")[0]), "base64").toString()).u;
    if (body.a === "list") return res(200, { ok: true, rows: Object.fromEntries(body.e.map((s: string) => [s, (db[s] ?? []).filter((r) => r.user_id === u).map(({ user_id: _x, ...r }) => r)])) });
    if (body.a === "put") { db[body.e] = (db[body.e] ?? []).filter((r) => r.id !== body.id); required(db[body.e]).unshift({ ...body.row, id: body.id, user_id: u, created_at: "2026-11-28T12:00:00Z" }); return res(200, { ok: true }); }
    if (body.a === "del") { db[body.e] = (db[body.e] ?? []).filter((r) => r.id !== body.id); return res(200, { ok: true }); }
    return res(400, { error: "Dados inválidos" });
  };
  return { db, calls, fetch, set offline(v: boolean) { offline = v; }, set expired(v: boolean) { expired = v; } };
}
function open(srv: ReturnType<typeof server>, hash: string, session?: string, extra?: Record<string, string>) {
  const dom = new JSDOM(served, { runScripts: "dangerously", url: "https://clinica.test/" + hash, beforeParse(w) {
    (w as any).scrollTo = () => {}; (w as any).fetch = srv.fetch; (w as any).confirm = () => true;
    if (session) w.localStorage.setItem("nx-sess:" + P, JSON.stringify({ s: session, n: "Ana", e: "ana@x.com" }));
    for (const [k, v] of Object.entries(extra ?? {})) w.localStorage.setItem(k, v);
  } });
  return { w: dom.window as any, d: dom.window.document as Document };
}
const field = (d: Document, sel: string) => d.querySelector(sel) as HTMLInputElement;
const response = (status: number, data: unknown) => ({ ok: status < 300, status, json: async () => data });
function deferred<T>() {
  let resolve: (v: T) => void = () => { throw new Error("Promessa não inicializada"); };
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}
const recordId = "11111111-2222-4333-8444-555555555556";

describe("ponte de banco do SaaS compilado (etapa 5)", () => {
  it("entrar usa login explicitamente; cadastro continua separado e não envia duas vezes", async () => {
    const srv = server(); const { w, d } = open(srv, "#s-conta");
    (d.querySelector('[data-nx-mode="login"]') as HTMLElement).click();
    field(d, '#s-conta input[name="e"]').value = "ana@clinica.com.br";
    field(d, '#s-conta input[name="pw"]').value = "segredo1";
    (d.querySelector("[data-nx-login]") as HTMLElement).click();
    (d.querySelector("[data-nx-login]") as HTMLElement).click(); await tick();
    expect(srv.calls.map((c) => c.body.a)).toEqual(["login"]);
    expect(srv.calls[0]?.body).toEqual({ a: "login", p: P, e: "ana@clinica.com.br", pw: "segredo1" });
    expect(w.location.hash).toBe("#s-conta");
    w.close();
  });

  it("cadastro em prévia local não simula conta nem abre área privada", async () => {
    const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://x.test/#s-conta", beforeParse(w) { w.scrollTo = () => {}; } });
    const d = dom.window.document;
    (d.querySelector('[data-nx-mode="signup"]') as HTMLElement).click();
    field(d, '#s-conta input[name="n"]').value = "Ana Souza";
    field(d, '#s-conta input[name="e"]').value = "ana@clinica.com.br";
    field(d, '#s-conta input[name="pw"]').value = "segredo1";
    (d.querySelector("[data-nx-login]") as HTMLElement).click();
    expect(dom.window.location.hash).toBe("#s-conta");
    expect(dom.window.localStorage.getItem("nx-sess:null")).toBeNull();
    dom.window.close();
  });

  it("continua passando na auditoria: nenhum script além do runtime nativo", () => {
    expect(auditCompiledApp(html, plan, prompt)).toEqual([]);
  });

  it("tela interna sem conta leva ao Entrar; criar conta envia nome/e-mail/senha e volta para a tela pedida", async () => {
    const srv = server(); const { w, d } = open(srv, "#s-ent_pacientes");
    await tick();
    expect(w.location.hash).toBe("#s-conta");
    (d.querySelector('[data-nx-mode="signup"]') as HTMLElement).click();
    expect((d.querySelector("[data-nx-up]") as HTMLElement).hidden).toBe(false);
    field(d, '#s-conta input[name="e"]').value = "ana@clinica.com.br"; field(d, '#s-conta input[name="pw"]').value = "segredo1";
    (d.querySelector("[data-nx-login]") as HTMLElement).click();
    expect(required(d.querySelector("#s-conta .nx-err:not([hidden])")).textContent).toBe("Informe seu nome.");
    expect(srv.calls.length).toBe(0);
    field(d, '#s-conta input[name="n"]').value = "Ana Souza";
    (d.querySelector("[data-nx-login]") as HTMLElement).click(); await tick();
    expect(required(srv.calls[0]).body).toEqual({ a: "signup", p: P, n: "Ana Souza", e: "ana@clinica.com.br", pw: "segredo1" });
    expect(w.location.hash).toBe("#s-ent_pacientes");
    expect(required(d.querySelector("[data-nx-who]")).textContent).toBe("Ana Souza");
  });

  it("cadastro vai ao banco com o valor numérico, só com a sessão da conta, e aparece em outro aparelho", async () => {
    const session = token("u-ana");
    const srv = server(); const { w, d } = open(srv, "#s-ent_orcamentos", session);
    await tick();
    (d.querySelector('[data-nx-new="orcamentos"]') as HTMLElement).click();
    const f = d.querySelector("dialog.nx-dlg form") as HTMLFormElement;
    (f.elements.namedItem("paciente") as HTMLInputElement).value = "Ana Souza";
    (f.elements.namedItem("valor") as HTMLInputElement).value = "1.250,50";
    (f.elements.namedItem("etapa") as HTMLSelectElement).value = "Aprovado";
    f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await tick();
    const put = required(srv.calls.find((c) => c.body.a === "put"));
    expect(put.url).toBe("https://api.test/api/public/app-records");
    expect(put.auth).toBe("Bearer " + session);
    expect(put.body.row).toMatchObject({ paciente: "Ana Souza", valor: 1250.5, etapa: "Aprovado" });
    expect(put.body.row).not.toHaveProperty("user_id");
    expect(required(d.querySelector("[data-nx-sync]")).textContent).toBe("Dados salvos na nuvem");
    // Outro aparelho, mesma conta: lê do banco.
    const other = open(srv, "#s-ent_orcamentos", token("u-ana")); await tick();
    expect(required(other.d.querySelector('[data-col="Aprovado"] .nx-card strong')).textContent).toBe("Ana Souza");
    // Outra conta não vê o registro.
    const bia = open(srv, "#s-ent_orcamentos", token("u-bia")); await tick();
    expect(bia.d.querySelector(".nx-card")).toBeNull();
  });

  it("sem conexão a alteração fica na fila do aparelho e é enviada quando a rede volta", async () => {
    const srv = server(); srv.offline = true;
    const { w, d } = open(srv, "#s-ent_pacientes", token("u-ana")); await tick();
    (d.querySelector('[data-nx-new="pacientes"]') as HTMLElement).click();
    const f = d.querySelector("dialog.nx-dlg form") as HTMLFormElement;
    (f.elements.namedItem("nome") as HTMLInputElement).value = "Caio Lima";
    (f.elements.namedItem("e_mail") as HTMLInputElement).value = "caio@x.com";
    f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); await tick();
    expect(required(d.querySelector("[data-nx-sync]")).textContent).toBe("1 alteração aguardando envio");
    expect(d.querySelectorAll("[data-nx-rows] tr").length).toBe(1);
    expect(srv.db["pacientes"]).toBeUndefined();
    srv.offline = false; w.dispatchEvent(new w.Event("online")); await tick();
    expect(required(srv.db["pacientes"]).map((r) => r.nome)).toEqual(["Caio Lima"]);
    expect(required(d.querySelector("[data-nx-sync]")).textContent).toBe("Dados salvos na nuvem");
  });

  it("sessão expirada volta ao Entrar com aviso e não mostra dados", async () => {
    const srv = server(); srv.expired = true;
    const { w, d } = open(srv, "#s-ent_pacientes", token("u-ana")); await tick();
    expect(w.location.hash).toBe("#s-conta");
    expect(required(d.querySelector("#s-conta [data-nx-amsg]")).textContent).toBe("Sua sessão expirou. Entre novamente.");
    expect(w.localStorage.getItem("nx-sess:" + P)).toBeNull();
  });

  it("sair apaga o cache da conta no aparelho; sessão de outro projeto é ignorada", async () => {
    const srv = server();
    const { w, d } = open(srv, "#s-ent_pacientes", token("u-ana"), { [`nx:${P}:clinica-horizonte:u-ana:pacientes`]: JSON.stringify([{ id: "a", nome: "X" }]) }); await tick();
    (d.querySelector("#s-ent_pacientes [data-nx-logout]") as HTMLElement).click(); await tick();
    expect(w.localStorage.getItem(`nx:${P}:clinica-horizonte:u-ana:pacientes`)).toBeNull();
    expect(w.location.hash).toBe("#s-conta");
    const foreign = open(srv, "#s-ent_pacientes", token("u-ana", "99999999-2222-4333-8444-555555555555")); await tick();
    expect(foreign.w.location.hash).toBe("#s-conta");
  });

  it("sem a marca do servidor continua prévia local e avisa que não há conta real", async () => {
    const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://x.test/#s-conta" });
    const d = dom.window.document;
    expect(required(d.querySelector("[data-nx-amsg]")).textContent).toContain("Prévia local");
    expect((d.querySelector('[data-nx-mode="signup"]') as HTMLElement).hidden).toBe(false);
  });
  it("falha ao guardar a fila não confirma cadastro nem deixa um registro apenas no cache", async () => {
    const srv = server(); const { w } = open(srv, "#s-ent_pacientes", token("u-ana")); await tick();
    const original = w.Storage.prototype.setItem;
    w.Storage.prototype.setItem = function (k: string, v: string) {
      if (k.endsWith("~q")) throw new Error("QuotaExceeded");
      return original.call(this, k, v);
    };
    expect(w.nxStore.put("pacientes", { id: "11111111-2222-4333-8444-555555555556", nome: "Ana", e_mail: "ana@x.com" })).toBe(false);
    expect(w.nxStore.list("pacientes")).toEqual([]);
    expect(srv.calls.filter((c) => c.body.a === "put")).toHaveLength(0);
    w.close();
  });

  it("contrato com área privada sem tela de entrada ganha autenticação funcional", async () => {
    const noAuth = nativeSemanticPlan(req);
    noAuth.semantic.screens = noAuth.semantic.screens.filter((s) => s.kind !== "auth");
    const compiled = compileSemanticApp({ brand: "Clínica Horizonte", prompt, plan: noAuth });
    if (!compiled) throw new Error("App inválido");
    const served = compiled.replace("</head>", `<meta name="nx-app" content="${P}" data-api="https://api.test"></head>`);
    const dom = new JSDOM(served, { runScripts: "dangerously", url: "https://clinica.test/#s-ent_pacientes", beforeParse(w) { w.scrollTo = () => {}; } });
    await tick();
    expect(dom.window.location.hash).toBe("#s-nx-access");
    expect((dom.window as any).nxStore?.list("pacientes")).toEqual([]);
    dom.window.close();
  });

  it("edição durante envio preserva o envio em curso e a versão nova, na ordem", async () => {
    const srv = server(), original = srv.fetch, gate = deferred<void>(); let first = true;
    srv.fetch = async (url, init) => {
      if (JSON.parse(init.body).a === "put" && first) { first = false; await gate.promise; }
      return original(url, init);
    };
    const { w, d } = open(srv, "#s-ent_pacientes", token("u-ana")); await tick();
    w.nxStore.put("pacientes", { id: recordId, nome: "Primeiro" });
    w.nxStore.put("pacientes", { id: recordId, nome: "Corrigido" });
    const queueKey = Object.keys(w.localStorage).find((k) => k.endsWith("~q"));
    expect(JSON.parse(w.localStorage.getItem(required(queueKey)))).toHaveLength(2);
    expect(d.querySelector('[data-nx-rows]')?.textContent).toContain("Corrigido");
    gate.resolve(); await tick(24);
    expect(srv.calls.filter((c) => c.body.a === "put").map((c) => c.body.row.nome)).toEqual(["Primeiro", "Corrigido"]);
    expect(w.nxStore.list("pacientes")[0]?.nome).toBe("Corrigido");
    w.close();
  });

  it("leitura atrasada não apaga um cadastro confirmado enquanto ela estava em curso", async () => {
    const srv = server(), original = srv.fetch, gate = deferred<ReturnType<typeof response>>(); let first = true;
    srv.fetch = async (url, init) => {
      if (JSON.parse(init.body).a === "list" && first) { first = false; return gate.promise; }
      return original(url, init);
    };
    const { w } = open(srv, "#s-ent_pacientes", token("u-ana"));
    w.nxStore.put("pacientes", { id: recordId, nome: "Persistido" }); await tick();
    gate.resolve(response(200, { ok: true, rows: { pacientes: [], orcamentos: [] } })); await tick(24);
    expect(w.nxStore.list("pacientes")[0]?.nome).toBe("Persistido");
    expect(srv.db["pacientes"]?.[0]?.nome).toBe("Persistido");
    w.close();
  });

  it("falha permanente desfaz o cadastro recusado e continua enviando os demais", async () => {
    const srv = server(), original = srv.fetch;
    srv.fetch = async (url, init) => JSON.parse(init.body).id === recordId
      ? response(400, { error: "Campo recusado" }) : original(url, init);
    const { w, d } = open(srv, "#s-ent_pacientes", token("u-ana")); await tick();
    w.nxStore.put("pacientes", { id: recordId, nome: "Recusado" });
    w.nxStore.put("pacientes", { id: "11111111-2222-4333-8444-555555555557", nome: "Aceito" });
    await tick(24);
    expect(w.nxStore.list("pacientes").map((r: { nome: string }) => r.nome)).toEqual(["Aceito"]);
    expect(srv.db["pacientes"]?.map((r) => r.nome)).toEqual(["Aceito"]);
    expect(d.querySelector('[data-nx-toast]')?.textContent).toBe("Campo recusado");
    w.close();
  });

  it("resposta da sessão anterior não desconecta a nova conta nem mostra seus dados", async () => {
    const srv = server(), original = srv.fetch, gate = deferred<ReturnType<typeof response>>(); let first = true;
    srv.fetch = async (url, init) => {
      if (JSON.parse(init.body).a === "list" && first) { first = false; return gate.promise; }
      return original(url, init);
    };
    const { w, d } = open(srv, "#s-ent_pacientes", token("u-ana"));
    const sessionKey = "nx-sess:" + P;
    w.localStorage.setItem(sessionKey, JSON.stringify({ s: token("u-bia"), n: "Bia" }));
    w.dispatchEvent(new w.StorageEvent("storage", { key: sessionKey })); await tick();
    gate.resolve(response(401, { error: "Sessão antiga expirada" })); await tick();
    expect(d.querySelector('[data-nx-who]')?.textContent).toBe("Bia");
    expect(w.nxStore.list("pacientes")).toEqual([]);
    expect(w.localStorage.getItem(sessionKey)).not.toBeNull();
    w.close();
  });

  it("sair durante envio invalida a resposta antiga e limpa o formulário privado", async () => {
    const srv = server(), original = srv.fetch, gate = deferred<ReturnType<typeof response>>();
    srv.fetch = async (url, init) => JSON.parse(init.body).a === "put" ? gate.promise : original(url, init);
    const { w, d } = open(srv, "#s-ent_pacientes", token("u-ana")); await tick();
    (d.querySelector('[data-nx-new="pacientes"]') as HTMLElement).click();
    field(d, 'dialog input[name="nome"]').value = "Privado";
    w.nxStore.put("pacientes", { id: recordId, nome: "Privado" });
    (d.querySelector('#s-ent_pacientes [data-nx-logout]') as HTMLElement).click();
    gate.resolve(response(200, { ok: true, row: { id: recordId, created_at: "2026-11-30T00:00:00Z" } })); await tick();
    expect(d.querySelector('dialog')?.textContent).toBe("");
    expect(w.nxStore.list("pacientes")).toEqual([]);
    expect(w.location.hash).toBe("#s-conta");
    expect(w.nxStore.put("pacientes", { id: recordId, nome: "Intruso" })).toBe(false);
    w.close();
  });

  it("exclusão durante cadastro em envio fica por último e não ressuscita a linha", async () => {
    const srv = server(), original = srv.fetch, gate = deferred<void>(); let first = true;
    srv.fetch = async (url, init) => {
      if (JSON.parse(init.body).a === "put" && first) { first = false; await gate.promise; }
      return original(url, init);
    };
    const { w } = open(srv, "#s-ent_pacientes", token("u-ana")); await tick();
    w.nxStore.put("pacientes", { id: recordId, nome: "Excluir" });
    w.nxStore.del("pacientes", recordId);
    gate.resolve(); await tick(24);
    expect(srv.calls.filter((c) => c.body.a !== "list" && c.body.a !== "me").map((c) => c.body.a)).toEqual(["put", "del"]);
    expect(w.nxStore.list("pacientes")).toEqual([]);
    expect(srv.db["pacientes"]).toEqual([]);
    w.close();
  });

  it("eventos simultâneos de retorno coalescem a leitura", async () => {
    const srv = server(), original = srv.fetch, gate = deferred<ReturnType<typeof response>>(); let reads = 0;
    srv.fetch = async (url, init) => {
      if (JSON.parse(init.body).a === "list") { reads++; return gate.promise; }
      return original(url, init);
    };
    const { w } = open(srv, "#s-ent_pacientes", token("u-ana"));
    w.dispatchEvent(new w.Event("focus")); w.dispatchEvent(new w.Event("online"));
    expect(reads).toBe(1);
    gate.resolve(response(200, { ok: true, rows: { pacientes: [], orcamentos: [] } })); await tick();
    w.close();
  });
  it("resposta 200 sem confirmação mantém a alteração pendente", async () => {
    const srv = server(), original = srv.fetch;
    srv.fetch = async (url, init) => JSON.parse(init.body).a === "put" ? response(200, {}) : original(url, init);
    const { w, d } = open(srv, "#s-ent_pacientes", token("u-ana")); await tick();
    w.nxStore.put("pacientes", { id: recordId, nome: "Não confirmado" }); await tick();
    const key = required(Object.keys(w.localStorage).find((k) => k.endsWith("~q")));
    expect(JSON.parse(w.localStorage.getItem(key))).toHaveLength(1);
    expect(d.querySelector('[data-nx-sync]')?.textContent).toContain("aguardando envio");
    expect(srv.db["pacientes"]).toBeUndefined();
    w.close();
  });
  it("fila sobrevive à recarga offline e envia uma única versão final ao voltar", async () => {
    const srv = server(); srv.offline = true;
    const x = open(srv, "#s-ent_pacientes", token("u-ana")); await tick();
    x.w.nxStore.put("pacientes", { id: recordId, nome: "Primeiro" }); await tick();
    x.w.nxStore.put("pacientes", { id: recordId, nome: "Final" });
    await tick();
    const storage = Object.fromEntries(Object.keys(x.w.localStorage).map((key) => [key, x.w.localStorage.getItem(key) as string]));
    x.w.close();
    const y = open(srv, "#s-ent_pacientes", token("u-ana"), storage); await tick();
    expect(y.w.nxStore.list("pacientes")[0]?.nome).toBe("Final");
    srv.offline = false; y.w.dispatchEvent(new y.w.Event("online")); await tick(24);
    expect(srv.db["pacientes"]?.map((r) => r.nome)).toEqual(["Final"]);
    expect(y.d.querySelector('[data-nx-sync]')?.textContent).toBe("Dados salvos na nuvem");
    y.w.close();
  });
});

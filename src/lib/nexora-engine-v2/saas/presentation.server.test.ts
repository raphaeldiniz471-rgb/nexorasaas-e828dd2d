import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JSDOM } from "jsdom";
import { parseRequirements } from "../structure";
import { nativeSemanticPlan } from "./semantic-contract";
import { contextualCopy } from "./presentation";
import { checkCommercialCopy, commercialContext, validateCommercialCopy } from "./presentation-ai";
import { requestCommercialCopy, COPY_MODEL } from "./presentation.server";
import { auditCompiledApp, compileSemanticApp } from "./visual-compiler";
import { saasStepRunner } from "./jobs.functions";
import { newJob } from "./jobs";

const prompt = `SaaS BarberFlow para barbearias.
Clientes (Nome, Telefone).
Agendamentos (Cliente, Data, Status: Agendado/Confirmado/Concluído).
Serviços (Nome, Preço R$).`;
const plan = nativeSemanticPlan(parseRequirements(prompt), prompt);
const copy = () => ({ ...contextualCopy(prompt, plan.requirements, plan.semantic.screens),
  headline: "Sua barbearia organizada, do cliente ao atendimento", mark: "do cliente ao atendimento",
  lead: "Mantenha clientes, serviços e horários juntos para cuidar da rotina da barbearia.",
});
const reply = (value: unknown, finishReason = "STOP") => new Response(JSON.stringify({ candidates: [{ finishReason, content: { parts: [{ text: JSON.stringify(value) }] } }] }));

describe("Gemini para copy da vitrine", () => {
  beforeEach(() => vi.stubEnv("GEMINI_API_KEY", "test-key-not-a-credential"));
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  it("usa uma chamada direta ao Gemini, nunca o provedor pago", async () => {
    const fetcher = vi.fn().mockResolvedValue(reply(copy()));
    vi.stubGlobal("fetch", fetcher);
    const timeout = vi.spyOn(AbortSignal, "timeout");
    expect(await requestCommercialCopy("BarberFlow", prompt, plan.requirements, plan.semantic.screens)).toEqual(copy());
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]?.[0]).toBe(`https://generativelanguage.googleapis.com/v1beta/models/${COPY_MODEL}:generateContent`);
    expect(timeout).toHaveBeenCalledWith(12_000);
    const body = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body));
    const input = JSON.parse(body.contents[0].parts[0].text);
    expect(input.modules.map((m: { id: string }) => m.id)).toEqual(["clientes", "agendamentos", "servicos"]);
    expect(input).not.toHaveProperty("records");
  });
  it("sem chave não faz nenhuma chamada e permite o fallback nativo", async () => {
    vi.stubEnv("GEMINI_API_KEY", ""); const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    expect(await requestCommercialCopy("BarberFlow", prompt, plan.requirements, plan.semantic.screens)).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
    expect(compileSemanticApp({ brand: "BarberFlow", prompt, plan })).not.toBeNull();
  });
  it.each([403, 404, 500])("falha %s não repete nem usa provedor pago", async (status) => {
    const fetcher = vi.fn().mockResolvedValue(new Response("", { status })); vi.stubGlobal("fetch", fetcher);
    expect(await requestCommercialCopy("BarberFlow", prompt, plan.requirements, plan.semantic.screens)).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("sobrecarga (503) ganha uma única nova tentativa e aceita a resposta válida", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response("", { status: 503 })).mockResolvedValueOnce(reply(copy())); vi.stubGlobal("fetch", fetcher);
    expect(await requestCommercialCopy("BarberFlow", prompt, plan.requirements, plan.semantic.screens)).not.toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("sobrecarga repetida para na segunda chamada e cai no nativo", async () => {
    const fetcher = vi.fn().mockImplementation(async () => new Response("", { status: 503 })); vi.stubGlobal("fetch", fetcher);
    expect(await requestCommercialCopy("BarberFlow", prompt, plan.requirements, plan.semantic.screens)).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("resposta truncada cai no nativo", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply(copy(), "MAX_TOKENS")));
    expect(await requestCommercialCopy("BarberFlow", prompt, plan.requirements, plan.semantic.screens)).toBeNull();
  });
  it("resposta inválida cai no nativo", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply({ headline: "Texto incompleto" })));
    expect(await requestCommercialCopy("BarberFlow", prompt, plan.requirements, plan.semantic.screens)).toBeNull();
  });
  it("módulo exclusivo do dono nunca vai para o redator", () => {
    const screens = plan.semantic.screens.map((s) => s.entity === "clientes" ? { ...s, audience: "owner" as const } : s);
    expect(commercialContext(prompt, plan.requirements, screens).modules.map((m) => m.id)).not.toContain("clientes");
  });
  it("sigla escrita pelo dono (B2B) não é número inventado; número fora do pedido continua recusado, com motivo fixo", () => {
    const b2b = prompt + "\nFoco em vendas B2B.";
    expect(validateCommercialCopy({ ...copy(), headline: "Sua barbearia B2B organizada", mark: "" }, b2b, plan.requirements, plan.semantic.screens)).not.toBeNull();
    expect(checkCommercialCopy({ ...copy(), headline: "Sua barbearia B2B organizada", mark: "" }, prompt, plan.requirements, plan.semantic.screens)).toBe("claims");
    expect(checkCommercialCopy({ ...copy(), headline: "Atenda 24h por dia", mark: "" }, b2b, plan.requirements, plan.semantic.screens)).toBe("claims");
    expect(checkCommercialCopy({ ...copy(), lead: "Seus dados protegidos sempre." }, b2b, plan.requirements, plan.semantic.screens)).toBe("trust");
  });
  it("a fila registra por que o texto nativo foi mantido", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply({ ...copy(), headline: "Aumente sua receita em 30%", mark: "" })));
    const result = await saasStepRunner("screens", newJob("copy-skip", 0, { prompt, brand: "BarberFlow", req: plan.requirements, semantic: plan.semantic }));
    expect(result).toMatchObject({ ok: true, data: { copyProvider: "native", copySkipped: "claims" } });
  });
  it("módulo inventado invalida a resposta", () => {
    const c = copy(); c.pillars = c.pillars.map((p, i) => i === 0 ? { ...p, entity: "cobranca" } : p);
    expect(validateCommercialCopy(c, prompt, plan.requirements, plan.semantic.screens)).toBeNull();
  });
  it.each(["Elimine faltas com agendamentos automáticos", "Aumente sua receita em 30%", "Envie lembretes pelo WhatsApp", "Emita nota fiscal", "Seus dados com segurança garantida"])("recusa promessa não comprovada: %s", (headline) => {
    expect(validateCommercialCopy({ ...copy(), headline, mark: "" }, prompt, plan.requirements, plan.semantic.screens)).toBeNull();
  });
  it("texto do dono prevalece e nenhum texto gerado altera dados, runtime ou telas privadas", () => {
    const ownerPrompt = prompt + "\nHeadline: A barbearia do dono\nDescrição da apresentação: Texto exato do dono.";
    const ownerPlan = nativeSemanticPlan(parseRequirements(ownerPrompt), ownerPrompt);
    const before = compileSemanticApp({ brand: "BarberFlow", prompt: ownerPrompt, plan: ownerPlan });
    const after = compileSemanticApp({ brand: "BarberFlow", prompt: ownerPrompt, plan: ownerPlan, commercialCopy: copy() });
    if (!before || !after) throw new Error("Compilação ausente");
    const oldDoc = new JSDOM(before).window.document, doc = new JSDOM(after).window.document;
    expect(doc.querySelector("#s-sobre .nx-hero h2")?.textContent).toBe("A barbearia do dono");
    expect(doc.querySelector("#s-sobre .nx-lead")?.textContent).toBe("Texto exato do dono.");
    const beforeData = JSON.parse(oldDoc.getElementById("nx-data")?.textContent ?? "{}");
    const afterData = JSON.parse(doc.getElementById("nx-data")?.textContent ?? "{}");
    expect(afterData.commercialCopy).toEqual(copy());
    delete afterData.commercialCopy;
    expect(afterData).toEqual(beforeData);
    expect(doc.getElementById("nx-runtime")?.textContent).toBe(oldDoc.getElementById("nx-runtime")?.textContent);
    for (const s of oldDoc.querySelectorAll(".nx-ws")) expect(doc.getElementById(s.id)?.outerHTML).toBe(s.outerHTML);
    expect(auditCompiledApp(after, ownerPlan, ownerPrompt)).toEqual([]);
  });
  it("a fila real incorpora a copy ao HTML mas preserva o compilador nativo", async () => {
    const fetcher = vi.fn().mockResolvedValue(reply(copy())); vi.stubGlobal("fetch", fetcher);
    const result = await saasStepRunner("screens", newJob("copy-check", 0, { prompt, brand: "BarberFlow", req: plan.requirements, semantic: plan.semantic }));
    expect(result).toMatchObject({ ok: true, data: { compiler: "native", copyProvider: "gemini" } });
    if (!result.ok) throw new Error("Fila recusada");
    expect(String(result.data?.["html"])).toContain(copy().headline.replace(copy().mark, `<em>${copy().mark}</em>`));
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("aceita JSON cercado por markdown sem repetir a chamada", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "```json\n" + JSON.stringify(copy()) + "\n```" }] } }] })));
    vi.stubGlobal("fetch", fetcher);
    expect(await requestCommercialCopy("BarberFlow", prompt, plan.requirements, plan.semantic.screens)).toEqual(copy());
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("429 pausa chamadas seguintes em vez de estourar a cota", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("", { status: 429 })); vi.stubGlobal("fetch", fetcher);
    expect(await requestCommercialCopy("BarberFlow", prompt, plan.requirements, plan.semantic.screens)).toBeNull();
    expect(await requestCommercialCopy("BarberFlow", prompt, plan.requirements, plan.semantic.screens)).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
describe("Argumentos de venda (antes × depois, selos e dúvidas)", () => {
  const native = contextualCopy(prompt, plan.requirements, plan.semantic.screens);
  it("o nativo sempre entrega três pares, selos de fatos e quatro dúvidas", () => {
    expect(native.compare.before).toHaveLength(3);
    expect(native.compare.after).toHaveLength(3);
    expect(native.compare.after.join(" ")).toContain("de agendado até concluído");
    expect(native.seals.length).toBeGreaterThanOrEqual(3);
    expect(native.faq).toHaveLength(4);
    expect(validateCommercialCopy(native, prompt, plan.requirements, plan.semantic.screens)).toEqual(native);
  });
  it("o nativo vale para um único módulo sem etapas", () => {
    const p = "SaaS Estoque Fácil.\nProdutos (Nome, Quantidade).", pl = nativeSemanticPlan(parseRequirements(p), p);
    const c = contextualCopy(p, pl.requirements, pl.semantic.screens);
    expect(c.compare.before).toHaveLength(3);
    expect(c.faq).toHaveLength(4);
    expect(validateCommercialCopy(c, p, pl.requirements, pl.semantic.screens)).toEqual(c);
  });
  const check = (c: unknown) => validateCommercialCopy(c, prompt, plan.requirements, plan.semantic.screens);
  it("recusa selos de segurança não comprovada", () => {
    expect(check({ ...native, seals: ["Dados seguros", "Direto no navegador", "Celular e computador"] })).toBeNull();
  });
  it("preço do serviço não autoriza anunciar preço do software", () => {
    expect(check({ ...native, faq: native.faq.map((f, i) => i ? f : { q: "Qual o preço?", a: "Consulte as opções na página." }) })).toBeNull();
  });
  it("recusa números inventados nas dores", () => {
    expect(check({ ...native, compare: { ...native.compare, before: ["Perde 10 clientes por semana", ...native.compare.before.slice(1)] } })).toBeNull();
  });
  it("exige três pares antes × depois", () => {
    expect(check({ ...native, compare: { before: native.compare.before.slice(0, 2), after: native.compare.after } })).toBeNull();
  });
  it("um campo chamado segurança nunca prova proteção dos dados", () => {
    const p = "SaaS Estoque.\nProdutos (Nome, Segurança).", pl = nativeSemanticPlan(parseRequirements(p), p);
    const c = contextualCopy(p, pl.requirements, pl.semantic.screens);
    expect(validateCommercialCopy({ ...c, seals: ["Dados seguros", "Direto no navegador", "Celular e computador"] }, p, pl.requirements, pl.semantic.screens)).toBeNull();
  });
});

describe("Reparo curativo da vitrine", () => {
  const check = (value: unknown) => validateCommercialCopy(value, prompt, plan.requirements, plan.semantic.screens);
  it("encurta um selo longo sem rejeitar a copy nem cortar palavra", () => {
    const c = copy(); c.seals[0] = "Agendamentos e clientes organizados na mesma conta";
    const result = check(c);
    expect(result?.seals[0]).toBe("Agendamentos e clientes organizados na");
  });
  it("retira apenas um destaque incompatível", () => {
    expect(check({ ...copy(), mark: "DO CLIENTE AO ATENDIMENTO!" })?.mark).toBe("");
    expect(check({ ...copy(), mark: "DO CLIENTE AO ATENDIMENTO!" })?.headline).toBe(copy().headline);
  });
  it("aceita destaque de um subconjunto de módulos reais", () => {
    expect(check({ ...copy(), pillars: copy().pillars.slice(0, 1) })?.pillars).toHaveLength(1);
  });
  it("recusa módulo repetido", () => {
    expect(check({ ...copy(), pillars: [copy().pillars[0], copy().pillars[0]] })).toBeNull();
  });
  it("aceita a contagem real de três passos, mas não promessa numérica", () => {
    expect(check({ ...copy(), headline: "Comece em 3 passos", mark: "" })?.headline).toBe("Comece em 3 passos");
    expect(check({ ...copy(), headline: "Comece em 2 passos", mark: "" })).toBeNull();
  });
  it("permite vocabulário normal sem afirmar segurança ou suporte", () => {
    expect(check({ ...copy(), lead: "Organização e apoio para a rotina da barbearia." })?.lead).toContain("apoio");
    expect(check({ ...copy(), lead: "Acesso seguro e suporte permanente." })).toBeNull();
  });
  it("não esconde uma promessa perigosa ao encurtar o texto", () => {
    expect(check({ ...copy(), seals: ["Organização ".repeat(10) + "segurança garantida", ...copy().seals.slice(1)] })).toBeNull();
  });
  it("mantém recomendação visual permitida e recusa valor desconhecido", () => {
    expect(check({ ...copy(), direction: "operational" })?.direction).toBe("operational");
    expect(check({ ...copy(), direction: "execute-script" })).toBeNull();
  });
  it("continua recusando HTML e dados incompletos", () => {
    expect(check({ ...copy(), headline: "<script>alert(1)</script>" })).toBeNull();
    expect(check({ headline: "Texto" })).toBeNull();
  });
});

import { describe, it, expect } from "vitest";
import { advanceJob, newJob, STEP_ORDER } from "./jobs";
import { classifyInspection, completeInspection, cureSaas, docHash, findings, inspectionLines, inspectionSchema, withProbe, type Inspection } from "./inspect";
import { compileSemanticApp, auditCompiledApp } from "./visual-compiler";
import { nativeSemanticPlan } from "./semantic-contract";
import { withNativeBusiness } from "./native-business";
import { parseRequirements } from "../structure";
import { applySaasSynthesis, publicHomeId, saasSynthesisIR } from "../universal/saas-bridge";

const prompt = "Crie o Rota Certa: um SaaS de gestão de frotas. Cadastros: Veículos (placa, modelo, status: Ativo, Em manutenção) e Manutenções (descrição, valor: dinheiro, data).";
const plan = withNativeBusiness(nativeSemanticPlan(parseRequirements(prompt), prompt), prompt);
const native = compileSemanticApp({ brand: "Rota Certa", prompt, plan, cover: null }) as string;
const ok = (id: string, over: Partial<Inspection["runs"][number]["screens"][number]> = {}) => ({ id, owner: false, shown: true, empty: false, overflow: 0, dead: 0, list: true, form: true, free: false, shell: false, ...over });

describe("inspetor do SaaS (Fase 2)", () => {
  it("o navegador não pode esconder defeitos marcando uma tela comum como exclusiva do dono", () => {
    const report: Inspection = { runs: [{ width: 351, errors: [], screens: [ok("s-veiculos", { owner: true, shown: false, free: true, shell: true })] }] };
    const read = classifyInspection(report, native);
    expect(read.runs[0]!.screens[0]!.owner).toBe(false);
    expect(read.runs[0]!.screens[0]!.free).toBe(false);
    expect(findings(read).map(f => f.kind)).toEqual(["hidden"]);
  });
  it("uma correção candidata nunca é anunciada como reaberta ou aprovada", () => {
    const state = { status: "checking" as const, rounds: 1, screens: 2, removed: [], pendingAi: ["veiculos"], open: [] };
    expect(inspectionLines(state, plan).join(" ")).toContain("ainda não passou");
    expect(inspectionLines(state, plan).join(" ")).not.toContain("sem erro");
  });
  it("a fila espera o teste do navegador sem gastar reparo e segue depois do relato", async () => {
    let reported = false;
    const run = async (s: string) => s === "inspect" && !reported ? { ok: false as const, wait: true as const, issues: [] } : { ok: true as const };
    const clock = () => { let t = 0; return () => (t += 10); };
    const waiting = await advanceJob(newJob("a", 0), run, clock());
    expect(waiting.step).toBe("inspect");
    expect(waiting.repairs).toBe(0);
    expect(waiting.data.awaiting).toBe("inspect");
    reported = true;
    const done = await advanceJob(waiting, run, clock());
    expect(done.step).toBe("done");
    expect(done.data.awaiting).toBeNull();
    expect(STEP_ORDER.indexOf("inspect")).toBe(STEP_ORDER.indexOf("deliver") - 1);
  });
  it("a cópia de teste recebe a sonda antes de qualquer script e nunca aceita documento já ligado à nuvem", () => {
    const doc = withProbe(native, "abcdef0123456789abcdef01") as string;
    expect(doc.indexOf("abcdef0123456789abcdef01")).toBeLessThan(doc.indexOf("nx-data"));
    expect(withProbe(native.replace("<head>", '<head><meta name="nx-app" content="x">'), "abcdef0123456789abcdef01")).toBeNull();
    expect(withProbe(native, "x")).toBeNull();
    expect(docHash(native)).toBe(docHash(native));
    expect(docHash(native)).not.toBe(docHash(native + " "));
  });
  it("relato limpo não acusa nada; tela do dono fechada não conta; cada problema vira um achado", () => {
    const clean: Inspection = { runs: [{ width: 1280, errors: [], screens: [ok("s-veiculos"), ok("s-nx-accounts", { owner: true, shown: false })] }] };
    expect(findings(clean)).toEqual([]);
    const bad: Inspection = { runs: [{ width: 351, errors: ["x is not defined"], screens: [ok("s-veiculos", { overflow: 40, free: true }), ok("s-manutencoes", { form: false }), ok("s-x", { shown: false })] }] };
    expect(findings(bad).map((f) => f.kind)).toEqual(["error", "overflow", "form", "hidden"]);
    expect(inspectionSchema.safeParse({ runs: [{ width: 351, errors: [], screens: [{ ...ok("s-a"), extra: 1 }] }] }).success).toBe(false);
  });
  it("relatos incompletos nunca aprovam telas que não foram abertas nos dois tamanhos", () => {
    const ids = [...native.matchAll(/<section id="(s-[^"]+)"/g)].map(m => m[1]!);
    const report: Inspection = { runs: [1280,351].map(width => ({ width, errors: [], screens: ids.map(id => ok(id)) })) };
    expect(completeInspection(report, native)).toBe(true);
    expect(completeInspection({ runs: report.runs.slice(0,1) }, native)).toBe(false);
    expect(completeInspection({ runs: [report.runs[0]!,report.runs[0]!] }, native)).toBe(false);
    expect(completeInspection({ runs: report.runs.map(run => ({ ...run, screens: run.screens.slice(1) })) }, native)).toBe(false);
    expect(completeInspection({ unavailable: true, runs: report.runs }, native)).toBe(false);
  });
  it("auto-cura devolve só a parte com problema ao desenho nativo e mantém o restante auditado", () => {
    const p2 = "Crie um SaaS Nexus. Vendas (Nome, Valor, Data, Status: Nova|Fechada|Cancelada). Dashboard com indicadores e gráficos.";
    const plan2 = nativeSemanticPlan(parseRequirements(p2), p2), ir = saasSynthesisIR(plan2, "Nexus", p2);
    const dash = ir.screens.find((s) => s.blocks.includes("dashboard"))!.id, home = publicHomeId(plan2)!, auth = ir.screens.find((s) => s.blocks.includes("auth"))!.id;
    const node = (id: string, tag: string, text: string | null, children: string[], extra: Record<string, unknown> = {}) => ({ id, tag, text, styles: [], mobile: [], children, binding: null, block: null, target: null, ...extra });
    const comp = { version: "nexora.synthesis.v1", warnings: [], screens: [
      { id: dash, root: "root", nodes: [node("root", "div", null, ["title", "total"]), node("title", "h1", "Análise financeira", []), node("total", "div", null, [], { binding: "total" })] },
      { id: home, root: "root", nodes: [node("root", "section", null, ["t", "cta"]), node("t", "h1", "Nexus fecha suas vendas sem planilha", []), node("cta", "a", "Criar minha conta", [], { target: auth })] },
    ], bindings: [{ id: "total", kind: "metric", label: "Valor de vendas", format: "money", queries: [{ entity: "vendas", op: "sum", field: "valor", dateField: "data", filter: null, weight: 1 }], denominator: null, group: null, icon: "currency" }] };
    const base = compileSemanticApp({ brand: "Nexus", prompt: p2, plan: plan2, cover: null }) as string;
    const composed = applySaasSynthesis(base, comp, plan2, "Nexus", p2) as string;
    expect(composed).toContain("nx-free-public");
    const homeNative = plan2.semantic.screens.find((s) => s.id.replace(/-/g, "_") === home)!.id;
    const cured = cureSaas(base, composed, plan2, p2, [{ screen: homeNative, kind: "overflow", width: 351, free: true, shell: false }], false)!;
    expect(cured.removed).toEqual([home]);
    expect(cured.html).not.toContain('class="nx-free-host nx-free-public"');
    expect(cured.html).toContain("Análise financeira");
    expect(auditCompiledApp(cured.html, plan2, p2)).toEqual([]);
    // Problema numa tela nativa não remove desenho de ninguém; erro de execução ou segunda rodada volta tudo ao nativo.
    expect(cureSaas(base, composed, plan2, p2, [{ screen: "outra", kind: "form", width: 351, free: false, shell: false }], false)).toBeNull();
    expect(cureSaas(base, composed, plan2, p2, [{ screen: null, kind: "error", width: 351, free: true, shell: false }], false)?.html).toBe(base);
    expect(cureSaas(base, cured.html, plan2, p2, [{ screen: "x", kind: "overflow", width: 351, free: false, shell: false }], true)?.html).toBe(base);
    expect(cureSaas(base, base, plan2, p2, [{ screen: "x", kind: "overflow", width: 351, free: false, shell: false }], true)).toBeNull();
  });
  it("o relatório só afirma o que o teste abriu e o que mudou", () => {
    expect(inspectionLines(undefined, plan)[0]).toContain("não executado");
    expect(inspectionLines({ status: "passed", rounds: 1, screens: 5, removed: [], open: [] }, plan)).toEqual(["Teste automático: 5 telas abertas em computador (1280px) e celular (351px), sem erro, tela vazia ou conteúdo cortado."]);
    const lines = inspectionLines({ status: "accepted", rounds: 3, screens: 5, removed: ["shell"], open: [{ screen: "veiculos", kind: "form", width: 351, free: false, shell: false }] }, plan);
    expect(lines[1]).toContain("Menu do sistema");
    expect(lines[2]).toContain("não abriu o formulário");
  });
});

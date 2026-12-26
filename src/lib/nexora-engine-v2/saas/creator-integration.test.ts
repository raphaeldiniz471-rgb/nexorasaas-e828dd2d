import { describe, expect, it } from "vitest";
import { runEngineV2 } from "../index";
import { parseRequirements } from "../structure";
import { newJob } from "./jobs";
import { docHash } from "./inspect";
import { nativeSemanticPlan } from "./semantic-contract";
import { saasStepRunner } from "./jobs.functions";
import { auditCompiledApp, safeCover } from "./visual-compiler";
import { editCompiledApp } from "./compiled-editor";

const prompt = "Crie um SaaS chamado Aurora. Pacientes (Nome, E-mail). Agendamentos (Título, Data e hora, Status). Tema claro verde.";
const tables = { pacientes: "sx_v2aabbccddee_pacientes", agendamentos: "sx_v2aabbccddee_agendamentos" };
const dataOf = (html: string) => JSON.parse(html.match(/id="nx-data">([\s\S]*?)<\/script>/)?.[1] ?? "{}");

describe("Etapa 6 · integração do Criador", () => {
  it("a criação usa o compilador e mantém os cadastros explícitos, sem sementes", () => {
    const r = runEngineV2({ prompt });
    if (!r.ok) throw new Error(r.reason);
    expect(dataOf(r.html).compiler).toBe("nexora.visual.v1");
    expect(dataOf(r.html).ent.map((e: { slug: string }) => e.slug)).toEqual(["pacientes", "agendamentos"]);
    expect(dataOf(r.html).seeds).toBeUndefined();
  });
  it("telas da fila usam contrato, tabelas confirmadas e capa já criada", async () => {
    const plan = nativeSemanticPlan(parseRequirements(prompt));
    const r = await saasStepRunner("screens", newJob("test", 0, { prompt, req: plan.requirements, semantic: plan.semantic, tables, projectId: "project", brand: "Aurora", cover: "/api/public/site-image?path=project%2Fhero.png" }));
    if (!r.ok) throw new Error(r.issues.join(";"));
    const html = String(r.data?.["html"]);
    expect(dataOf(html).tables).toEqual(tables);
    expect(dataOf(html).cover).toBe("/api/public/site-image?path=project%2Fhero.png");
    expect(auditCompiledApp(html, plan, prompt)).toEqual([]);
    const edited = editCompiledApp(html, "mude o nome para Boreal", null);
    expect(dataOf(edited.html).key).toBe(dataOf(html).key);
    expect(dataOf(edited.html).tables).toEqual(tables);
    expect(dataOf(edited.html).cover).toBe(dataOf(html).cover);
  });
  it("não entrega app de projeto sem confirmar todas as tabelas", async () => {
    const plan = nativeSemanticPlan(parseRequirements(prompt));
    const r = await saasStepRunner("screens", newJob("test", 0, { prompt, req: plan.requirements, semantic: plan.semantic, projectId: "project", tables: { pacientes: tables.pacientes } }));
    expect(r).toMatchObject({ ok: false, repairTo: "migrate" });
  });
  it("nenhuma IA visual roda após a compilação nativa", async () => {
    const r = runEngineV2({ prompt });
    if (!r.ok) throw new Error(r.reason);
    const job = newJob("test", 0, { prompt, html: r.html });
    expect(await saasStepRunner("shell", job)).toMatchObject({ ok: true, data: { shell: "native" } });
    expect(await saasStepRunner("design", job)).toMatchObject({ ok: true, data: { design: "native" } });
  });
  it("a auditoria recusa runtime adulterado antes da entrega", async () => {
    const r = runEngineV2({ prompt });
    if (!r.ok) throw new Error(r.reason);
    const plan = nativeSemanticPlan(parseRequirements(prompt));
    const out = await saasStepRunner("deliver", newJob("test", 0, { prompt, req: plan.requirements, semantic: plan.semantic, html: r.html.replace('<script id="nx-runtime">', '<script id="nx-runtime">alert(1);') }));
    expect(out).toMatchObject({ ok: false, repairTo: "screens" });
  });
  it("a fila real só deixa inspect avançar depois do relato do mesmo documento", async () => {
    const r = runEngineV2({ prompt });
    if (!r.ok) throw new Error(r.reason);
    const job = newJob("test", 0, { prompt, html: r.html });
    expect(await saasStepRunner("inspect", job)).toMatchObject({ ok: false, wait: true });
    job.data.inspection = { status: "passed", hash: docHash(r.html), rounds: 1 };
    expect(await saasStepRunner("inspect", job)).toEqual({ ok: true });
    job.data.html = r.html + " ";
    expect(await saasStepRunner("inspect", job)).toMatchObject({ ok: false, wait: true });
  });
  it("capa rejeita script, caminho estranho e credenciais", () => {
    expect(safeCover("javascript:alert(1)")).toBeNull();
    expect(safeCover("//external.test/image.png")).toBeNull();
    expect(safeCover("https://user:pw@external.test/image.png")).toBeNull();
    expect(safeCover("/api/public/site-image?path=project%2Fhero.png")).toBe("/api/public/site-image?path=project%2Fhero.png");
  });
  it("loja, delivery, mídia e site não usam compilador SaaS", () => {
    for (const p of ["Loja virtual: Camisa R$ 50.", "Aplicativo delivery de pizza. Pizza R$ 40.", "App de streaming. Faixas: https://example.test/a.mp3", "Site da Clínica Aurora. Serviços: Consulta. WhatsApp 11999998888."]) {
      const r = runEngineV2({ prompt: p, projectName: "Aurora" });
      expect(r.ok).toBe(true);
      if (r.ok) expect(dataOf(r.html).compiler).not.toBe("nexora.visual.v1");
    }
  });
});
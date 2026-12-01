import { describe, expect, it } from "vitest";
import { declaredEntities, parseRequirements } from "../structure";
import { normalizeSemanticPlan, SEMANTIC_VERSION } from "./semantic-contract";

const declarations = [
  ["Agentes de IA", "agentes_de_ia"],
  ["Baterias de Teste", "baterias_de_teste"],
  ["Incidentes e Jailbreaks", "incidentes_e_jailbreaks"],
  ["Projetos de Vídeo", "projetos_de_video"],
  ["Biblioteca de Roteiros", "biblioteca_de_roteiros"],
  ["Fila de Renderização", "fila_de_renderizacao"],
  ["Ordens de Serviço", "ordens_de_servico"],
  ["Histórico de Consultas Médicas", "historico_de_consultas_medicas"],
  ["Clientes B2B", "clientes_b2b"],
  ["Pesquisa e Desenvolvimento", "pesquisa_e_desenvolvimento"],
] as const;

describe("declarações compostas independentes do nicho", () => {
  it.each(declarations)("preserva o nome completo %s", (name, slug) => {
    const prompt = `Crie um SaaS.\n1. ${name} (Nome, Descrição, Status: Rascunho / Concluído).`;
    expect(declaredEntities(prompt).map((e) => e.slug)).toEqual([slug]);
    expect(parseRequirements(prompt).entities.map((e) => e.slug)).toContain(slug);
  });

  it.each(["Cadastro de", "Módulo de", "Gestão de", "Controle de", "com", "e"])("remove só o prefixo inicial %s", (prefix) => {
    expect(declaredEntities(`${prefix} Projetos de Vídeo (Nome, Descrição).`).map((e) => e.slug)).toEqual(["projetos_de_video"]);
  });

  it.each(declarations)("aceita o contrato fiel de %s com campos sem opções", (name) => {
    const prompt = `${name} (Nome, Descrição, Status: Rascunho / Concluído).`;
    const raw = {
      version: SEMANTIC_VERSION, intent: "saas", questions: [], dashboard: [],
      entities: [{ label: name, singular: name, view: "table", fields: [
        { label: "Nome", type: "text", required: true, options: null },
        { label: "Descrição", type: "longtext", required: false, options: null },
        { label: "Status", type: "status", required: false, options: ["Rascunho", "Concluído"] },
      ] }],
      screens: [{ id: "registros", path: "/registros", label: name, purpose: name, kind: "list", access: "authenticated", entity: name,
        fields: ["Nome", "Descrição", "Status"], blocks: [], actions: [] }],
    };
    const result = normalizeSemanticPlan(raw, prompt);
    expect(result).toMatchObject({ ok: true });
    if (!result.ok) throw new Error(result.issues.join("; "));
    expect(result.plan.requirements.entities[0]?.label).toBe(name);
    expect(result.plan.requirements.entities[0]?.fields[0]?.options).toBeUndefined();
    expect(normalizeSemanticPlan({ ...raw, screens: [{ ...raw.screens[0], access: "public" }] }, prompt).ok).toBe(false);
    expect(normalizeSemanticPlan(raw, prompt.replace("Concluído", "Cancelado")).ok).toBe(false);
  });
});
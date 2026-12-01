import { describe, expect, it } from "vitest";
import { declaredScreens, systemScreenKind } from "./prompt-rules";
import { normalizeSemanticPlan, repairSemanticDraft, semanticPlanSchema, validateSemantic } from "./semantic-contract";
import { compileSemanticApp } from "./visual-compiler";

const PROMPT = `Cinematix Studio.
Projetos de Vídeo (Título, Status: Rascunho, Na Fila, Concluído).
Telas: Estúdio de Criação, Galeria de Vídeos e Login`;

type Zone = { id: string; parent: string | null; layout: "flow" | "grid" | "split"; columns: number; span: number; content: string };
const comp = (zones: Zone[]) => ({ version: "nexora.composition.v1", topology: "Estúdio", density: "comfortable", zones, metrics: [], facets: [], inspector: null });
const root: Zone = { id: "root", parent: null, layout: "split", columns: 3, span: 1, content: "container" };
function manifest(galleryLabel = "Galeria de Vídeos") {
  const screen = (id: string, label: string, zones: Zone[], actions: unknown[] = []) => ({ id, path: `/${id}`, label, purpose: label, kind: "list", access: "authenticated", entity: "Projetos de Vídeo", fields: ["Título", "Status"], blocks: [], actions, composition: comp(zones) });
  return {
    version: "nexora.semantic.v1", intent: "saas", questions: [], dashboard: [],
    entities: [{ label: "Projetos de Vídeo", singular: "Projeto de vídeo", view: "cards", fields: [
      { label: "Título", type: "text", required: true, options: null },
      { label: "Status", type: "status", required: false, options: ["Rascunho", "Na Fila", "Concluído"] },
    ] }],
    screens: [
      { id: "conta", path: "/conta", label: "Entrar", purpose: "Acesso", kind: "auth", access: "public", entity: null, fields: [], blocks: [], actions: [], composition: null },
      screen("estudio", "Estúdio de Criação", [root,
        { id: "parametros", parent: "root", layout: "flow", columns: 1, span: 1, content: "controls" },
        { id: "palco", parent: "root", layout: "flow", columns: 1, span: 2, content: "stage" }], [{ kind: "execute", label: "Renderizar", target: null }]),
      screen("galeria", galleryLabel, [root, { id: "fila", parent: "root", layout: "flow", columns: 1, span: 3, content: "queue" }], [{ kind: "download", label: "Baixar", target: null }]),
    ],
  };
}

describe("soberania do prompt nas telas", () => {
  it("lê telas declaradas em linha e em lista, sem confundir prosa", () => {
    expect(declaredScreens(PROMPT)).toEqual(["Estúdio de Criação", "Galeria de Vídeos", "Login"]);
    expect(declaredScreens("Páginas:\n- Mesa de Som: controle de canais\n- Biblioteca de Cortes\n\nO resto é livre.")).toEqual(["Mesa de Som", "Biblioteca de Cortes"]);
    expect(declaredScreens("As telas devem ser escuras: fundo ônix.\nUse cards nas telas.")).toEqual([]);
    expect(systemScreenKind("Login")).toBe("auth");
  });
  it("aceita estúdio com parâmetros, palco, fila e ações de entrega e o compila sem tela vazia", () => {
    const r = normalizeSemanticPlan(manifest(), PROMPT);
    if (!r.ok) throw new Error(r.issues.join("; "));
    const html = compileSemanticApp({ brand: "Cinematix Studio", prompt: PROMPT, plan: r.plan }) ?? "";
    const studio = html.slice(html.indexOf('id="s-estudio"'), html.indexOf('id="s-galeria"'));
    expect(studio).toMatch(/data-content="controls"><form class="nx-panel nx-form" data-entity="/);
    expect(studio).toContain("data-nx-inspector=");
    expect(html.slice(html.indexOf('id="s-galeria"'))).toMatch(/data-content="queue"><div class="nx-workspace" data-nx-list=/);
  });
  it("recusa leitura que omite uma tela declarada pelo dono", () => {
    const m = manifest("Vídeos");
    const r = normalizeSemanticPlan(m, PROMPT);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues).toContain("Tela declarada ausente: Galeria de Vídeos");
  });
  it("devolve o nome exato do dono quando só uma tela corresponde", () => {
    const fixed = repairSemanticDraft(semanticPlanSchema.parse(manifest("Galeria")), PROMPT);
    expect(fixed.raw.screens.find((s) => s.id === "galeria")?.label).toBe("Galeria de Vídeos");
    expect(fixed.repairs).toContain("declared_screen_label");
    expect(normalizeSemanticPlan(fixed.raw, PROMPT).ok).toBe(true);
  });
  it("fila sem campo de etapas vira registros; zonas de estúdio exigem entidade", () => {
    const m = semanticPlanSchema.parse(manifest());
    const e = m.entities[0];
    if (!e) throw new Error("Entidade ausente");
    e.fields = e.fields.filter((f) => f.type !== "status");
    const fixed = repairSemanticDraft(m, "Cinematix Studio.");
    expect(fixed.raw.screens.find((s) => s.id === "galeria")?.composition?.zones.map((z) => z.content)).toEqual(["container", "records"]);
    const r = normalizeSemanticPlan(manifest(), PROMPT);
    if (!r.ok) throw new Error(r.issues.join("; "));
    const studio = r.plan.semantic.screens.find((s) => s.id === "estudio");
    if (!studio) throw new Error("Estúdio ausente");
    const orphan = { ...studio, entity: null, fields: [], actions: [] };
    expect(validateSemantic({ ...r.plan.semantic, screens: [orphan] }, r.plan.requirements, PROMPT)).toContain("Zona sem entidade: estudio.palco");
  });
});

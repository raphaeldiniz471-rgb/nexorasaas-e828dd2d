import { describe, it, expect } from "vitest";
import { auditPromptFidelity } from "@/lib/application-prompt-fidelity.server";
import { runApplicationSpecification } from "@/lib/application-spec.server";

describe("prompt fidelity", () => {
  it("respeita negações", async () => {
    const spec = await runApplicationSpecification("app de barbearia com agendamentos, sem avaliações");
    expect(spec.entities.map(e=>e.name)).not.toContain("reviews");
    const r = auditPromptFidelity({ prompt: "app de barbearia com agendamentos, sem avaliações", entities: spec.entities, screens: [], modules: spec.modules });
    expect(r.violations).toEqual([]);
  });
  it("cobre o pedido", async () => {
    const p = "aplicativo para barbearia com clientes, serviços e agendamentos";
    const spec = await runApplicationSpecification(p);
    const r = auditPromptFidelity({ prompt: p, entities: spec.entities, screens: (spec.screens||[]).map(s=>({route:"/"+s,title:s})), modules: spec.modules });
    expect(r.missing).toEqual([]);
  });
});

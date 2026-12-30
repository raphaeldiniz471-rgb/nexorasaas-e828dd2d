import { describe, expect, it } from "vitest";
import { buildProjectContract } from "./project-contract";
import { runParallelOrchestrator } from "./orchestrator";

describe("Universal orchestration bundle (Phase 2)", () => {
  it("builds backend, frontend and media artifacts and passes the structural join barrier", () => {
    const contract = buildProjectContract({
      prompt: "Crie um SaaS chamado Clínica Flow. Fundo: #F7F5F2\nCor principal: #5E7D6A\nEntidade: Pacientes | Campos: nome:text!, telefone:text",
    });
    const output = runParallelOrchestrator({ contract, now: () => 100 });

    expect(output.version).toBe("nexora.orchestration.v1");
    expect(output.barrierPassed).toBe(true);
    expect(output.lanes.backend.ok).toBe(true);
    expect(output.lanes.frontend.ok).toBe(true);
    expect(output.lanes.media.ok).toBe(true);
    expect(output.lanes.joinAudit.ok).toBe(true);
    expect(output.files["data/schema.sql"]).toContain("create table if not exists public.sx_pacientes");
    expect(output.files["data/schema.sql"]).toContain("enable row level security");
    expect(output.files["data/schema.sql"]).toContain("auth.uid()");
    expect(output.files["data/schema.sql"]).not.toMatch(/insert\s+into/i);
    expect(output.files["styles/tokens.css"]).toContain("--nu-bg: #F7F5F2");
    expect(output.files["media/manifest.json"]).toContain('"forbidFakeAvatars": true');
  });

  it("does not emit demo database rows and keeps demo mode as a frontend-only artifact", () => {
    const contract = buildProjectContract({ prompt: "Crie um app simples." });
    const output = runParallelOrchestrator({ contract, now: () => 10 });
    expect(output.files["data/schema.sql"]).not.toMatch(/insert\s+into/i);
    expect(output.files["ui/DemoMode.tsx"]).toContain("DemoModeProvider");
    expect(output.barrierPassed).toBe(true);
  });

  it("rejects duplicate or reserved entity fields at the join barrier", () => {
    const contract = buildProjectContract({ prompt: "Crie um SaaS. Entidade: Clientes | Campos: user_id:text!, nome:text" });
    const output = runParallelOrchestrator({ contract, now: () => 10 });
    expect(output.barrierPassed).toBe(false);
    expect(output.issues).toContain("DUPLICATE_OR_RESERVED_FIELD:sx_clientes.user_id");
  });
});

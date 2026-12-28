import { describe, it, expect } from "vitest";
import { buildChameleonSpec, renderChameleonApp } from "../chameleon";
describe("vocabulário do produto", () => {
  const base = buildChameleonSpec("app de tarefas diárias", "LarEmDia");
  it("usa os verbos da IA e o botão central", () => {
    const h = renderChameleonApp({ ...base, ux: { centerLabel: "Feito!", centerIcon: "✅", saveLabel: "Colocar na rotina", addLabel: "🧹 + Tarefa" } });
    expect(h).toContain('class="ctr" id="fab"');
    expect(h).toContain("Colocar na rotina");
    expect(h).toContain("🧹 + Tarefa");
    expect(h).not.toContain('class="fab"');
  });
  it("sem vocabulário mantém o botão +", () => {
    expect(renderChameleonApp(base)).toContain('class="fab" id="fab"');
  });
});

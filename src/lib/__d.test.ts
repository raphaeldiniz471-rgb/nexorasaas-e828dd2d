import { it } from "vitest";
import { buildSemanticKpis } from "./feature-kpi-semantics.server";
it("d", () => {
  const k = buildSemanticKpis("Agenda", { Administrador:["read","create","update","delete","approve"], Recepcionista:["read","create","update"], Dentista:["read","update"], Paciente:["read"] } as any);
  console.log(k.map(x=>`${x.recommendedRole}|${x.category}|${x.label}`).join("\n"));
});

import { it } from "vitest";
import { classifyRole } from "./role-module-authority.server";
import { deriveCapabilities } from "./role-capability-matrix.server";
it("d", () => {
  for (const r of ["Paciente","Recepcionista","Dentista","Administrador"]) {
    const a = classifyRole(r).authority;
    console.log(r, a, [...deriveCapabilities(["read"], a)]);
  }
});

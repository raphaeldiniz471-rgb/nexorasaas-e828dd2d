import { describe, it, expect } from "vitest";
import { tabPhotoSubjects } from "../prompt-tabs";
describe("tabPhotoSubjects", () => {
  it("preserva todos os serviços com preço e integrantes da equipe", () => {
    const p = "Aba Serviços\\n- Corte Degradê - R$ 65,00\\n- Barba Terapia - R$ 45,00\\nAba Barbeiros\\n- Marcos\\n- Lucas\\n- Pedro\\n- João";
    const s = tabPhotoSubjects(p, 8);
    expect(s.items).toEqual(["Corte Degradê", "Barba Terapia"]);
    expect(s.team).toEqual(["Marcos", "Lucas", "Pedro", "João"]);
  });
});

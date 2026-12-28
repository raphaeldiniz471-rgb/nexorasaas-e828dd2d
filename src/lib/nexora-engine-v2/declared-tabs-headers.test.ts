import { describe, it, expect } from "vitest";
import { extractDeclaredTabs, tabPhotoSubjects } from "@/lib/nexora-engine-v2/prompt-tabs";
import { canGenerateAiImages } from "@/lib/nexora-engine-v2/image-policy";
import { applyPromptRead } from "@/lib/nexora-engine-v2/prompt-read";
const P = `Crie o app IronForge Fitness Club.
Abas: Início, Modalidades, Treinadores, Unidade
Modalidades:
- Musculação - R$ 99,90/mês
- Crossfit - R$ 149,90/mês
Treinadores:
- Carlos Lima
- Ana Souza
Unidade:
Rua das Flores, 100`;
describe("abas declaradas sem prefixo Aba", () => {
  it("liga blocos e libera fotos", () => {
    const t = extractDeclaredTabs(P);
    expect(t.map((x) => x.title)).toEqual(["Início", "Modalidades", "Treinadores", "Unidade"]);
    expect(t[1].lines.length).toBe(2);
    const s = tabPhotoSubjects(P);
    expect(s.items.length).toBe(2); expect(s.team).toEqual(["Carlos Lima", "Ana Souza"]);
    expect(canGenerateAiImages(P)).toBe(true);
  });
  it("leitura da IA não apaga abas nem cabeçalhos", () => {
    const r = applyPromptRead(P, { kind: null, instructionLines: ["Abas: Início, Modalidades, Treinadores, Unidade", "Modalidades:", "Treinadores:", "Unidade:", "Carlos Lima"] });
    expect(r.prompt).toContain("Abas:"); expect(r.prompt).toContain("Treinadores:"); expect(r.prompt).toContain("Carlos Lima");
  });
});

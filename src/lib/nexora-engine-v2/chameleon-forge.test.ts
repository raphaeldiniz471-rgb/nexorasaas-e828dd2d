import { describe, it, expect } from "vitest";
import { pickChameleonBrand, buildChameleonSpec, withDeclaredTabs, renderChameleonApp } from "@/lib/nexora-engine-v2/chameleon";
import { extractDeclaredTabs } from "@/lib/nexora-engine-v2/prompt-tabs";
const P = `Aplicativo IronForge Pro

Aplicativo mobile de rotina e evolução de musculação de alta performance.
Tema escuro moderno em preto carbono #0d0e12, detalhes em laranja volt #ff5722 e superfície titânio #1a1c24.

Abas: Início, Treinos, Histórico, Exercícios, Perfil

Métricas no painel: Volume semanal levantado (em kg), Treinos concluídos na semana (meta 5 dias) e Tempo médio por sessão.

Lista de exercícios cadastrados:
- Supino reto com barra 4x10 (peito e tríceps)
- Puxada aberta no pulley 4x12 (costas e bíceps)

Cada exercício deve permitir registrar carga em kg, marcar série concluída e cronometrar tempo de descanso.`;
describe("forja IronForge", () => {
  it("nome não atravessa linha", () => expect(pickChameleonBrand(P)).toBe("IronForge Pro"));
  it("nome no meio do texto", () => expect(pickChameleonBrand("Quero algo simples.\nO app Pulso Diário controla notas")).toBe("Pulso Diário"));
  it("série de treino não vira filme", () => { const s = buildChameleonSpec(P, "IronForge Pro"); expect(s.plural).toBe("Exercícios"); expect(s.fields.map((f) => f.label)).toContain("Carga (kg)"); expect(s.categories).not.toContain("Em kg"); expect(s.categories[0]).toBe("Peito e tríceps"); });
  it("filmes continuam reconhecidos", () => expect(buildChameleonSpec("app para organizar filmes e séries para assistir", "X").plural).toBe("Filmes e séries"));
  it("abas declaradas viram as telas", () => { const s = withDeclaredTabs(buildChameleonSpec(P, "IronForge Pro"), extractDeclaredTabs(P)); expect(s.tabs).toEqual(["Treinos", "Exercícios", "Histórico", "Perfil"]); });
  it("armazenamento separado por app", () => expect(renderChameleonApp(buildChameleonSpec(P, "IronForge Pro"))).toContain("K='entry:cham:'+"));
});

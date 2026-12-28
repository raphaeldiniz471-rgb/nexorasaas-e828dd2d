import { it, expect } from "vitest";
import { judgeIntent } from "../intent-judge";
import { detectAppKind } from "../apps";
const cases: [string, string | null][] = [
  ['App "NutriTrack". Abas: Painel, Cardápio, Jejum, Perfil. Calorias e macros.', "routine-or-null"],
  ["App de treino: marcar série concluída e cronômetro de descanso", "routine"],
  ["App de estudos com videoaulas e questões", "routine"],
  ["App de finanças: contas de streaming, aluguel, mercado", null],
  ["App da pizzaria Bella: Calabresa R$ 40, taxa de entrega R$ 5", "delivery"],
  ["App para ouvir músicas com playlists", "media"],
];
for (const [p, k] of cases) it(p, () => {
  const j = judgeIntent(p);
  if (k === "routine-or-null") expect(["routine", null]).toContain(j); else expect(j).toBe(k);
  if (k !== "media") expect(detectAppKind(p)).not.toBe("media");
});
it("loja de verdade continua loja", () => expect(detectAppKind("Crie uma loja de ternos com carrinho")).toBe("store"));

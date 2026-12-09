import { beforeEach, describe, expect, it } from "vitest";
import { duckLevel, player, resolveMedia } from "./player";
import { resolveNav } from "./nav";

describe("player do Nexora Talk", () => {
  beforeEach(() => { player.stop(); player.duck("none"); });

  it("abaixa a música quando há fala e pela metade na escuta", () => {
    expect(duckLevel(70, "none")).toBe(70);
    expect(duckLevel(70, "idle")).toBe(35);
    expect(duckLevel(70, "voice")).toBe(7);
  });
  it("entende os comandos de mídia", () => {
    expect(resolveMedia("para a música")).toEqual({ kind: "stop" });
    expect(resolveMedia("pausa a música")).toEqual({ kind: "pause" });
    expect(resolveMedia("continua a música")).toEqual({ kind: "resume" });
    expect(resolveMedia("aumenta o volume")).toEqual({ kind: "volume", delta: 20 });
    expect(resolveMedia("abaixa o som")).toEqual({ kind: "volume", delta: -20 });
    expect(resolveMedia("toca uma música de foco")).toEqual({ kind: "play", q: "uma música de foco" });
    expect(resolveMedia("quanto faturei este mês?")).toBeNull();
    expect(resolveMedia("abre o financeiro")).toBeNull();
  });
  it("trocar de tela não é comando de mídia e não mexe na música", () => {
    player.play({ id: "abc", title: "Foco" });
    expect(resolveNav("vai para o financeiro")?.to).toBe("/financas");
    expect(resolveMedia("vai para o financeiro")).toBeNull();
    expect(player.get().track?.id).toBe("abc");
  });
  it("executa parar, pausar, retomar e volume com limites", () => {
    expect(player.apply({ kind: "pause" })).toMatch(/nada tocando/);
    player.play({ id: "abc", title: "Foco" });
    player.apply({ kind: "pause" }); expect(player.get().paused).toBe(true);
    player.apply({ kind: "resume" }); expect(player.get().paused).toBe(false);
    player.apply({ kind: "volume", delta: 20 }); player.apply({ kind: "volume", delta: 20 });
    expect(player.get().vol).toBe(100);
    for (let i = 0; i < 8; i++) player.apply({ kind: "volume", delta: -20 });
    expect(player.get().vol).toBe(10);
    player.apply({ kind: "stop" }); expect(player.get().track).toBeNull();
  });
});

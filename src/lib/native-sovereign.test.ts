import { expect, test } from "vitest";
import { nativeTranslateBatch } from "@/lib/native-translate.server";
import { nativeSynthesize, resolveAiMode, expectsJson } from "@/lib/ai/native-sovereign.server";

test("traduz UI nativamente", () => {
  const out = nativeTranslateBatch(["Configurações", "Finanças", "Publicar", "xyz raro"], "en-US");
  expect(out["Configurações"]).toBe("Settings");
  expect(out["Finanças"]).toBe("Finance");
  expect(out["xyz raro"]).toBeUndefined();
  const es = nativeTranslateBatch(["Meus sites"], "es-ES");
  expect(es["Meus sites"]).toBe("Mis sitios");
});

test("sintetiza resposta nativa sem IA", () => {
  const txt = nativeSynthesize({ request: { system: "s", prompt: "como crio um site?" }, flow: "assistant" });
  expect(txt.length).toBeGreaterThan(30);
  const json = nativeSynthesize({ request: { prompt: "retorne um objeto JSON" } });
  expect(JSON.parse(json).nativeFallback).toBe(true);
  expect(expectsJson({ prompt: "responda apenas com JSON" })).toBe(true);
});

test("modo nativo sem chaves", () => {
  delete process.env.OPENAI_API_KEY; delete process.env.ANTHROPIC_API_KEY; delete process.env.NEXORA_AI_MODE;
  expect(resolveAiMode()).toBe("native");
});

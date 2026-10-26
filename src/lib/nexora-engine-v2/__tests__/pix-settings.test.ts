import { test, expect } from "vitest";
import { parsePixKey, pixCode, PIX_ASK } from "../pix";
import { fallbackBlueprint, renderBlueprintApp, etaWindow } from "../app-blueprint";
import { needsPixKey, parseOwnerSettings, applyOwnerSettings } from "../app-settings";

const P = `Crie um aplicativo de delivery chamado "Burger Vault". Cardápio:\n1. Smash - R$ 28,90\n2. Batata - R$ 18,90\nPagamento: Cartão ou Dinheiro. Painel da cozinha.`;

test("chave Pix é lida em qualquer formato válido", () => {
  expect(parsePixKey("minha chave é burger@vault.com.br")).toBe("burger@vault.com.br");
  expect(parsePixKey("CPF 529.982.247-25")).toBe("52998224725");
  expect(parsePixKey("cpf 111.111.111-11")).toBe("");
  expect(parsePixKey("+55 (11) 98765-4321")).toBe("+5511987654321");
  expect(parsePixKey("123e4567-e89b-12d3-a456-426614174000")).toBe("123e4567-e89b-12d3-a456-426614174000");
});

test("entrega soma 5 min de margem; sem tempo usa 35-50", () => {
  expect(etaWindow("30-45 min")).toEqual({ min: 35, max: 50 });
  expect(etaWindow(null)).toEqual({ min: 35, max: 50 });
  expect(etaWindow("40-60 min")).toEqual({ min: 45, max: 65 });
});

test("Pix vem sempre e pede a chave quando falta", () => {
  const bp = fallbackBlueprint(P);
  expect(bp.payments[0]).toBe("Pix");
  const html = renderBlueprintApp(bp, { prompt: P });
  expect(needsPixKey(html)).toBe(true);
  expect(html).toContain("function NXQR");
});

test("chave enviada no chat ativa o Pix e o QR Code", () => {
  const html = renderBlueprintApp(fallbackBlueprint(P), { prompt: P });
  const s = parseOwnerSettings("529.982.247-25", PIX_ASK)!;
  const next = applyOwnerSettings(html, s)!;
  expect(needsPixKey(next)).toBe(false);
  expect(next).toContain('"pixKey":"52998224725"');
  expect(parseOwnerSettings("oi tudo bem 529.982.247-25", "outra coisa")).toBeNull();
  const c = parseOwnerSettings("crie o cupom BEMVINDO com 15% acima de R$ 40,00", "")!;
  expect(c.coupons).toEqual([{ code: "BEMVINDO", kind: "pct", value: 15, min: 40 }]);
  const js = [...next.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const qr = new Function(`${js[0]};return NXQR`)()(pixCode("52998224725", "Burger Vault", "BRASIL", 47.8));
  expect(qr).toContain("<svg");
});

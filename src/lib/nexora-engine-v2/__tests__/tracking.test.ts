import { describe, it, expect } from "vitest";
import { haversineKm, liveEtaMin, validCoord, signalState, isStuck } from "../tracking";
import { renderBlueprintApp } from "../app-blueprint";

describe("rastreio ao vivo", () => {
  it("distância SP Sé → Paulista ≈ 2,6 km", () => {
    expect(haversineKm({ lat: -23.5503, lng: -46.6339 }, { lat: -23.5614, lng: -46.6559 })).toBeCloseTo(2.6, 0);
  });
  it("ETA usa 25 km/h sem velocidade: 5 km → 16 min", () => {
    expect(liveEtaMin(5)).toBe(16);
  });
  it("rejeita coordenadas inválidas e 0,0", () => {
    expect(validCoord(0, 0)).toBe(false);
    expect(validCoord(91, 10)).toBe(false);
    expect(validCoord(-23.5, -46.6)).toBe(true);
  });
  it("sinal perdido após 90 s", () => {
    const now = Date.now();
    expect(signalState(new Date(now - 60_000).toISOString(), now)).toBe("live");
    expect(signalState(new Date(now - 120_000).toISOString(), now)).toBe("stale");
    expect(signalState(null, now)).toBe("none");
  });
  it("parado após 6 min", () => {
    const now = Date.now();
    expect(isStuck(now - 7 * 60_000, now)).toBe(true);
    expect(isStuck(now - 60_000, now)).toBe(false);
  });
  it("app de delivery gera script válido com mapa e central", () => {
    const html = renderBlueprintApp({ appName: "Teste", items: [{ name: "X-Burger", price: "20" }], addons: [], deliveryFee: 5, freeDeliveryOver: null, payments: ["Pix"], trackingSteps: ["Confirmado", "Preparando", "Saiu para entrega", "Entregue"], hasAdmin: true } as never, { prompt: "delivery" });
    const js = html.match(/<script>([^]*?)<\/script><\/body>/)![1];
    expect(() => new Function(js)).not.toThrow();
    expect(html).toContain("dlv-track");
    expect(html).toContain('id="admF"');
  });
});

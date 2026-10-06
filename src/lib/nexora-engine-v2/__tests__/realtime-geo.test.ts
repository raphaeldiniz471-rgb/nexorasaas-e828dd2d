import { describe, it, expect } from "vitest";
import { haversineKm, routeKm, bearingDeg, interpolate, etaMinutes, fareCents, nearest } from "../realtime/geo";
import { createTrip, transition, canTransition, isTerminal } from "../realtime/tracking-state";
import { createPublisher, subscribeTrip, memoryTransport, validateTelemetry, type Telemetry } from "../realtime/realtime-channel";

const SP = { lat: -23.5505, lng: -46.6333 }, RJ = { lat: -22.9068, lng: -43.1729 };

describe("geo", () => {
  it("distância SP→RJ ≈ 361 km", () => { expect(haversineKm(SP, RJ)).toBeGreaterThan(355); expect(haversineKm(SP, RJ)).toBeLessThan(365); });
  it("distância zero e simetria", () => { expect(haversineKm(SP, SP)).toBe(0); expect(haversineKm(SP, RJ)).toBeCloseTo(haversineKm(RJ, SP), 9); });
  it("rejeita coordenada inválida", () => { expect(() => haversineKm({ lat: 91, lng: 0 }, SP)).toThrow("INVALID_COORD"); expect(() => haversineKm({ lat: NaN, lng: 0 }, SP)).toThrow(); });
  it("rota soma trechos", () => { const mid = interpolate(SP, RJ, 0.5); expect(routeKm([SP, mid, RJ])).toBeCloseTo(haversineKm(SP, RJ), 0); });
  it("rumo cardinal", () => {
    expect(bearingDeg({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(0, 5);
    expect(bearingDeg({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBeCloseTo(90, 5);
    expect(bearingDeg({ lat: 0, lng: 0 }, { lat: -1, lng: 0 })).toBeCloseTo(180, 5);
  });
  it("interpolação respeita limites e antimeridiano", () => {
    expect(interpolate(SP, RJ, -1)).toEqual(SP); expect(interpolate(SP, RJ, 2)).toEqual(RJ);
    expect(Math.abs(interpolate({ lat: 0, lng: 179 }, { lat: 0, lng: -179 }, 0.5).lng)).toBeCloseTo(180, 5);
  });
  it("ETA e tarifa determinísticas", () => {
    expect(etaMinutes(0)).toBe(0); expect(etaMinutes(10, { avgSpeedKmh: 30 })).toBe(20);
    expect(etaMinutes(10, { avgSpeedKmh: 30, trafficFactor: 1.5 })).toBe(30); expect(etaMinutes(0.01)).toBe(1);
    const r = { baseCents: 500, perKmCents: 200, perMinCents: 30, minimumCents: 800 };
    expect(fareCents(10, 20, r)).toBe(3100); expect(fareCents(0, 0, r)).toBe(800);
    expect(fareCents(10, 20, { ...r, surge: 99 })).toBe(15500); expect(Number.isInteger(fareCents(3.333, 7, r))).toBe(true);
    expect(() => fareCents(-1, 0, r)).toThrow();
  });
  it("motorista mais próximo dentro do raio", () => {
    const list = [{ id: "a", pos: { lat: -23.56, lng: -46.64 } }, { id: "b", pos: { lat: -23.551, lng: -46.634 } }, { id: "c", pos: RJ }, { id: "x", pos: { lat: 999, lng: 0 } }];
    expect(nearest(SP, list)?.id).toBe("b"); expect(nearest(RJ, list.slice(0, 2), 5)).toBeNull();
  });
});

describe("tracking-state", () => {
  it("ciclo completo", () => {
    let t = createTrip("t1", 1);
    t = transition(t, "MATCHED", "system", 2, "d1"); t = transition(t, "PICKUP_IN_PROGRESS", "driver", 3);
    t = transition(t, "IN_TRANSIT", "driver", 4); t = transition(t, "ARRIVED", "driver", 5); t = transition(t, "COMPLETED", "driver", 6);
    expect(t.status).toBe("COMPLETED"); expect(t.driverId).toBe("d1"); expect(t.history).toHaveLength(6); expect(isTerminal(t.status)).toBe(true);
  });
  it("imutável", () => { const a = createTrip("t", 1); const b = transition(a, "CANCELLED", "customer", 2); expect(a.status).toBe("REQUESTED"); expect(Object.isFrozen(b)).toBe(true); });
  it("bloqueia pular etapas, estados finais, ator errado, relógio e motorista ausente", () => {
    const t = createTrip("t", 10);
    expect(() => transition(t, "IN_TRANSIT", "driver", 11)).toThrow("INVALID_TRANSITION");
    expect(() => transition(t, "MATCHED", "customer", 11, "d")).toThrow("INVALID_TRANSITION");
    expect(() => transition(t, "MATCHED", "system", 11)).toThrow("DRIVER_REQUIRED");
    expect(() => transition(t, "MATCHED", "system", 5, "d")).toThrow("CLOCK_REGRESSION");
    const c = transition(t, "CANCELLED", "customer", 11);
    expect(() => transition(c, "MATCHED", "system", 12, "d")).toThrow();
    expect(canTransition("IN_TRANSIT", "CANCELLED", "customer")).toBe(false);
  });
});

describe("realtime-channel", () => {
  const ping = (seq: number, at: number, o: Partial<Telemetry> = {}): Telemetry => ({ tripId: "t1", driverId: "d1", lat: -23.55, lng: -46.63, accuracy: 5, speedKmh: 40, heading: 90, at, seq, ...o });
  it("valida telemetria", () => {
    expect(validateTelemetry(ping(0, 0))).toBeNull(); expect(validateTelemetry(ping(0, 0, { lat: 100 }))).toBe("INVALID_COORD");
    expect(validateTelemetry(ping(0, 0, { heading: 360 }))).toBe("INVALID_HEADING"); expect(validateTelemetry(ping(0, 0, { speedKmh: 500 }))).toBe("INVALID_MOTION");
    expect(validateTelemetry(ping(-1, 0))).toBe("INVALID_SEQ"); expect(validateTelemetry(ping(0, 0, { driverId: "" }))).toBe("MISSING_ID");
  });
  it("throttling + flush + entrega ordenada sem duplicatas", () => {
    const tr = memoryTransport(); const got: number[] = [];
    const off = subscribeTrip(tr, "t1", (t) => got.push(t.seq)); const pub = createPublisher(tr, 2000);
    expect(pub.push(ping(1, 0))).toBe("sent"); expect(pub.push(ping(2, 500))).toBe("throttled"); expect(pub.push(ping(3, 1000))).toBe("throttled");
    expect(pub.flush()).toBe(true); expect(pub.flush()).toBe(false); expect(pub.push(ping(4, 3000))).toBe("sent");
    tr.send("trip:t1", ping(2, 9)); tr.send("trip:t1", ping(4, 9)); tr.send("trip:t1", ping(9, 9, { tripId: "outra" })); tr.send("trip:t1", ping(10, 9, { lat: 500 }));
    expect(got).toEqual([1, 3, 4]);
    off(); tr.send("trip:t1", ping(20, 9)); expect(got).toEqual([1, 3, 4]);
    expect(() => pub.push(ping(5, 9999, { lng: 999 }))).toThrow("INVALID_COORD");
  });
});

import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import { renderTrackingMap, animationFrames } from "../realtime/map-view";
import { supabaseTransport } from "../realtime/supabase-transport";
import { subscribeTrip, createPublisher, type Telemetry } from "../realtime/realtime-channel";

const O = { lat: -23.55, lng: -46.63 }, D = { lat: -23.56, lng: -46.65 };

describe("map-view", () => {
  it("gera mapa válido e rejeita coordenada inválida", () => {
    const h = renderTrackingMap({ origin: O, destination: D, elementId: "m<script>" });
    expect(h).toContain('id="mscript"'); expect(h).toContain("window.nxTrack"); expect(h).not.toContain("<script>\"");
    expect(() => renderTrackingMap({ origin: { lat: 200, lng: 0 }, destination: D })).toThrow("INVALID_COORD");
  });
  it("executa no navegador com Leaflet simulado e anima o marcador", async () => {
    const calls: number[][] = [];
    const fake = `<script>var L={map:()=>({fitBounds(){}}),tileLayer:()=>({addTo(){}}),marker:()=>({addTo(){}}),latLngBounds:x=>x,
      polyline:()=>({addTo(){return{setLatLngs(){}}}}),circleMarker:(p)=>({addTo(){var c=[...p];return{getLatLng:()=>({lat:c[0],lng:c[1]}),setLatLng:(q)=>{c=q;window.__c.push(q)}}}})};window.__c=[];</script>`;
    const html = renderTrackingMap({ origin: O, destination: D }).replace(/<script src=[^>]+><\/script>/, fake);
    const dom = new JSDOM(`<body>${html}</body>`, { runScripts: "dangerously", pretendToBeVisual: true });
    const w = dom.window as unknown as { nxTrack: { update(a: number, b: number): boolean }; __c: number[][] };
    expect(w.nxTrack.update(999, 0)).toBe(false);
    expect(w.nxTrack.update(-23.555, -46.64)).toBe(true);
    await new Promise((r) => setTimeout(r, 1200));
    calls.push(...w.__c); const last = calls[calls.length - 1];
    expect(last[0]).toBeCloseTo(-23.555, 6); expect(last[1]).toBeCloseTo(-46.64, 6);
  });
  it("quadros de animação", () => { const f = animationFrames(O, D, 4); expect(f).toHaveLength(5); expect(f[0]).toEqual(O); expect(f[4]).toEqual(D); });
});

describe("supabase-transport (cliente simulado)", () => {
  it("entrega entre duas pontas via broadcast após SUBSCRIBED e limpa canal", async () => {
    const bus = new Map<string, Set<(m: { payload: Telemetry }) => void>>(); let removed = 0;
    const client = { removeChannel() { removed++; }, channel(name: string) {
      const self = { on(_t: string, _f: unknown, cb: (m: { payload: Telemetry }) => void) { const s = bus.get(name) ?? new Set(); s.add(cb); bus.set(name, s); return self; },
        subscribe(cb?: (s: string) => void) { setTimeout(() => cb?.("SUBSCRIBED"), 5); return self; },
        async send(m: { payload: Telemetry }) { bus.get(name)?.forEach((f) => f(m)); } }; return self as never; } };
    const tr = supabaseTransport(client); const got: number[] = [];
    const off = subscribeTrip(tr, "t9", (t) => got.push(t.seq));
    createPublisher(tr, 0).push({ tripId: "t9", driverId: "d", lat: -23.5, lng: -46.6, accuracy: 3, speedKmh: 20, heading: 10, at: 1, seq: 1 });
    await tr.ready("trip:t9"); await new Promise((r) => setTimeout(r, 5));
    expect(got).toEqual([1]); off(); expect(removed).toBe(1);
  });
});

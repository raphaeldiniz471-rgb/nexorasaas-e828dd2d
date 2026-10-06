// Canal de telemetria agnóstico de transporte (Supabase Realtime, WebSocket ou memória).
import { isValidCoord, type LatLng } from "./geo";

export interface Telemetry extends LatLng { tripId: string; driverId: string; accuracy: number; speedKmh: number; heading: number; at: number; seq: number }
export interface Transport { send(topic: string, payload: Telemetry): void; subscribe(topic: string, cb: (p: Telemetry) => void): () => void }

export function validateTelemetry(t: Telemetry): string | null {
  if (!t.tripId || !t.driverId) return "MISSING_ID";
  if (!isValidCoord(t)) return "INVALID_COORD";
  if (!(t.accuracy >= 0) || !(t.speedKmh >= 0) || t.speedKmh > 300) return "INVALID_MOTION";
  if (!(t.heading >= 0 && t.heading < 360)) return "INVALID_HEADING";
  if (!Number.isInteger(t.seq) || t.seq < 0) return "INVALID_SEQ";
  return null;
}

export const tripTopic = (tripId: string) => `trip:${tripId}`;

/** Publicador com throttling: no máximo 1 envio por intervalo; guarda o último ping pendente. */
export function createPublisher(tr: Transport, minIntervalMs = 2000) {
  let lastSent = -Infinity; let pending: Telemetry | null = null;
  return {
    push(t: Telemetry): "sent" | "throttled" {
      const err = validateTelemetry(t); if (err) throw new Error(err);
      if (t.at - lastSent >= minIntervalMs) { tr.send(tripTopic(t.tripId), t); lastSent = t.at; pending = null; return "sent"; }
      pending = t; return "throttled";
    },
    flush(): boolean { if (!pending) return false; tr.send(tripTopic(pending.tripId), pending); lastSent = pending.at; pending = null; return true; },
  };
}

/** Assinante que descarta pacotes inválidos, duplicados ou fora de ordem. */
export function subscribeTrip(tr: Transport, tripId: string, cb: (t: Telemetry) => void) {
  let lastSeq = -1;
  return tr.subscribe(tripTopic(tripId), (t) => {
    if (t.tripId !== tripId || validateTelemetry(t) || t.seq <= lastSeq) return;
    lastSeq = t.seq; cb(t);
  });
}

/** Transporte em memória (testes e modo offline). */
export function memoryTransport(): Transport {
  const subs = new Map<string, Set<(p: Telemetry) => void>>();
  return {
    send(topic, p) { subs.get(topic)?.forEach((f) => f(p)); },
    subscribe(topic, cb) { const s = subs.get(topic) ?? new Set(); s.add(cb); subs.set(topic, s); return () => { s.delete(cb); }; },
  };
}

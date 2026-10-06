// Transporte ao vivo via Realtime Broadcast (sem gravar no banco; latência baixa).
import type { Transport, Telemetry } from "./realtime-channel";

interface Chan {
  on(type: "broadcast", f: { event: string }, cb: (m: { payload: Telemetry }) => void): Chan;
  subscribe(cb?: (status: string) => void): Chan;
  send(m: { type: "broadcast"; event: string; payload: Telemetry }): Promise<unknown>;
}
interface Client { channel(name: string, opts?: unknown): Chan; removeChannel(c: Chan): unknown }

export function supabaseTransport(client: Client, onStatus?: (topic: string, s: string) => void): Transport & { ready(topic: string): Promise<void> } {
  const chans = new Map<string, { ch: Chan; cbs: Set<(p: Telemetry) => void>; ready: Promise<void> }>();
  const get = (topic: string) => {
    let e = chans.get(topic);
    if (!e) {
      const cbs = new Set<(p: Telemetry) => void>();
      let res!: () => void; const ready = new Promise<void>((r) => (res = r));
      const ch = client.channel(topic, { config: { broadcast: { self: false, ack: true } } })
        .on("broadcast", { event: "telemetry" }, (m) => cbs.forEach((f) => f(m.payload)))
        .subscribe((s) => { onStatus?.(topic, s); if (s === "SUBSCRIBED") res(); });
      e = { ch, cbs, ready }; chans.set(topic, e);
    }
    return e;
  };
  return {
    ready: (topic) => get(topic).ready,
    send(topic, payload) { const e = get(topic); void e.ready.then(() => e.ch.send({ type: "broadcast", event: "telemetry", payload })); },
    subscribe(topic, cb) {
      const e = get(topic); e.cbs.add(cb);
      return () => { e.cbs.delete(cb); if (!e.cbs.size) { client.removeChannel(e.ch); chans.delete(topic); } };
    },
  };
}

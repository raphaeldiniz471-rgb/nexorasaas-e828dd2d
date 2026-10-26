// Rastreio ao vivo do entregador — regras puras (sem rede).

/** Distância em km entre dois pontos (haversine). */
export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = (x: number) => (x * Math.PI) / 180;
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Minutos restantes: distância em rota ≈ 1,3× linha reta; velocidade urbana mínima 18 km/h. */
export function liveEtaMin(km: number, speedMs?: number | null): number {
  const kmh = Math.max(18, Math.min(60, (speedMs ?? 0) * 3.6 || 25));
  return Math.max(1, Math.round(((km * 1.3) / kmh) * 60));
}

export function validCoord(lat: unknown, lng: unknown): lat is number {
  return typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
}

/** Sinal considerado perdido após 90 s sem posição. */
export function signalState(posAt: string | null, now = Date.now()): "live" | "stale" | "none" {
  if (!posAt) return "none";
  return now - Date.parse(posAt) <= 90_000 ? "live" : "stale";
}

/** Entregador parado: mesma posição (<40 m) por mais de 6 min durante a rota. */
export function isStuck(movedAt: number | null, now = Date.now()): boolean {
  return movedAt != null && now - movedAt > 6 * 60_000;
}

export function newToken(bytes = 18): string {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}

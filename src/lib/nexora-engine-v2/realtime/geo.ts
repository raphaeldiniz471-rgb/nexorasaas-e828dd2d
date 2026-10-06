// Subsistema 1 — cálculos geográficos puros (sem rede, sem IA).
export interface LatLng { lat: number; lng: number }

const R_KM = 6371.0088;
const rad = (d: number) => (d * Math.PI) / 180;

export function isValidCoord(p: LatLng): boolean {
  return Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;
}

function assert(p: LatLng) { if (!isValidCoord(p)) throw new Error("INVALID_COORD"); }

export function haversineKm(a: LatLng, b: LatLng): number {
  assert(a); assert(b);
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function routeKm(points: LatLng[]): number {
  let t = 0;
  for (let i = 1; i < points.length; i++) t += haversineKm(points[i - 1], points[i]);
  return t;
}

/** Rumo inicial em graus (0 = norte, sentido horário). */
export function bearingDeg(a: LatLng, b: LatLng): number {
  assert(a); assert(b);
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Interpolação linear (adequada a trechos curtos entre pings). t ∈ [0,1]. */
export function interpolate(a: LatLng, b: LatLng, t: number): LatLng {
  const k = Math.max(0, Math.min(1, t));
  let dLng = b.lng - a.lng;
  if (dLng > 180) dLng -= 360; else if (dLng < -180) dLng += 360;
  let lng = a.lng + dLng * k;
  if (lng > 180) lng -= 360; else if (lng < -180) lng += 360;
  return { lat: a.lat + (b.lat - a.lat) * k, lng };
}

export interface EtaOptions { avgSpeedKmh?: number; trafficFactor?: number }
/** ETA em minutos (arredondado para cima, mínimo 1 se houver distância). */
export function etaMinutes(km: number, o: EtaOptions = {}): number {
  const speed = o.avgSpeedKmh ?? 30, traffic = Math.max(1, o.trafficFactor ?? 1);
  if (!(km >= 0) || speed <= 0) throw new Error("INVALID_ETA_INPUT");
  if (km === 0) return 0;
  return Math.max(1, Math.ceil((km / speed) * 60 * traffic));
}

export interface FareRule { baseCents: number; perKmCents: number; perMinCents: number; minimumCents: number; surge?: number }
/** Tarifa em centavos inteiros — sem ponto flutuante no valor final. */
export function fareCents(km: number, minutes: number, r: FareRule): number {
  if (km < 0 || minutes < 0) throw new Error("INVALID_FARE_INPUT");
  const surge = Math.min(5, Math.max(1, r.surge ?? 1));
  const raw = (r.baseCents + r.perKmCents * km + r.perMinCents * minutes) * surge;
  return Math.max(r.minimumCents, Math.round(raw));
}

/** Escolhe o motorista/entregador disponível mais próximo dentro do raio. */
export function nearest<T extends { id: string; pos: LatLng }>(origin: LatLng, list: T[], maxKm = 10): (T & { km: number }) | null {
  let best: (T & { km: number }) | null = null;
  for (const it of list) {
    if (!isValidCoord(it.pos)) continue;
    const km = haversineKm(origin, it.pos);
    if (km <= maxKm && (!best || km < best.km || (km === best.km && it.id < best.id))) best = { ...it, km };
  }
  return best;
}

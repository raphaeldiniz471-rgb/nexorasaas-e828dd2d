// Mapa de rastreamento para apps gerados (Leaflet + OpenStreetMap, sem chave).
// Usado em HTML publicado em domínio próprio, onde a chave gerenciada do Google não funciona.
import { isValidCoord, interpolate, type LatLng } from "./geo";

export interface MapViewInput { origin: LatLng; destination: LatLng; driver?: LatLng; elementId?: string }

const esc = (s: string) => s.replace(/[^a-z0-9_-]/gi, "");

/** Retorna HTML+JS autocontido. `window.nxTrack.update(lat,lng,heading)` anima o marcador. */
export function renderTrackingMap(i: MapViewInput): string {
  for (const p of [i.origin, i.destination, ...(i.driver ? [i.driver] : [])]) if (!isValidCoord(p)) throw new Error("INVALID_COORD");
  const id = esc(i.elementId ?? "nx-map") || "nx-map";
  const d = i.driver ?? i.origin;
  return `<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<div id="${id}" style="width:100%;height:60vh;min-height:320px;border-radius:12px"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>(function(){
var o=[${i.origin.lat},${i.origin.lng}],t=[${i.destination.lat},${i.destination.lng}],d=[${d.lat},${d.lng}];
var m=L.map(${JSON.stringify(id)});L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap'}).addTo(m);
L.marker(o,{title:'Origem'}).addTo(m);L.marker(t,{title:'Destino'}).addTo(m);
var line=L.polyline([d,t],{weight:4}).addTo(m);var car=L.circleMarker(d,{radius:9,fillOpacity:1}).addTo(m);
m.fitBounds(L.latLngBounds([o,t,d]),{padding:[30,30]});var raf;
window.nxTrack={update:function(lat,lng){if(!isFinite(lat)||!isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return false;
var a=car.getLatLng(),s=performance.now();cancelAnimationFrame(raf);
(function step(n){var k=Math.min(1,(n-s)/1000),p=[a.lat+(lat-a.lat)*k,a.lng+(lng-a.lng)*k];car.setLatLng(p);line.setLatLngs([p,t]);if(k<1)raf=requestAnimationFrame(step);})(s);return true;}};
})();</script>`;
}

/** Pontos intermediários para animação sem saltos (uso no servidor/testes). */
export function animationFrames(a: LatLng, b: LatLng, frames: number): LatLng[] {
  const n = Math.max(1, Math.floor(frames));
  return Array.from({ length: n + 1 }, (_, k) => interpolate(a, b, k / n));
}

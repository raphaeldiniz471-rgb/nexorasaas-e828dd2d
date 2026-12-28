import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

export const Route = createFileRoute("/entrega/$token")({
  head: () => ({
    meta: [
      { title: "Entrega em andamento — Nexora" },
      { name: "description", content: "Tela do entregador: compartilhe sua localização e confirme a entrega." },
      { property: "og:title", content: "Entrega em andamento — Nexora" },
      { property: "og:description", content: "Tela do entregador para rastreio ao vivo do pedido." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Courier,
});

type Track = { n: number; status: string; address: string; dest: { lat: number; lng: number } | null };
const API = "/api/public/dlv-track";
const post = (b: object) => fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then((r) => r.json());

function Courier() {
  const { token } = Route.useParams();
  const [t, setT] = useState<Track | null>(null);
  const [err, setErr] = useState("");
  const [on, setOn] = useState(false);
  const [name, setName] = useState("");
  const [last, setLast] = useState<string>("");
  const watch = useRef<number | null>(null);
  const lock = useRef<{ release: () => Promise<void> } | null>(null);

  useEffect(() => {
    fetch(`${API}?courier=${token}`).then((r) => r.json()).then((j) => (j.ok ? setT(j.track) : setErr("Link de entrega inválido ou encerrado."))).catch(() => setErr("Sem conexão. Tente novamente."));
    return () => { if (watch.current != null) navigator.geolocation.clearWatch(watch.current); void lock.current?.release(); };
  }, [token]);

  async function start() {
    if (!("geolocation" in navigator)) return setErr("Este celular não permite localização.");
    setErr("");
    await post({ action: "start", courier: token, name });
    try { lock.current = await (navigator as unknown as { wakeLock: { request: (k: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock.request("screen"); } catch { /* opcional */ }
    watch.current = navigator.geolocation.watchPosition(
      (p) => { void post({ action: "ping", courier: token, lat: p.coords.latitude, lng: p.coords.longitude, speed: p.coords.speed }); setLast(new Date().toLocaleTimeString("pt-BR")); },
      (e) => setErr(e.code === 1 ? "Permita o acesso à localização para o cliente acompanhar você." : "GPS sem sinal no momento. Continuando…"),
      { enableHighAccuracy: true, maximumAge: 4000, timeout: 20000 },
    );
    setOn(true);
    setT((x) => (x ? { ...x, status: "a_caminho" } : x));
  }

  async function done() {
    if (watch.current != null) navigator.geolocation.clearWatch(watch.current);
    void lock.current?.release();
    await post({ action: "done", courier: token });
    setOn(false);
    setT((x) => (x ? { ...x, status: "entregue" } : x));
  }

  const dest = t?.dest ? `${t.dest.lat},${t.dest.lng}` : encodeURIComponent(t?.address ?? "");
  return (
    <main className="mx-auto min-h-screen max-w-md bg-background p-5 text-foreground">
      <h1 className="text-2xl font-bold">🛵 Entrega {t ? `#${t.n}` : ""}</h1>
      {err && <p className="mt-3 rounded-lg border border-destructive p-3 text-sm text-destructive">{err}</p>}
      {t && (
        <div className="mt-4 space-y-4">
          <div className="rounded-xl border p-4"><p className="text-sm text-muted-foreground">Endereço do cliente</p><p className="font-semibold">{t.address}</p></div>
          <div className="grid grid-cols-2 gap-3">
            <a className="rounded-xl border p-3 text-center font-semibold" href={`https://www.google.com/maps/dir/?api=1&destination=${dest}`} target="_blank" rel="noreferrer">Google Maps</a>
            <a className="rounded-xl border p-3 text-center font-semibold" href={t.dest ? `https://waze.com/ul?ll=${dest}&navigate=yes` : `https://waze.com/ul?q=${dest}&navigate=yes`} target="_blank" rel="noreferrer">Waze</a>
          </div>
          {t.status === "entregue" ? (
            <p className="rounded-xl bg-primary p-4 text-center font-bold text-primary-foreground">✅ Entrega confirmada. Obrigado!</p>
          ) : !on ? (
            <>
              <input className="w-full rounded-xl border bg-background p-3" placeholder="Seu nome (opcional)" value={name} onChange={(e) => setName(e.target.value)} />
              <button className="w-full rounded-xl bg-primary p-4 text-lg font-bold text-primary-foreground" onClick={start}>Iniciar corrida</button>
            </>
          ) : (
            <>
              <p className="text-center text-sm text-muted-foreground">📡 Compartilhando localização{last ? ` · última às ${last}` : ""}. Mantenha esta tela aberta.</p>
              <button className="w-full rounded-xl bg-primary p-4 text-lg font-bold text-primary-foreground" onClick={done}>Confirmar entrega</button>
            </>
          )}
        </div>
      )}
    </main>
  );
}

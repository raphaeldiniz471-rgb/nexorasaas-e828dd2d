/** Sub 5 — Native Shell: manifesto PWA, service worker (offline, push, áudio) e config Capacitor. */
export interface AppIdentity { name: string; shortName?: string; themeColor: string; bgColor: string; icon192: string; icon512: string; startUrl?: string; appId?: string }

const HEX = /^#[0-9a-f]{6}$/i;
export function validateIdentity(a: AppIdentity): string[] {
  const e: string[] = [];
  if (!a.name?.trim()) e.push("name"); if (!HEX.test(a.themeColor)) e.push("themeColor"); if (!HEX.test(a.bgColor)) e.push("bgColor");
  if (!/^(https:\/\/|\/)/.test(a.icon192)) e.push("icon192"); if (!/^(https:\/\/|\/)/.test(a.icon512)) e.push("icon512");
  if (a.appId && !/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){2,}$/.test(a.appId)) e.push("appId"); return e;
}
export const toAppId = (name: string) => "app.nexora." + (name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "") || "app").replace(/^\d/, "a$&");

export function buildManifest(a: AppIdentity) {
  const err = validateIdentity(a); if (err.length) throw new Error("INVALID_IDENTITY:" + err.join(","));
  return { name: a.name, short_name: (a.shortName ?? a.name).slice(0, 12), start_url: a.startUrl ?? "/", scope: "/", display: "standalone", orientation: "portrait", theme_color: a.themeColor, background_color: a.bgColor,
    icons: [{ src: a.icon192, sizes: "192x192", type: "image/png", purpose: "any maskable" }, { src: a.icon512, sizes: "512x512", type: "image/png", purpose: "any maskable" }] };
}

/** Service worker: cache de app shell, rede-primeiro para API, nunca cacheia mídia em range/HLS, push e clique. */
export function buildServiceWorker(version: string, shell: string[]) {
  return `const C=${JSON.stringify("nx-" + version)},S=${JSON.stringify(shell)};
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(S)));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||r.headers.has('range')||/\\.(m3u8|ts|m4s|mp4|mp3)$/.test(u.pathname)||u.origin!==location.origin)return;
if(u.pathname.startsWith('/api/')){e.respondWith(fetch(r).catch(()=>caches.match(r)));return;}
e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok){const cl=res.clone();caches.open(C).then(c=>c.put(r,cl));}return res;}).catch(()=>caches.match('/'))));});
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(_){d={title:'Nova notificação',body:e.data&&e.data.text()}}e.waitUntil(self.registration.showNotification(d.title||'Notificação',{body:d.body||'',icon:d.icon,data:{url:d.url||'/'}}));});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.openWindow(e.notification.data.url));});`;
}

/** Registro no app (com guarda para iframes/preview, onde SW não deve rodar). */
export const registerSnippet = `<script>if('serviceWorker' in navigator&&window.top===window.self&&location.protocol==='https:')navigator.serviceWorker.register('/sw.js');</script>`;

export function buildCapacitorConfig(a: AppIdentity, webUrl: string) {
  if (!/^https:\/\//.test(webUrl)) throw new Error("HTTPS_REQUIRED");
  const appId = a.appId ?? toAppId(a.name); const err = validateIdentity({ ...a, appId }); if (err.length) throw new Error("INVALID_IDENTITY:" + err.join(","));
  return { appId, appName: a.name, webDir: "dist", server: { url: webUrl, cleartext: false }, android: { backgroundColor: a.bgColor }, ios: { backgroundColor: a.bgColor, contentInset: "always" },
    plugins: { PushNotifications: { presentationOptions: ["badge", "sound", "alert"] }, SplashScreen: { backgroundColor: a.bgColor, launchShowDuration: 800 } } };
}

/** Pacote exportável (arquivos → conteúdo). */
export function exportNativeBundle(a: AppIdentity, webUrl: string, version = "1") {
  return { "manifest.webmanifest": JSON.stringify(buildManifest(a), null, 2), "sw.js": buildServiceWorker(version, ["/", "/manifest.webmanifest", a.icon192]), "capacitor.config.json": JSON.stringify(buildCapacitorConfig(a, webUrl), null, 2) };
}

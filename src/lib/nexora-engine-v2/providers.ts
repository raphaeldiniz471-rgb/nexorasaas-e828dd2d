/** Registro agnóstico de provedores: o USUÁRIO escolhe o serviço e envia as chaves; o motor só valida formato e adapta. */
export type Capability = "maps" | "realtime" | "media" | "feed_push" | "baas" | "push" | "payments";

export interface ProviderSpec { id: string; label: string; capability: Capability; keys: Array<{ name: string; pattern: RegExp }> }

const R: ProviderSpec[] = [];
export function registerProvider(p: ProviderSpec) { if (!R.some((x) => x.id === p.id && x.capability === p.capability)) R.push(p); return p; }
export const providersFor = (c: Capability) => R.filter((p) => p.capability === c);
export const findProvider = (c: Capability, text: string) => {
  const t = text.toLowerCase();
  return providersFor(c).find((p) => t.includes(p.label.toLowerCase()) || t.includes(p.id)) ?? null;
};

export const CAP_QUESTION: Record<Capability, string> = {
  maps: "Qual serviço de mapas você quer usar no seu aplicativo?",
  realtime: "Qual serviço de conexão ao vivo você quer usar?",
  media: "Qual serviço de vídeo/música você quer usar para hospedar e transmitir sua mídia?",
  feed_push: "Qual serviço você quer usar para notificações do feed?",
  baas: "Qual instituição regulamentada você quer usar para contas e PIX?",
  push: "Qual serviço de notificações push você quer usar no celular?",
  payments: "Você vai integrar algum sistema para os pagamentos dentro do seu aplicativo?",
};

/** Próxima pergunta da entrevista: provedor → chaves faltantes → pronto. Nunca escolhe pelo usuário. */
export function nextProviderStep(c: Capability, chosen: string | null, given: Record<string, string>) {
  if (!chosen) return { kind: "ask_provider" as const, question: CAP_QUESTION[c], options: providersFor(c).map((p) => p.label) };
  const p = providersFor(c).find((x) => x.id === chosen);
  if (!p) return { kind: "unknown_provider" as const, question: `Não reconheci esse serviço. Opções: ${providersFor(c).map((x) => x.label).join(", ")}.` };
  const missing = p.keys.filter((k) => !given[k.name]);
  if (missing.length) return { kind: "ask_keys" as const, question: `Envie: ${missing.map((k) => k.name).join(", ")} do ${p.label}.`, missing: missing.map((k) => k.name) };
  const bad = p.keys.filter((k) => !k.pattern.test(given[k.name]!));
  if (bad.length) return { kind: "invalid_keys" as const, question: `Formato inválido: ${bad.map((k) => k.name).join(", ")}.` };
  return { kind: "ready" as const, provider: p.id };
}

/** Mascara chaves antes de salvar histórico/prompt. */
export function maskSecrets(text: string, secrets: string[]) {
  return secrets.filter((s) => s.length >= 8).reduce((t, s) => t.split(s).join("[chave protegida]"), text);
}

const any = (n: number) => new RegExp(`^\\S{${n},}$`);
// Mapas / realtime (Sub 1)
registerProvider({ id: "osm", label: "OpenStreetMap", capability: "maps", keys: [] });
registerProvider({ id: "mapbox", label: "Mapbox", capability: "maps", keys: [{ name: "token", pattern: /^pk\.[A-Za-z0-9._-]{20,}$/ }] });
registerProvider({ id: "google", label: "Google Maps", capability: "maps", keys: [{ name: "apiKey", pattern: /^AIza[0-9A-Za-z_-]{30,}$/ }] });
registerProvider({ id: "supabase", label: "Nexora Cloud", capability: "realtime", keys: [] });
registerProvider({ id: "pusher", label: "Pusher", capability: "realtime", keys: [{ name: "appKey", pattern: any(10) }, { name: "secret", pattern: any(10) }] });
registerProvider({ id: "ably", label: "Ably", capability: "realtime", keys: [{ name: "apiKey", pattern: /^[\w-]+\.[\w-]+:[\w-]{10,}$/ }] });
// Mídia (Sub 2)
registerProvider({ id: "mux", label: "Mux", capability: "media", keys: [{ name: "tokenId", pattern: any(10) }, { name: "tokenSecret", pattern: any(20) }] });
registerProvider({ id: "cloudflare", label: "Cloudflare Stream", capability: "media", keys: [{ name: "accountId", pattern: /^[a-f0-9]{32}$/ }, { name: "apiToken", pattern: any(30) }] });
registerProvider({ id: "bunny", label: "Bunny Stream", capability: "media", keys: [{ name: "libraryId", pattern: /^\d+$/ }, { name: "apiKey", pattern: any(20) }] });
// BaaS (Sub 4)
registerProvider({ id: "asaas", label: "Asaas", capability: "baas", keys: [{ name: "apiKey", pattern: /^\$aact_\S{20,}$/ }, { name: "webhookSecret", pattern: any(16) }] });
registerProvider({ id: "celcoin", label: "Celcoin", capability: "baas", keys: [{ name: "clientId", pattern: any(8) }, { name: "clientSecret", pattern: any(16) }, { name: "webhookSecret", pattern: any(16) }] });
registerProvider({ id: "starkbank", label: "Stark Bank", capability: "baas", keys: [{ name: "projectId", pattern: /^\d{10,}$/ }, { name: "privateKey", pattern: /BEGIN EC PRIVATE KEY/ }, { name: "webhookSecret", pattern: any(16) }] });
// Push (Sub 3/5)
registerProvider({ id: "webpush", label: "Web Push (VAPID)", capability: "push", keys: [{ name: "vapidPublic", pattern: /^[A-Za-z0-9_-]{80,}$/ }, { name: "vapidPrivate", pattern: /^[A-Za-z0-9_-]{40,}$/ }] });
registerProvider({ id: "onesignal", label: "OneSignal", capability: "push", keys: [{ name: "appId", pattern: /^[0-9a-f-]{36}$/ }, { name: "restKey", pattern: any(20) }] });
registerProvider({ id: "fcm", label: "Firebase", capability: "push", keys: [{ name: "serverKey", pattern: any(30) }] });

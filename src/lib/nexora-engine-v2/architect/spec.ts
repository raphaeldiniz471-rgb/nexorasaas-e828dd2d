/**
 * Ficha Técnica do Agente Arquiteto (puro). A IA decide; o núcleo só valida.
 * Nada aqui gera HTML — o motor nativo continua montando as telas.
 */
export type AppNature = "digital" | "business";
export type ArchitectSpec = {
  appName: string;
  nature: AppNature;
  kind: "notes" | "tasks" | "reading" | "finance" | "study" | "routine" | "booking" | "delivery" | "store" | "media" | "other";
  theme: { mode: "dark" | "light"; colors: string[] };
  heroScene: string;
  tabs: { name: string; purpose: string; functions: string[]; behavior: string; design: string }[];
  fields: { label: string; type: "text" | "long" | "number" | "money" | "date" | "select" | "check"; options: string[] }[];
  categories: string[];
  vocab?: { badge: string; addLabel: string; centerLabel: string; centerIcon: string; ritualTitle: string; saveLabel: string; cardAction: string; tabIcons: string[] };
  tools?: Array<{ id: string; label: string; min?: number; inputs?: string[]; op?: string; unit?: string }>;
  plan?: unknown;
  allow: { routine: boolean; whatsapp: boolean; route: boolean; call: boolean; prices: boolean };
};

const KINDS = ["notes", "tasks", "reading", "finance", "study", "routine", "booking", "delivery", "store", "media", "other"] as const;
const s = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Valida a resposta da IA contra o prompt: nada de rota/telefone sem dado real. */
export function normalizeArchitectSpec(raw: unknown, prompt: string): ArchitectSpec | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, any>;
  const p = String(prompt ?? "");
  const hasPhone = /\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}/.test(p);
  const hasAddress = /\b(rua|av\.?|avenida|alameda|travessa|rodovia|praça)\s+\S+/i.test(p);
  const nature: AppNature = r.nature === "business" ? "business" : "digital";
  const kind = (KINDS as readonly string[]).includes(r.kind) ? r.kind : "other";
  const tabs = (Array.isArray(r.tabs) ? r.tabs : []).slice(0, 6).map((t: any) => ({
    name: s(t?.name, 40), purpose: s(t?.purpose), behavior: s(t?.behavior), design: s(t?.design),
    functions: (Array.isArray(t?.functions) ? t.functions : []).map((f: unknown) => s(f, 60)).filter(Boolean).slice(0, 8),
  })).filter((t: { name: string }) => t.name);
  const a = r.allow ?? {};
  return {
    appName: s(r.appName, 60),
    nature, kind,
    theme: { mode: r.theme?.mode === "light" ? "light" : "dark", colors: (Array.isArray(r.theme?.colors) ? r.theme.colors : []).filter((c: unknown) => typeof c === "string" && /^#[0-9a-f]{3,8}$/i.test(c)).slice(0, 5) },
    heroScene: s(r.heroScene, 300),
    fields: (Array.isArray(r.fields) ? r.fields : []).map((f: any) => ({ label: s(f?.label, 40), type: (["text", "long", "number", "money", "date", "select", "check"].includes(f?.type) ? f.type : "text") as ArchitectSpec["fields"][number]["type"], options: (Array.isArray(f?.options) ? f.options : []).map((o: unknown) => s(o, 30)).filter(Boolean).slice(0, 8) })).filter((f: { label: string }) => f.label).slice(0, 8),
    categories: (Array.isArray(r.categories) ? r.categories : []).map((c: unknown) => s(c, 30)).filter(Boolean).slice(0, 6),
    tabs,
    tools: (Array.isArray(r.tools) ? r.tools : []).slice(0, 6).map((t: any) => ({ id: s(t?.id, 20), label: s(t?.label, 28), ...(typeof t?.min === "number" ? { min: t.min } : {}), ...(Array.isArray(t?.inputs) ? { inputs: t.inputs.slice(0, 3).map((x: any) => s(x, 24)).filter(Boolean) } : {}), ...(t?.op ? { op: s(t.op, 6) } : {}), ...(t?.unit ? { unit: s(t.unit, 8) } : {}) })).filter((t: { id: string }) => t.id),
    ...(r.vocab && typeof r.vocab === "object" && s(r.vocab.centerLabel) ? { vocab: { badge: s(r.vocab.badge, 40), addLabel: s(r.vocab.addLabel, 24), centerLabel: s(r.vocab.centerLabel, 16), centerIcon: s(r.vocab.centerIcon, 4), ritualTitle: s(r.vocab.ritualTitle, 48), saveLabel: s(r.vocab.saveLabel, 28), cardAction: s(r.vocab.cardAction, 18), tabIcons: (Array.isArray(r.vocab.tabIcons) ? r.vocab.tabIcons : []).map((x: unknown) => s(x, 4)).slice(0, 6) } } : {}),
    ...(r.screens || r.intent ? { plan: { intent: r.intent, answers: r.answers, screens: r.screens } } : {}),
    allow: {
      routine: !!a.routine,
      whatsapp: !!a.whatsapp && hasPhone,
      route: !!a.route && hasAddress && nature === "business",
      call: !!a.call && hasPhone,
      prices: !!a.prices && /r\$\s?\d/i.test(p),
    },
  };
}

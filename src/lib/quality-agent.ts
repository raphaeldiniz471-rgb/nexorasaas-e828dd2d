// Quality Agent — validação e retentativa do gerador de sites.
// Mínimo, sem dependências novas. Usa só o SiteSpec já existente.
import type { SiteSpec } from "./site-generator.functions";

export type QAReport = { ok: boolean; issues: string[]; fixed: SiteSpec };

const FALLBACK_IMG =
  "https://images.unsplash.com/photo-1497366216548-37526070297c?w=1600&q=80&auto=format&fit=crop";

function isUrl(s: unknown): s is string {
  return typeof s === "string" && /^https?:\/\//.test(s);
}

export function validateSiteSpec(spec: SiteSpec | null | undefined): QAReport {
  const issues: string[] = [];
  if (!spec || typeof spec !== "object") {
    issues.push("spec_missing");
    return { ok: false, issues, fixed: spec as unknown as SiteSpec };
  }
  const fixed: SiteSpec = JSON.parse(JSON.stringify(spec));

  if (!fixed.brand || fixed.brand.trim().length < 2) {
    issues.push("brand_invalid");
    fixed.brand = fixed.brand?.trim() || "Studio";
  }
  if (!fixed.tagline) {
    issues.push("tagline_missing");
    fixed.tagline = "Presença digital com padrão premium.";
  }
  if (!fixed.palette?.bg || !fixed.palette?.text || !fixed.palette?.accent) {
    issues.push("palette_invalid");
    fixed.palette = {
      bg: "#0B1020",
      surface: "#121A30",
      text: "#F5F7FB",
      muted: "#9AA5BF",
      accent: "#7C3AED",
      accent2: "#22D3EE",
    };
  }
  if (!fixed.font) {
    issues.push("font_missing");
    fixed.font = "Manrope";
  }
  if (!fixed.hero?.headline) {
    issues.push("hero_invalid");
    fixed.hero = {
      eyebrow: "PREMIUM",
      headline: `${fixed.brand} — qualidade que se nota`,
      sub: fixed.tagline,
      ctaPrimary: "Falar agora",
      ctaSecondary: "Saiba mais",
    };
  }
  if (!Array.isArray(fixed.features) || fixed.features.length < 3) {
    issues.push("features_short");
    fixed.features = (fixed.features ?? []).concat([
      { title: "Atendimento próximo", desc: "Falamos com cada cliente sem roteiro engessado.", icon: "💬" },
      { title: "Resultado claro", desc: "Foco no que move o negócio.", icon: "🎯" },
      { title: "Padrão premium", desc: "Cada detalhe revisado.", icon: "✨" },
    ]).slice(0, 6);
  }
  if (!Array.isArray(fixed.testimonials) || fixed.testimonials.length < 1) {
    issues.push("testimonials_missing");
    fixed.testimonials = [
      { quote: "Atendimento e resultado excelentes.", name: "Cliente", role: "Satisfeito" },
    ];
  }
  if (!Array.isArray(fixed.pricing) || fixed.pricing.length < 1) {
    issues.push("pricing_missing");
    fixed.pricing = [
      { name: "Plano único", price: "Sob consulta", features: ["Proposta personalizada"], highlight: true },
    ];
  }
  if (!Array.isArray(fixed.faq) || fixed.faq.length < 1) {
    issues.push("faq_missing");
    fixed.faq = [{ q: "Como funciona?", a: "Entre em contato e enviamos uma proposta sob medida." }];
  }
  if (!fixed.cta?.headline) {
    issues.push("cta_missing");
    fixed.cta = { headline: "Pronto para começar?", sub: "Fale com a gente.", button: "Falar agora" };
  }
  if (!fixed.footer) fixed.footer = `© ${fixed.brand}.`;
  if (!fixed.contact) fixed.contact = { phone: "", email: "", address: "", whatsapp: "", instagram: "" };

  if (!fixed.images || !isUrl(fixed.images.hero)) {
    issues.push("hero_image_invalid");
    fixed.images = { hero: FALLBACK_IMG, gallery: fixed.images?.gallery ?? [] };
  }
  if (!Array.isArray(fixed.images.gallery)) fixed.images.gallery = [];
  fixed.images.gallery = fixed.images.gallery.filter(isUrl);
  while (fixed.images.gallery.length < 3) fixed.images.gallery.push(FALLBACK_IMG);

  // Issues fatais (que mesmo com fallback indicam falha real).
  const fatal = issues.filter((i) =>
    ["spec_missing", "palette_invalid", "hero_invalid"].includes(i),
  );
  return { ok: fatal.length === 0, issues, fixed };
}

export async function withRetry<T>(
  fn: (attempt: number) => Promise<T>,
  opts: { tries?: number; validate?: (v: T) => boolean; onRetry?: (attempt: number, err: unknown) => void } = {},
): Promise<T> {
  const tries = opts.tries ?? 3;
  let lastErr: unknown;
  for (let i = 1; i <= tries; i++) {
    try {
      const out = await fn(i);
      if (opts.validate && !opts.validate(out)) {
        lastErr = new Error("validation_failed");
        opts.onRetry?.(i, lastErr);
        continue;
      }
      return out;
    } catch (e) {
      lastErr = e;
      const msg = (e as Error)?.message ?? "";
      // Não tentar de novo em erros do usuário
      if (msg.startsWith("NO_CREDITS") || msg.includes("RATE_LIMIT")) throw e;
      opts.onRetry?.(i, e);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("retry_failed");
}

// --- Snapshots em memória (recuperação automática de modificações) ---
const snapshots = new Map<string, unknown>();
export function snapshot(key: string, value: unknown) {
  try { snapshots.set(key, JSON.parse(JSON.stringify(value))); } catch { /* ignore */ }
}
export function restore<T = unknown>(key: string): T | null {
  return (snapshots.get(key) as T) ?? null;
}
export function clearSnapshot(key: string) { snapshots.delete(key); }

// --- Diagnóstico simples de erros ---
export type DiagnosisKind =
  | "no_credits" | "rate_limit" | "network" | "auth"
  | "render" | "validation" | "integration" | "unknown";
export function diagnose(err: unknown): { kind: DiagnosisKind; message: string } {
  const msg = (err instanceof Error ? err.message : String(err ?? "")).slice(0, 300);
  if (/NO_CREDITS/i.test(msg)) return { kind: "no_credits", message: msg };
  if (/RATE_LIMIT|429/i.test(msg)) return { kind: "rate_limit", message: msg };
  if (/(401|403|unauthor|forbidden)/i.test(msg)) return { kind: "auth", message: msg };
  if (/(fetch failed|ECONNRESET|ETIMEDOUT|timeout|5\d\d)/i.test(msg)) return { kind: "network", message: msg };
  if (/render|hydrat|component/i.test(msg)) return { kind: "render", message: msg };
  if (/validation_failed|invalid|schema/i.test(msg)) return { kind: "validation", message: msg };
  if (/integration|webhook|provider/i.test(msg)) return { kind: "integration", message: msg };
  return { kind: "unknown", message: msg };
}

/**
 * safeRun: executa uma operação com retry, validação, snapshot e rollback.
 * - snapshotKey: salva o estado anterior antes da execução; em falha total, restaura.
 * - prev: estado anterior (será salvo no snapshot).
 */
export async function safeRun<T>(opts: {
  run: (attempt: number) => Promise<T>;
  validate?: (v: T) => boolean;
  tries?: number;
  snapshotKey?: string;
  prev?: unknown;
  onRetry?: (attempt: number, err: unknown) => void;
}): Promise<{ ok: true; value: T } | { ok: false; error: unknown; restored: unknown }> {
  if (opts.snapshotKey && opts.prev !== undefined) snapshot(opts.snapshotKey, opts.prev);
  try {
    const value = await withRetry(opts.run, {
      tries: opts.tries ?? 3,
      validate: opts.validate,
      onRetry: (i, e) => {
        const d = diagnose(e);
        console.warn(`[QualityAgent] retry ${i} (${d.kind}): ${d.message}`);
        opts.onRetry?.(i, e);
      },
    });
    return { ok: true, value };
  } catch (error) {
    const restored = opts.snapshotKey ? restore(opts.snapshotKey) : null;
    console.error("[QualityAgent] falha final:", diagnose(error));
    return { ok: false, error, restored };
  }
}

export const QualityAgent = { validateSiteSpec, withRetry, safeRun, snapshot, restore, clearSnapshot, diagnose };

import { photoAngle, photoSubject } from "./niche-vocab";
// Geração de fotos de produto por IA (mesmo gerador "fast" usado na loja demo).
// Só roda quando a política libera (sistemas complexos). Falha nunca bloqueia o site.
import { canGenerateAiImages } from "./image-policy";
import { modularHeroPrompt } from "./app-modular";

const GATEWAY = "https://ai.gateway.lovable.dev";
// Alta fidelidade: "medium" (~16s). "high" levou ~31s e estoura o teto de 30s da borda.
const MODEL = "openai/gpt-image-2.5-sunburst";
export const HERO_QUALITY = "medium";
export const ITEM_QUALITY = "medium";
const IMAGE_BATCH_SIZE = 5; // chamadas pequenas para respeitar o limite da borda
// Teto de espera do lote: a borda corta requisições longas (~30s). O que ficar pronto entra;
// o que atrasar mantém o visual padrão — o projeto é sempre entregue.
export const IMAGE_BATCH_DEADLINE_MS = 14_000;
export function withDeadline<T>(work: Promise<T>, ms: number, fallback: () => T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<T>((resolve) => { timer = setTimeout(() => resolve(fallback()), ms); });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "item";
// Stable suffix prevents distinct names that normalize to the same slug from overwriting one another.
const stableImageHash = (value: string) => { let hash = 2166136261; for (let i = 0; i < value.length; i++) { hash ^= value.charCodeAt(i); hash = Math.imul(hash, 16777619); } return (hash >>> 0).toString(36); };

async function generateOne(apiKey: string, prompt: string, size = "1024x1024", quality: string = ITEM_QUALITY): Promise<Uint8Array | null> {
  const res = await fetch(`${GATEWAY}/v1/images/generations`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: MODEL, prompt, quality, size }),
  });
  if (!res.ok) {
    console.warn("[v2][images] gateway", res.status, (await res.text()).slice(0, 200));
    if (res.status === 402 || res.status === 403) throw new Error(`STOP_${res.status}`);
    return null;
  }
  const json = (await res.json()) as { data?: Array<{ b64_json?: string }> };
  const b64 = json.data?.[0]?.b64_json;
  return b64 ? Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) : null;
}

// ===== Acervo de imagens: reutiliza antes de gerar (custo zero) e guarda toda imagem nova. =====
type Admin = (typeof import("@/integrations/supabase/client.server"))["supabaseAdmin"];
const STOP = new Set(["de", "da", "do", "das", "dos", "com", "para", "e", "em", "the", "and"]);
const tokens = (s: string) => slug(s).split("-").filter((t) => t.length > 2 && !STOP.has(t));
const urlFor = (path: string) => `/api/public/site-image?path=${encodeURIComponent(path)}`;

async function findInCatalog(db: Admin, kind: string, subject: string): Promise<string | null> {
  const tk = tokens(subject);
  if (!tk.length) return null;
  const { data } = await db.from("ai_image_catalog").select("id,path,tags,subject,uses").eq("kind", kind).overlaps("tags", tk).limit(30);
  let best: { id: string; path: string; uses: number } | null = null; let score = 0;
  for (const r of data ?? []) {
    const hit = tk.filter((t) => (r.tags as string[]).includes(t)).length / Math.max(tk.length, (r.tags as string[]).length);
    if (hit > score) { score = hit; best = r; }
  }
  // Exige características iguais ou muito parecidas (≥ 60% das palavras em comum).
  if (!best || score < 0.6) return null;
  await db.from("ai_image_catalog").update({ uses: best.uses + 1 }).eq("id", best.id);
  return urlFor(best.path);
}

async function saveToCatalog(db: Admin, kind: string, subject: string, path: string, prompt: string) {
  await db.from("ai_image_catalog").upsert({ path, kind, subject: slug(subject), tags: tokens(subject), prompt }, { onConflict: "path" });
}


/** Retorna { nomeDoItem: url } para os itens que receberam foto. */
export async function generateItemImagesV2(opts: { prompt: string; projectId: string; brand: string; items: string[]; portraits?: string[]; service?: boolean; deadlineMs?: number }): Promise<Record<string, string>> {
  // Estilo pedido pelo dono ("cinematográficas", "inspiradas no casaco do banner") entra em toda foto.
  const cine = /cinematogr|cinem[aá]tic/i.test(opts.prompt);
  const ref = opts.prompt.match(/(?:inspirad[ao]s?|parecid[ao]s?|no estilo|igual)\s+(?:n[ao]s?|com|a[os]?|d[ao]s?)?\s*([^.\n]{3,90})/i)?.[1];
  const look = `${cine ? "Cinematic dramatic lighting, moody editorial look, rich contrast, dark premium set" : "Clean light background, soft lighting"}${ref ? `, visual style inspired by: ${ref}` : ""}`;
  const out: Record<string, string> = {};
  // Rótulo genérico de reserva nunca vira foto (evita "serviço Geral" = marceneiro aleatório).
  opts = { ...opts, items: opts.items.filter((x) => !/^(geral|itens?|outros?|novos?|diversos|registros?)$/i.test(String(x).trim())) };
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey || !canGenerateAiImages(opts.prompt) || !/^[a-f0-9-]{36}$/.test(opts.projectId)) return out;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // Em paralelo: o tempo total é o de uma imagem só.
  const people = new Set(opts.portraits ?? []);
  await withDeadline((async () => {
    const names = [...opts.items, ...(opts.portraits ?? [])];
    for (let offset = 0; offset < names.length; offset += IMAGE_BATCH_SIZE) {
      const batch = names.slice(offset, offset + IMAGE_BATCH_SIZE);
      await Promise.all(batch.map(async (name, localIndex) => {
        const idx = offset + localIndex;
        try {
          const reused = cine || ref || people.has(name) ? null : await findInCatalog(supabaseAdmin, opts.service ? "service" : "item", name).catch(() => null);
          if (reused) { out[name] = reused; return; }
          const angle = photoAngle(opts.prompt, idx);
          const prompt = people.has(name)
            ? "Professional editorial portrait photo of a real professional named \"" + name + "\" working at \"" + opts.brand + "\" (" + photoSubject(opts.prompt) + "), confident friendly expression, upper body, in the actual workplace, " + look + ", shallow depth of field, photorealistic, no text, no watermark."
            : opts.service ? "Editorial photo of the service \"" + name + "\" being performed at \"" + opts.brand + "\" (" + photoSubject(opts.prompt) + "), real people, authentic professional setting, close-up on the result, " + look + ", shallow depth of field, photorealistic, no text, no watermark."
            : "Professional e-commerce studio product photo of \"" + name + "\" (" + photoSubject(opts.prompt) + ") for the brand \"" + opts.brand + "\". " + angle + ". " + look + ", warm neutral beige studio backdrop, no mannequin, photorealistic, no text, no watermark.";
          const bytes = await generateOne(apiKey, prompt);
          if (!bytes) return;
          const storagePath = opts.projectId + "/v2-" + slug(name) + ".png";
          const up = await supabaseAdmin.storage.from("ai-site-images").upload(storagePath, bytes, { contentType: "image/png", upsert: true });
          if (!up.error) { out[name] = urlFor(storagePath); await saveToCatalog(supabaseAdmin, people.has(name) ? "portrait" : opts.service ? "service" : "item", name, storagePath, prompt).catch(() => {}); }
        } catch (error) {
          const message = String((error as Error)?.message ?? "");
          if (message === "STOP_402" || message === "STOP_403") { Object.assign(error as object, { partialUrls: { ...out } }); throw error; }
          /* falha individual mantém visual padrão */
        }
      }));
    }
  })(), opts.deadlineMs ?? IMAGE_BATCH_DEADLINE_MS, () => undefined);
  return { ...out };
}

export type BatchedImageStatus = "ok" | "reused" | "failed_technical" | "payment_required";
export type BatchedImageResult = { urls: Record<string, string>; statuses: Record<string, BatchedImageStatus>; attempts: Record<string, number>; pending: string[]; paymentRequired: boolean; billingPending?: boolean };

/** Processa até cinco imagens por chamada; o job persistido retoma pending no polling seguinte. */
export async function generateItemImagesBatchedV2(opts: { prompt: string; projectId: string; userId: string; jobId: string; brand: string; items: string[]; portraits?: string[]; existing?: Record<string, string>; attempts?: Record<string, number>; deadlineAt?: number; batchSize?: number; service?: boolean }): Promise<BatchedImageResult> {
  const urls = { ...(opts.existing ?? {}) };
  const statuses: Record<string, BatchedImageStatus> = {};
  const attempts = { ...(opts.attempts ?? {}) };
  const pending: string[] = [];
  const people = new Set((opts.portraits ?? []).map((x) => String(x).trim()).filter(Boolean));
  const unique = [...new Set([...opts.items, ...(opts.portraits ?? [])].map((x) => String(x).trim()).filter(Boolean))];
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey || !canGenerateAiImages(opts.prompt) || !/^[a-f0-9-]{36}$/i.test(opts.projectId) || !opts.userId) {
    for (const name of unique) if (!urls[name]) statuses[name] = "failed_technical";
    return { urls, statuses, attempts, pending: [], paymentRequired: false };
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { reserveCredits, confirmCredits, releaseCredits } = await import("@/lib/credit-engine/engine.server");
  const { OPERATION, buildIdempotencyKey } = await import("@/lib/credit-engine/policy");
  const batchSize = Math.max(1, Math.min(IMAGE_BATCH_SIZE, opts.batchSize ?? IMAGE_BATCH_SIZE));
  const unfilled = unique.filter((name) => !urls[name]);
  const batch = unfilled.slice(0, batchSize), remaining = unfilled.slice(batchSize);
  const cine = /cinematogr|cinem[aá]tic/i.test(opts.prompt);
  const ref = opts.prompt.match(/(?:inspirad[ao]s?|parecid[ao]s?|no estilo|igual)\s+(?:n[ao]s?|com|a[os]?|d[ao]s?)?\s*([^\.\n]{3,90})/i)?.[1];
  const look = (cine ? "Cinematic dramatic lighting, moody editorial look, rich contrast, dark premium set" : "Clean light background, soft lighting") + (ref ? ", visual style inspired by: " + ref : "");
  const releaseReservation = async (operationId: string, reason: string): Promise<boolean> => { try { return (await releaseCredits(operationId, reason)).ok; } catch { return false; } };
  for (const name of batch) {
    if (urls[name]) { statuses[name] = "ok"; continue; }
    if (opts.deadlineAt && Date.now() >= opts.deadlineAt) { pending.push(name, ...remaining); break; }
    const priorAttempts = Number(attempts[name] ?? 0);
    if (priorAttempts >= 3) { statuses[name] = "failed_technical"; continue; }
    try {
      const reused = cine || ref || people.has(name) ? null : await findInCatalog(supabaseAdmin, opts.service ? "service" : "item", name).catch(() => null);
      if (reused) { urls[name] = reused; statuses[name] = "reused"; continue; }
      const angle = photoAngle(opts.prompt, priorAttempts);
      const prompt = people.has(name)
        ? "Professional editorial portrait photo of a real professional named \"" + name + "\" working at \"" + opts.brand + "\" (" + photoSubject(opts.prompt) + "), confident friendly expression, authentic workplace, " + look + ", photorealistic, no text, no watermark."
        : opts.service
          ? "Editorial photo of the service \"" + name + "\" being performed at \"" + opts.brand + "\" (" + photoSubject(opts.prompt) + "), authentic professional setting, " + look + ", photorealistic, no text, no watermark."
          : "Professional e-commerce studio product photo of \"" + name + "\" for the brand \"" + opts.brand + "\". " + angle + ". " + look + ", warm neutral beige studio backdrop, photorealistic, no text, no watermark.";
      const reservation = await reserveCredits({ userId: opts.userId, operation: OPERATION.IMAGE, idempotencyKey: buildIdempotencyKey(["image", opts.projectId, opts.jobId, stableImageHash(name), priorAttempts + 1]), projectId: opts.projectId, correlationId: "saas-images:" + opts.projectId, metadata: { item: name, batch: true } });
      if (!reservation.ok) {
        statuses[name] = reservation.code === "NO_CREDITS" ? "payment_required" : "failed_technical";
        if (statuses[name] === "payment_required") return { urls, statuses, attempts, pending: [], paymentRequired: true };
        attempts[name] = priorAttempts + 1; if (attempts[name] < 3) pending.push(name); continue;
      }
      attempts[name] = priorAttempts + 1;
      try {
        const bytes = await generateOne(apiKey, prompt);
        if (!bytes) { if (!(await releaseReservation(reservation.operationId, "image_generation_empty"))) return { urls, statuses: { ...statuses, [name]: "failed_technical" }, attempts, pending: [], paymentRequired: false, billingPending: true }; statuses[name] = "failed_technical"; if (attempts[name] < 3) pending.push(name); continue; }
        const storagePath = opts.projectId + "/v2-" + slug(name) + "-" + stableImageHash(name) + ".png";
        const up = await supabaseAdmin.storage.from("ai-site-images").upload(storagePath, bytes, { contentType: "image/png", upsert: true });
        if (up.error) { if (!(await releaseReservation(reservation.operationId, "image_storage_failed"))) return { urls, statuses: { ...statuses, [name]: "failed_technical" }, attempts, pending: [], paymentRequired: false, billingPending: true }; statuses[name] = "failed_technical"; if (attempts[name] < 3) pending.push(name); continue; }
        const confirmed = await confirmCredits(reservation.operationId);
        urls[name] = urlFor(storagePath);
        if (!confirmed.ok) return { urls, statuses: { ...statuses, [name]: "failed_technical" }, attempts, pending: [], paymentRequired: false, billingPending: true };
        statuses[name] = "ok";
        await saveToCatalog(supabaseAdmin, people.has(name) ? "portrait" : opts.service ? "service" : "item", name, storagePath, prompt).catch(() => {});
      } catch (error) {
        const released = await releaseReservation(reservation.operationId, "image_generation_failed");
        if (!released) return { urls, statuses: { ...statuses, [name]: "failed_technical" }, attempts, pending: [], paymentRequired: false, billingPending: true };
        const message = String((error as Error)?.message ?? "");
        if (message === "STOP_402" || message === "STOP_403") { statuses[name] = "payment_required"; return { urls, statuses, attempts, pending: [], paymentRequired: true }; }
        statuses[name] = "failed_technical"; if (attempts[name] < 3) pending.push(name);
      }
    } catch { attempts[name] = priorAttempts + 1; statuses[name] = "failed_technical"; if (attempts[name] < 3) pending.push(name); }
  }
  return { urls, statuses, attempts, pending: [...pending, ...remaining], paymentRequired: false };
}
/** Identidade visual 3D por IA para apps/SaaS: logo, capa e até 4 ícones. Falha → visual CSS padrão. */
/** Cena do banner por nicho: ternos → homens de terno; roupas → lifestyle; demais → produto em uso. */
export function heroScene(prompt: string): string {
  const t = prompt.toLowerCase();
  if (/\btern|blazer|alfaiat|costume|palet[oó]/.test(t)) return "Lifestyle campaign photography: elegant real men wearing well-tailored suits in an authentic modern urban or upscale setting, confident natural poses, natural cinematic light, shallow depth of field, people on the right side";
  if (/roupa|moda|vestu|camis|cal[cç]a|vestid|jaquet|moletom|streetwear|t[eê]nis|cal[cç]ado|bermuda|lingerie|fitness|biqu/.test(t)) return "Lifestyle fashion campaign photography: real human models with natural poses and authentic expressions wearing the actual clothes in a real everyday setting, natural cinematic light, shallow depth of field, people on the right side";
  return "Editorial commercial photography of the actual products shown in their real context of use, in an authentic setting that fits the theme, soft natural light, shallow depth of field, products on the right side";
}

/** Nicho da capa (palavra-chave estável) para reaproveitar fotos reais do acervo. */
export function heroNicheTag(prompt: string): string | null {
  const m = prompt.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/\b(barbearia|hospital|clinica|odonto|dentista|academia|restaurante|pizzaria|hamburgueria|cafeteria|padaria|salao|estetica|spa|pet ?shop|veterinari|hotel|pousada|coworking|escola|imobiliaria|advocacia|farmacia|oficina|lavanderia|floricultura|igreja|studio|tatuagem|lounge|bar)\w*/);
  return m ? m[1].replace(/\s/g, "") : null;
}
const HERO_FAST_MS = 20_000;

export async function generateBrandVisualsV2(opts: { prompt: string; projectId: string; brand: string; modules: string[]; kind?: string | null; skipHero?: boolean; scene?: string | null; deadlineMs?: number }): Promise<{ logo: string | null; hero: string | null; icons: string[] }> {
  const out = { logo: null as string | null, hero: null as string | null, icons: [] as string[] };
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey || !canGenerateAiImages(opts.prompt) || !/^[a-f0-9-]{36}$/.test(opts.projectId)) return out;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // Apps com abas/rotina: foto nova em até 14s; se atrasar, foto real do acervo do mesmo nicho (instantâneo).
  if (opts.kind === "modular" || opts.kind === "saas") {
    if (opts.skipHero) return out;
    const tag = opts.scene ? null : heroNicheTag(opts.prompt); // cena do Agente → sem acervo por palavra solta
    const stock = tag ? findInCatalog(supabaseAdmin, "hero", tag).catch(() => null) : Promise.resolve(null);
    const prompt = modularHeroPrompt(opts.prompt, opts.brand, opts.scene);
    const fresh = withDeadline((async () => {
      try {
        const bytes = await generateOne(apiKey, prompt, "1536x1024", HERO_QUALITY);
        if (!bytes) return null;
        const path = `${opts.projectId}/v2-visual-hero.png`;
        const up = await supabaseAdmin.storage.from("ai-site-images").upload(path, bytes, { contentType: "image/png", upsert: true });
        if (up.error) return null;
        if (tag) await saveToCatalog(supabaseAdmin, "hero", tag, path, prompt).catch(() => {});
        return urlFor(path);
      } catch (error) {
        const message = String((error as Error)?.message ?? "");
        if (message === "STOP_402" || message === "STOP_403") { Object.assign(error as object, { partialUrls: { ...out } }); throw error; }
        return null;
      }
    })(), opts.deadlineMs ?? HERO_FAST_MS, () => null);
    out.hero = (await fresh) ?? (await stock);
    return out;
  }
  const colors = [...new Set((opts.prompt.toLowerCase().match(/\b(preto|branco|cinza|dourad[oa]s?|ouro|verde|azul|roxo|violeta|vermelho|laranja|rosa|amarelo|bege|marrom|bronze|prata|ciano|turquesa)\b/g) ?? []))].slice(0, 4).join(", ");
  const glow = colors ? `color palette strictly: ${colors}` : "subtle accent glow";
  const style = `ultra-detailed premium 3D render, frosted glass and brushed metal, caustic reflections, volumetric soft studio lighting, depth of field, 8k octane quality, dark background, ${glow}, no text, no letters, no watermark`;
  // App modular (rotina/serviço de qualquer nicho): só a foto lifestyle do banner, sem 3D.
  const jobs: Array<[string, string]> = opts.kind === "modular" ? (opts.skipHero ? [] : [["hero", modularHeroPrompt(opts.prompt, opts.brand)]]) : [
    ["logo", `Minimal 3D app icon symbol for a software brand called "${opts.brand}", ${style}, centered`],
    ["hero", opts.kind === "store" || opts.kind === "marketplace"
      ? `Cinematic wide e-commerce campaign banner for the retail brand "${opts.brand}": ${opts.prompt.slice(0, 220)}. ${heroScene(opts.prompt)}, natural true-to-life colors, no color tint, no color grading toward any brand color, empty negative space on the left for headline, photorealistic, strictly no mannequins, no 3D renders, no plastic figures, no headless busts, no text, no letters, no watermark`
      : `Wide atmospheric abstract mesh-lighting background for the "${opts.brand}" SaaS dashboard, volumetric light, ${style}`],
    ...opts.modules.slice(0, 4).map((m, i): [string, string] => [`icon${i}`, `Single 3D icon representing "${m}" for a business dashboard, ${style}, centered, isolated`]),
  ].filter(([k]) => !(opts.skipHero && k === "hero")) as Array<[string, string]>;
  // Em paralelo: ~10s no total em vez de 1 min em série.
  const partial: Array<string | null> = jobs.map(() => null);
  const urls = await withDeadline(Promise.all(jobs.map(async ([key, prompt], i) => {
    try {
      // Ícones de módulo são genéricos: reaproveita do acervo. Logo e capa são da marca.
      const mod = key.startsWith("icon") ? opts.modules[i - 2] : null;
      if (mod) { const reused = await findInCatalog(supabaseAdmin, "icon", mod).catch(() => null); if (reused) return reused; }
      const bytes = await generateOne(apiKey, prompt, key === "hero" ? "1536x1024" : "1024x1024", key === "hero" ? HERO_QUALITY : ITEM_QUALITY);
      if (!bytes) return null;
      const path = `${opts.projectId}/v2-visual-${key}.png`;
      const up = await supabaseAdmin.storage.from("ai-site-images").upload(path, bytes, { contentType: "image/png", upsert: true });
      if (up.error) return null;
      await saveToCatalog(supabaseAdmin, mod ? "icon" : "brand", mod ?? `${opts.brand} ${key}`, path, prompt).catch(() => {});
      partial[i] = urlFor(path);
      return partial[i];
    } catch (error) {
      const message = String((error as Error)?.message ?? "");
      if (message === "STOP_402" || message === "STOP_403") {
        const partialUrls: Record<string, string> = {};
        jobs.forEach(([name], index) => { if (partial[index]) partialUrls[name] = partial[index] as string; });
        Object.assign(error as object, { partialUrls });
        throw error;
      }
      return null;
    }
  })), IMAGE_BATCH_DEADLINE_MS, () => [...partial]);
  jobs.forEach(([key], i) => { const url = urls[i]; if (!url) return; if (key === "logo") out.logo = url; else if (key === "hero") out.hero = url; else out.icons.push(url); });
  return out;
}

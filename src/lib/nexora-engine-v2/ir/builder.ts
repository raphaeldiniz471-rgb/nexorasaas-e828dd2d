/**
 * Construtor determinístico da Universal IR (puro, sem HTML).
 * Recebe o pedido do usuário, consulta `readIntent` uma única vez e reaproveita os
 * leitores factuais existentes para produzir uma especificação verificável e extensível.
 */
import { normalizeUniversalStructure } from "../universal/reading";
import { readIntent, type Intent } from "../universal-intent";
import {
  CAPABILITY_REGISTRY,
  checkCapabilityConditions,
  resolveCapabilities,
  type BlockFamily,
  type CapabilityId,
} from "../capabilities/registry";
import { IR_VERSION, validateIR, type ApplicationContract, type IREntity, type IRFlow, type IRModule, type IRRelation, type IRScreen, type UniversalIR } from "./schema";
import { declaredEntities, parseRequirements, slugify, type Entity, type Field } from "../structure";
import { readFreeSite } from "../site/free";
import { readShowcase } from "../site/showcase";
import { siteDesign } from "../site/design";
import { nativeBookingSpec, normalizeBookingSpec } from "../booking";
import { courierMarker, extractOps, fallbackBlueprint, normalizeBlueprint, pickAccentHex, pickPromptPalette } from "../app-blueprint";
import { extractDeclaredTabs, navIcon, pickAddress, pickHeaderBrand, WA } from "../prompt-tabs";
import { pixKeyFromPrompt } from "../pix";
import { buildChameleonSpec, pickChameleonBrand, withDeclaredTabs } from "../chameleon";
import { buildModularSpec, extractFeatures, widgetKind } from "../app-modular";
import { extractMediaItems, isVideoApp } from "../media-app";
import { parseCatalogIntent, wantsLightTheme } from "../intent";
import type { Blueprint } from "../vision";

export interface BuildIRInput {
  prompt: string;
  brand?: string;
  userImages?: readonly string[];
  reference?: Blueprint | null;
}

const BLOCK_LABELS: Record<BlockFamily, string> = {
  presentation: "Apresentação institucional",
  commerce: "Vitrine e comércio",
  booking: "Agendamento de horários",
  records: "Registros e coleções",
  routine: "Acompanhamento e rotina",
  dashboard: "Dashboard e indicadores",
  finance: "Gestão financeira",
  auth: "Usuários e permissões",
  media: "Catálogo e player de mídia",
};

const COMMERCE_SIG = /\b(loja\s+virtual|e-?commerce|carrinho|frete|cupom|cupons|venda\s+de|vender\s+\w+|estoque|checkout|pix)\b/i;
const BOOKING_SIG = /\b(agendamento\s+de|agendar\s+(?:aulas?|hor[aá]rios?|consultas?|sess[oõ]es)|marcar\s+hor[aá]rio|reservar\s+aulas?|grade\s+de\s+hor[aá]rios)\b/i;
const ROUTINE_SIG = /\b(rotina\s+semanal|marcar\s+presen[cç]a|checklist\s+di[aá]rio|h[aá]bitos|acompanhamento\s+semanal|meu\s+progresso|cron[oô]metro|timer|pomodoro)\b/i;
const FINANCE_SIG = /\b(receitas?\s+e\s+despesas?|fluxo\s+de\s+caixa|gest[aã]o\s+financeira|lan[cç]amentos?\s+financeiros?|faturas?|cobran[cç]as?)\b/i;
const DASH_SIG = /\b(dashboard|painel\s+de\s+indicadores|gr[aá]ficos?|m[eé]tricas|relat[oó]rios?)\b/i;
const AUTH_SIG = /\b(login|entrar|criar\s+conta|multiusu[aá]rio|permiss[oõ]es|perfis?\s+de\s+acesso|assinantes?|planos?\s+mensais?)\b/i;
const ATTACH_SIG = /\b(anexos?|upload\s+de|enviar\s+arquivo|comprovantes?|documentos?\s+em\s+pdf)\b/i;

function toIRField(f: Field): IREntity["fields"][number] {
  const out: IREntity["fields"][number] = { name: f.name, label: f.label, type: f.type, required: f.required };
  if (f.options && f.options.length > 0) out.options = f.options;
  if (f.expr) out.expr = f.expr;
  return out;
}

function detectRelations(entities: readonly Entity[]): Map<string, IRRelation[]> {
  const map = new Map<string, IRRelation[]>();
  const byKey = new Map<string, string>();
  for (const e of entities) {
    byKey.set(e.slug, e.slug);
    byKey.set(slugify(e.singular), e.slug);
  }
  for (const e of entities) {
    const rels: IRRelation[] = [];
    for (const f of e.fields) {
      const target = byKey.get(f.name) ?? byKey.get(f.name.replace(/_id$/, ""));
      if (target && target !== e.slug && !rels.some((r) => r.field === f.name)) {
        rels.push({ field: f.name, targetEntity: target, cardinality: "many_to_one", onDelete: "restrict" });
      }
    }
    map.set(e.slug, rels);
  }
  return map;
}

function resolveBrand(prompt: string, explicit?: string, freeBrand?: string | null, showBrand?: string | null): string {
  const inline = prompt.match(/(?:para\s+a\s+marca|marca\s*:|chamad[oa]\s+|nome(?:\s+do\s+projeto|\s+da\s+marca)?\s*:)\s*["“]?([A-ZÀ-Ú][A-Za-zÀ-ú0-9&.-]*(?:\s+[A-Za-zÀ-ú0-9&.-]+){0,5})/)?.[1]?.trim();
  const candidate = explicit?.trim() || freeBrand?.trim() || showBrand?.trim() || inline || pickHeaderBrand(prompt) || pickChameleonBrand(prompt);
  return candidate && candidate.length >= 2 ? candidate.slice(0, 80) : "Projeto Nexora";
}

function primaryKindOf(intent: Intent, blocks: readonly BlockFamily[]): UniversalIR["meta"]["primaryKind"] {
  const functional = blocks.filter((b) => b !== "auth");
  if (functional.length >= 3 && !intent.site && intent.kind !== "saas") return "hybrid";
  if (intent.kind === "saas") return "saas";
  if (intent.kind === "store" || intent.delivery || (blocks.includes("commerce") && !intent.site)) return "commerce";
  if (intent.site && functional.length <= 1) return "website";
  if (intent.site && functional.length > 1) return "hybrid";
  return "application";
}


/** Extracts only explicitly declared variant dimensions and associates them with a product. */
function extractDeclaredVariantAttributes(prompt: string, productNames: string[]): Map<number, Record<string, string[]>> {
  const result = new Map<number, Record<string, string[]>>();
  const lines = String(prompt ?? "").replace(/\r\n?|[\u2028\u2029]/g, "\n").split("\n");
  let activeProduct: number | null = null;
  for (const line of lines) {
    const segments = line.split(/(?<=[.?!;])\s+/);
    for (const segment of segments) {
      const lower = segment.toLocaleLowerCase("pt-BR");
      const inlineProduct = productNames.reduce<number | null>((best, name, index) =>
        name.length > 1 && lower.includes(name.toLocaleLowerCase("pt-BR")) &&
        (best === null || name.length > productNames[best]!.length) ? index : best, null) ?? -1;
      if (inlineProduct >= 0 && /\bR\$\s*\d/i.test(segment)) activeProduct = inlineProduct;
      const match = segment.match(/\b(tamanhos?|cores?|modelos?|voltagens?|sabores?|materiais?|vers[oõ]es?|tipos?|capacidades?)\b\s*:\s*(.+)$/i);
      if (!match) continue;
      const target = inlineProduct >= 0 ? inlineProduct : activeProduct ?? (productNames.length === 1 ? 0 : null);
      if (target === null) continue;
      const label = match[1].toLocaleLowerCase("pt-BR");
      const key = label.startsWith("tamanho") ? "Tamanho"
        : label.startsWith("cor") ? "Cor"
        : label.startsWith("modelo") ? "Modelo"
        : label.startsWith("voltag") ? "Voltagem"
        : label.startsWith("sabor") ? "Sabor"
        : label.startsWith("materi") ? "Material"
        : label.startsWith("vers") ? "Versão"
        : label.startsWith("capac") ? "Capacidade"
        : label.charAt(0).toUpperCase() + label.slice(1);
      const values = match[2].split(/[,;|/]|\s+e\s+/i)
        .map(value => value.replace(/^[\s"'“”]+|[\s."'“”]+$/g, "").trim())
        .filter(value => value.length > 0 && value.length <= 80);
      if (!values.length) continue;
      const attributes = result.get(target) ?? {};
      const current = attributes[key] ?? [];
      for (const value of values) if (!current.some(existing => existing.toLocaleLowerCase("pt-BR") === value.toLocaleLowerCase("pt-BR"))) current.push(value);
      if (current.length) attributes[key] = current.slice(0, 20);
      result.set(target, attributes);
    }
  }
  return result;
}

export function buildUniversalIR(input: BuildIRInput): UniversalIR {
  const prompt = String(input.prompt ?? "").trim();
  const intent = readIntent(prompt);
  const free = readFreeSite(prompt, true);
  const showcase = readShowcase(prompt);
  const brand = resolveBrand(prompt, input.brand, free?.brand, showcase?.brand);

  const wantsBooking = intent.booking || BOOKING_SIG.test(prompt);
  const wantsRoutine = intent.modular || ROUTINE_SIG.test(prompt);
  const wantsFinance = FINANCE_SIG.test(prompt);
  const wantsMedia = intent.kind === "media";
  // A management request ("sistema para clínica", "plataforma de gestão") or records the owner wrote out are cadastros even without SaaS jargon.
  const structure = normalizeUniversalStructure(prompt);
  const wantsRecords = intent.kind === "saas" || intent.chameleon || wantsFinance || declaredEntities(structure).length > 0
    || (!intent.site && !intent.freeSite && !intent.showcaseSite && /\b(sistema|plataforma|software|erp|crm)\s+(?:de|para|da|do)\b|\b(?:gest[aã]o|controle|cadastros?)\s+de\s+[a-zà-ú]{3,}/i.test(prompt));
  const wantsCommerce = intent.kind === "store" || intent.delivery || (intent.kind !== "saas" && !wantsRecords && COMMERCE_SIG.test(prompt));
  const wantsPresentation = intent.site || intent.freeSite || intent.showcaseSite || Boolean(showcase) || /\b(vitrine|institucional|p[aá]gina\s+inicial|sobre\s+n[oó]s|faq)\b/i.test(prompt);

  const req = wantsRecords ? parseRequirements(structure) : { entities: [], routes: [], dash: [] };
  const bookingSpec = wantsBooking ? nativeBookingSpec(prompt) : null;
  const bp = wantsCommerce ? fallbackBlueprint(prompt, 200) : null;
  const ops = wantsCommerce ? extractOps(prompt) : null;
  const catIntent = wantsCommerce ? parseCatalogIntent(prompt) : null;
  const chamSpec = intent.chameleon ? buildChameleonSpec(prompt, brand) : null;
  const routineFeatures = wantsRoutine ? extractFeatures(prompt) : [];
  const tabs = intent.tabsDeclared ? extractDeclaredTabs(prompt) : [];
  const mediaItems = wantsMedia ? extractMediaItems(prompt) : [];

  // Entidades estruturadas (sem inventar quando não pedidas)
  const rawEntities: Entity[] = [...req.entities];
  if (chamSpec && rawEntities.length === 0) {
    const fMap: Record<string, Field["type"]> = { text: "text", long: "longtext", date: "date", number: "number", select: "status", check: "status" };
    rawEntities.push({
      slug: slugify(chamSpec.plural || "itens"),
      label: chamSpec.plural || "Itens",
      singular: chamSpec.noun || "Item",
      view: "cards",
      fields: chamSpec.fields.map((f) => ({
        name: slugify(f.key || f.label),
        label: f.label,
        type: fMap[f.type] ?? "text",
        required: f.key === "title",
        ...(f.options?.length ? { options: f.options } : {}),
      })),
    });
  }
  const relMap = detectRelations(rawEntities);
  const entities: IREntity[] = rawEntities.map((e) => ({
    slug: e.slug,
    label: e.label,
    singular: e.singular,
    fields: e.fields.map(toIRField),
    view: e.view ?? "table",
    relations: relMap.get(e.slug) ?? [],
  }));

  // Capacidades pedidas explicitamente pelo contexto
  const requested: CapabilityId[] = [];
  const ask = (id: CapabilityId) => { if (!requested.includes(id)) requested.push(id); };

  if (wantsPresentation) {
    ask("presentation.pages");
    if (free?.sections.some((s) => s.kind === "faq") || /\bfaq|perguntas?\s+frequentes?\b/i.test(prompt)) ask("presentation.faq");
    if (WA(prompt) || pickAddress(prompt) || free?.sections.some((s) => s.kind === "contact")) ask("presentation.contact");
    if (free?.sections.some((s) => s.kind === "gallery") || (input.userImages?.length ?? 0) > 0) ask("presentation.gallery");
  }
  if (wantsCommerce) {
    ask("commerce.catalog");
    ask("commerce.cart");
    if (/\bfrete|entrega|delivery|envio\b/i.test(prompt) || intent.delivery || intent.kind === "store") ask("commerce.shipping");
    if (/\bpix|pagamento|checkout|cart[aã]o|comprar\b/i.test(prompt) || Boolean(ops?.pixKey) || intent.kind === "store") ask("commerce.payment");
    if (/\bestoque|invent[aá]rio\b/i.test(prompt)) ask("commerce.inventory");
    if (/\bcupom|cupons|desconto\b/i.test(prompt) || (ops?.coupons.length ?? 0) > 0) ask("commerce.coupons");
  }
  if (wantsBooking) {
    ask("booking.services");
    ask("booking.slots");
    if ((bookingSpec?.staff.length ?? 0) > 0 || /\bprofissionais?|barbeiros?|m[eé]dicos?|instrutor/i.test(prompt)) ask("booking.staff");
  }
  if (entities.length > 0) {
    ask("records.crud");
    ask("records.search");
    if (entities.some((e) => e.relations.length > 0)) ask("records.relations");
    if (ATTACH_SIG.test(prompt)) ask("records.attachments");
  }
  if (wantsRoutine) {
    ask("routine.checklist");
    ask("routine.progress");
    if (/\bhist[oó]rico|evolu[cç][aã]o|semanal|dias\b/i.test(prompt)) ask("routine.history");
    if (/\btimer|cron[oô]metro|pomodoro|descanso\b/i.test(prompt)) ask("routine.timer");
  }
  if (wantsFinance) {
    ask("finance.ledger");
    if (/\bsaldo|fluxo\s+de\s+caixa|resumo\b/i.test(prompt)) ask("finance.cashflow");
    if (/\bfaturas?|cobran[cç]as?|assinaturas?\b/i.test(prompt)) ask("finance.billing");
  }
  if ((req.dash?.length ?? 0) > 0 || DASH_SIG.test(prompt)) {
    ask("dashboard.metrics");
    if (/\bgr[aá]ficos?|charts?|visualiza[cç][aã]o\b/i.test(prompt) || (req.dash?.length ?? 0) > 0) ask("dashboard.charts");
    if (/\brelat[oó]rios?|exportar|csv|pdf\b/i.test(prompt)) ask("dashboard.reports");
  }
  if (wantsMedia) {
    ask("media.catalog");
    ask("media.player");
  }
  if (intent.kind === "saas" || AUTH_SIG.test(prompt)) {
    ask("auth.accounts");
    if (/\bpermiss[oõ]es|pap[eé]is|perfis?\s+de\s+acesso|administrador|equipe|vendedores?\b/i.test(prompt) || intent.kind === "saas") {
      ask("auth.roles");
    }
  }
  if (requested.length === 0) ask("presentation.pages");

  const capRes = resolveCapabilities(requested);
  const itemsCount = (bp?.items.length ?? 0) || (showcase?.items.length ?? 0) || (catIntent?.count ?? 0);
  const servicesCount = bookingSpec?.services.length ?? 0;
  const hasNumericField = entities.some((e) => e.fields.some((f) => f.type === "number" || f.type === "money" || f.type === "calc"));
  const cond = checkCapabilityConditions(capRes.resolved, {
    itemsCount,
    servicesCount,
    entitiesCount: entities.length,
    sectionsCount: free?.sections.length ?? 0,
    featuresCount: routineFeatures.length,
    mediaCount: mediaItems.length,
    hasNumericField,
    hasRelation: entities.some((e) => e.relations.length > 0),
  });

  // Telas e rotas derivadas dos blocos/entidades/abas declaradas
  const screens: IRScreen[] = [];
  const addScreen = (s: IRScreen) => { if (!screens.some((x) => x.id === s.id)) screens.push(s); };
  const isPrivateDefault = intent.kind === "saas" || capRes.resolved.includes("auth.accounts");

  if (wantsPresentation) addScreen({ id: "inicio", path: "/", label: "Início", access: "public", blocks: ["presentation"], entitySlug: null });
  if (wantsCommerce) addScreen({ id: "loja", path: screens.length ? "/loja" : "/", label: "Loja", access: "public", blocks: ["commerce"], entitySlug: null });
  if (wantsBooking) addScreen({ id: "agenda", path: screens.length ? "/agenda" : "/", label: "Agendamento", access: "public", blocks: ["booking"], entitySlug: null });
  if (wantsRoutine) addScreen({ id: "rotina", path: screens.length ? "/rotina" : "/", label: "Rotina", access: isPrivateDefault ? "authenticated" : "public", blocks: ["routine"], entitySlug: null });
  if (wantsMedia) addScreen({ id: "midia", path: screens.length ? "/midia" : "/", label: "Mídia", access: "public", blocks: ["media"], entitySlug: null });
  if (capRes.blocks.includes("dashboard")) addScreen({ id: "dashboard", path: screens.length ? "/dashboard" : "/", label: "Dashboard", access: isPrivateDefault ? "authenticated" : "public", blocks: ["dashboard"], entitySlug: null });
  for (const e of entities) {
    addScreen({ id: e.slug, path: `/${e.slug}`, label: e.label, access: isPrivateDefault ? "authenticated" : "public", blocks: ["records"], entitySlug: e.slug });
  }
  for (const t of tabs) {
    const id = slugify(t.title);
    const mainBlock = capRes.blocks.find((b) => b !== "auth") ?? "presentation";
    addScreen({ id, path: screens.length ? `/${id}` : "/", label: t.title, access: "public", blocks: [mainBlock], entitySlug: null });
  }
  if (screens.length === 0) addScreen({ id: "inicio", path: "/", label: "Início", access: "public", blocks: [capRes.blocks[0] ?? "presentation"], entitySlug: null });

  // Módulos agrupados por família de bloco
  const modules: IRModule[] = capRes.blocks.map((block) => ({
    id: `mod_${block}`,
    block,
    label: BLOCK_LABELS[block],
    capabilities: capRes.resolved.filter((c) => CAPABILITY_REGISTRY[c].block === block),
    entitySlugs: block === "records" || block === "finance" ? entities.map((e) => e.slug) : [],
    screenIds: screens.filter((s) => s.blocks.includes(block)).map((s) => s.id),
  }));

  // Fluxos principais derivados das capacidades reais
  const flows: IRFlow[] = [];
  const firstScreen = screens[0]?.id ?? "inicio";
  if (capRes.resolved.includes("commerce.payment")) {
    flows.push({ id: "checkout", label: "Finalizar compra", trigger: "submit_order", fromScreen: screens.find((s) => s.blocks.includes("commerce"))?.id ?? firstScreen, toScreen: null, capabilities: ["commerce.catalog", "commerce.cart", "commerce.payment"], serverEnforced: true });
  }
  if (capRes.resolved.includes("booking.slots")) {
    flows.push({ id: "book_slot", label: "Confirmar agendamento", trigger: "confirm_booking", fromScreen: screens.find((s) => s.blocks.includes("booking"))?.id ?? firstScreen, toScreen: null, capabilities: ["booking.services", "booking.slots", "booking.anticollision"], serverEnforced: true });
  }
  if (capRes.resolved.includes("records.crud") && entities[0]) {
    flows.push({ id: "save_record", label: "Salvar registro", trigger: "save_entity", fromScreen: screens.find((s) => s.entitySlug === entities[0]?.slug)?.id ?? firstScreen, toScreen: null, capabilities: ["records.crud", "data.isolation"], serverEnforced: true });
  }
  if (capRes.resolved.includes("routine.checklist")) {
    flows.push({ id: "toggle_routine", label: "Marcar progresso", trigger: "toggle_check", fromScreen: screens.find((s) => s.blocks.includes("routine"))?.id ?? firstScreen, toScreen: null, capabilities: ["routine.checklist", "routine.progress"], serverEnforced: false });
  }

  // Permissões e segurança estrutural
  const hasRoles = capRes.resolved.includes("auth.roles");
  const hasAccounts = capRes.resolved.includes("auth.accounts");
  const permissions: UniversalIR["permissions"] = {
    mode: hasRoles ? "role_based" : hasAccounts ? "account_scoped" : "public",
    roles: hasRoles ? ["public", "client", "staff", "owner"] : hasAccounts ? ["public", "client", "owner"] : ["public"],
    tenantIsolation: capRes.resolved.includes("data.isolation"),
    privateRecordsByDefault: entities.length > 0 || hasAccounts,
    serverAuthRequired: capRes.serverEnforced.length > 0,
  };

  // Contrato comercial tipado: só materializa itens/categorias declarados no prompt.
  const commerce = wantsCommerce && bp ? ((): NonNullable<UniversalIR["commerce"]> => {
    const toCents = (value: string | number | null | undefined): number | null => {
      if (value == null || value === "") return null;
      const raw = typeof value === "number" ? null : String(value).replace(/[^0-9,.]/g, "");
      const parsed = typeof value === "number" ? value : Number(raw!.includes(",") ? raw!.replace(/\./g, "").replace(",", ".") : /\.\d{1,2}$/.test(raw!) ? raw! : raw!.replace(/\./g, ""));
      return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) : null;
    };
    const storeSlug = slugify(brand);
    const categoryNames = [...new Set(bp.items.map(item => item.category?.trim()).filter((x): x is string => !!x))];
    const categoriesBySlug = new Map<string, { id: string; slug: string; name: string; parentId: null }>();
    for (const name of categoryNames) {
      const slug = slugify(name);
      if (!categoriesBySlug.has(slug)) categoriesBySlug.set(slug, { id: `category_${slug}`, slug, name, parentId: null });
    }
    const categories = [...categoriesBySlug.values()];
    const categoryByName = new Map(categoryNames.map(name => [name, categoriesBySlug.get(slugify(name))!.id]));
    // IDs ordinais preservam a identidade durante renomeações sem depender do nome.
    const declaredAttributes = extractDeclaredVariantAttributes(prompt, bp.items.slice(0, 200).map(item => item.name));
    const variants: Array<{ id: string; productId: string; sku: string | null; attributes: Record<string, string>; priceCents: number | null }> = [];
    const inventory: Array<{ productId: string; variantId: string | null; tracked: boolean; initialQuantity: number | null; lowStockThreshold: number | null }> = [];
    const products = bp.items.slice(0, 200).map((item, index) => {
      const identity = String(index + 1).padStart(3, "0");
      const productId = `product_${identity}`;
      const cleanName = (raw: string) => raw.replace(/[\s.,;–-]+(?:whats\s?app|pix|telefone|tel\.?|endere[cç]o|instagram|e-?mail)\b.*$/i, "").trim();
      const name = cleanName(item.name).slice(0, 160) || item.name.slice(0, 160);
      const attributes = Object.entries(declaredAttributes.get(index) ?? {}).filter(([, values]) => values.length > 0);
      let combinations: Array<Record<string, string>> = [{}];
      for (const [attribute, values] of attributes) {
        combinations = combinations.flatMap(combination => values.map(value => ({ ...combination, [attribute]: value })));
      }
      if (variants.length + (attributes.length ? combinations.length : 0) > 1000) {
        throw new Error("O catálogo excede o limite de 1.000 variantes declaradas; reduza as combinações para continuar.");
      }
      const variantIds = attributes.length ? combinations.map((_, variantIndex) => `variant_${identity}_${String(variantIndex + 1).padStart(3, "0")}`) : [];
      combinations.forEach((combination, variantIndex) => {
        if (!attributes.length) return;
        const variantId = variantIds[variantIndex]!;
        variants.push({ id: variantId, productId, sku: null, attributes: combination, priceCents: null });
        inventory.push({ productId, variantId, tracked: capRes.resolved.includes("commerce.inventory"), initialQuantity: null, lowStockThreshold: null });
      });
      if (!variantIds.length) inventory.push({ productId, variantId: null, tracked: capRes.resolved.includes("commerce.inventory"), initialQuantity: null, lowStockThreshold: null });
      const rawImage = typeof item.image === "string" ? item.image.trim() : "";
      let image: string | null = null;
      if (rawImage && rawImage.length <= 2000) {
        try {
          const parsedImage = new URL(rawImage);
          if (parsedImage.protocol === "http:" || parsedImage.protocol === "https:") image = rawImage;
        } catch { /* invalid or relative image URLs are not product data */ }
      }
      return {
        id: productId,
        slug: productId,
        name,
        description: item.description?.slice(0, 1000) ?? null,
        categoryId: item.category ? categoryByName.get(item.category.trim()) ?? null : null,
        priceCents: toCents(item.price),
        image,
        variantIds,
        inventoryTracked: capRes.resolved.includes("commerce.inventory"),
        active: true,
      };
    });
    // Cupons só existem quando o prompt declara código e regra de desconto.
    const coupons = [...prompt.matchAll(/\bcupom\s+["“']?([A-Za-z0-9_-]{3,40})["”']?([^\n.;]{0,180})/gi)]
      .slice(0, 50)
      .flatMap(match => {
        const code = match[1]!.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 32);
        const rule = match[2] ?? "";
        const percentage = rule.match(/(\d{1,3})\s*%/);
        const fixed = rule.match(/R\$\s*(\d{1,5}(?:\.\d{3})*(?:,\d{1,2})?|\d{1,5}(?:,\d{1,2})?)/i);
        if (code.length < 3 || (!percentage && !fixed)) return [];
        const kind = percentage ? "percentage" as const : "fixed" as const;
        const value = percentage ? Number(percentage[1]) : toCents(fixed![1]);
        if (value == null || value <= 0 || (kind === "percentage" && (!Number.isInteger(value) || value > 100))) return [];
        const minimum = rule.match(/compras?\s+(?:acima|a partir)\s+de\s+R\$\s*(\d{1,5}(?:\.\d{3})*(?:,\d{1,2})?|\d{1,5}(?:,\d{1,2})?)/i);
        const maximum = rule.match(/(?:teto|desconto\s+m[aá]ximo|m[aá]ximo\s+de\s+desconto)[^\dR$]{0,16}R\$\s*(\d{1,5}(?:\.\d{3})*(?:,\d{1,2})?|\d{1,5}(?:,\d{1,2})?)/i);
        const usage = rule.match(/(?:limite|m[aá]ximo)\s+de\s+(\d{1,7})\s+(?:usos?|utiliza[cç][oõ]es?|resgates?)/i);
        return [{
          code,
          kind,
          value,
          minimumOrderCents: minimum ? toCents(minimum[1]) : null,
          maximumDiscountCents: maximum ? toCents(maximum[1]) : null,
          usageLimit: usage ? Number(usage[1]) : null,
        }];
      })
      .filter((coupon, index, all) => all.findIndex(other => other.code === coupon.code) === index);
    const hasShipping = capRes.resolved.includes("commerce.shipping");
    const hasPayment = capRes.resolved.includes("commerce.payment");
    // Só declara métodos explicitamente mencionados; PAC/SEDEX não implicam integração real.
    const shippingMethods: Array<{ id: "pac" | "sedex" | "fixed" | "pickup" | "free"; label: string; feeCents: number | null }> = [];
    if (/\bpac\b/i.test(prompt)) shippingMethods.push({ id: "pac", label: "PAC", feeCents: null });
    if (/\bsedex\b/i.test(prompt)) shippingMethods.push({ id: "sedex", label: "SEDEX", feeCents: null });
    if (/\b(retirada|retirar|buscar\s+no\s+local|pickup)\b/i.test(prompt)) shippingMethods.push({ id: "pickup", label: "Retirada", feeCents: null });
    if (/\btaxa\s+fixa\s+(?:de\s+)?(?:entrega|frete)\b/i.test(prompt)) {
      shippingMethods.push({ id: "fixed", label: "Taxa fixa de entrega", feeCents: toCents(bp.deliveryFee) });
    }
    const freeShippingThresholdCents = toCents(bp.freeDeliveryOver);
    if (freeShippingThresholdCents !== null && /\bfrete\s+gr[aá]tis\b|\bentrega\s+gr[aá]tis\b/i.test(prompt)) {
      shippingMethods.push({ id: "free", label: "Frete grátis", feeCents: 0 });
    }
    return {
      capabilities: {
        catalog: capRes.resolved.includes("commerce.catalog"),
        cart: capRes.resolved.includes("commerce.cart"),
        inventory: capRes.resolved.includes("commerce.inventory"),
        shipping: capRes.resolved.includes("commerce.shipping"),
        payment: capRes.resolved.includes("commerce.payment"),
        coupons: capRes.resolved.includes("commerce.coupons"),
      },
      store: { id: `store_${storeSlug}`, slug: storeSlug, name: brand, currency: "BRL" as const, locale: "pt-BR" as const },
      categories,
      products,
      variants,
      inventory,
      cart: { fields: ["productId", "variantId", "quantity", "unitPriceCents", "lineTotalCents", "subtotalCents", "discountCents", "shippingCents", "totalCents"], maxLines: 60, maxQuantityPerLine: 99, guestAllowed: !/\b(?:login\s+obrigat[oó]rio|exige\s+login|requer\s+login|somente\s+clientes\s+cadastrados|apenas\s+usu[aá]rios\s+autenticados|conta\s+obrigat[oó]ria)\b/i.test(prompt), totalsAuthority: "server" as const },
      shipping: {
        fields: ["methodId", "regionUf", "amountCents", "estimatedDays", "expiresAt"],
        methods: shippingMethods,
        enabled: hasShipping,
        strategy: !hasShipping || shippingMethods.length === 0 ? "none" as const : shippingMethods.some(method => method.id === "fixed") ? "fixed" as const : "none" as const,
        calculationAuthority: "server" as const,
        fixedFeeCents: toCents(bp.deliveryFee),
        freeShippingThresholdCents,
        supportedRegions: [],
      },
      coupons,
      order: {
        fields: ["id", "storeId", "buyerId", "buyerEmail", "items", "subtotalCents", "discountCents", "shippingCents", "totalCents", "couponCode", "status", "paymentStatus", "paymentReference", "createdAt"],
        idStrategy: "server_generated" as const,
        statuses: ["pending_payment", "paid", "processing", "shipped", "delivered", "cancelled", "refunded"],
        priceAuthority: "server" as const,
        paymentConfirmation: hasPayment ? "verified_gateway" as const : "manual" as const,
        stockCommit: "server_transaction" as const,
      },
    };
  })() : undefined;


  // ApplicationContract: projeção factual dos leitores legados; não compila HTML nem altera seus contratos.
  const toApplicationCents = (value: string | number | null | undefined): number | null => {
    if (value == null || value === "") return null;
    const raw = typeof value === "number" ? null : String(value).replace(/[^0-9,.\-]/g, "");
    const parsed = typeof value === "number" ? value : Number(raw!.includes(",") ? raw!.replace(/\./g, "").replace(",", ".") : raw!);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) : null;
  };
  const brl = (value: number | null): string | null => value == null || !Number.isFinite(value) ? null : `R$ ${value.toFixed(2).replace(".", ",")}`;
  const appBase = { brand, tagline: bookingSpec?.tagline ?? bp?.tagline ?? free?.lead ?? null, accentColor: pickAccentHex(prompt) };
  const collectionData = (spec: ReturnType<typeof buildChameleonSpec>) => ({
    noun: spec.noun, plural: spec.plural, icon: spec.icon, color: spec.color, categories: spec.categories,
    fields: spec.fields.map(field => ({
      key: field.key, label: field.label,
      type: field.type === "number" && /R\$/i.test(field.label) ? "money" as const : field.type,
      ...(field.options?.length ? { options: field.options } : {}),
    })),
    tabs: spec.tabs, samples: spec.samples,
    tools: (spec.tools ?? []).map(tool => ({
      id: tool.id, label: tool.label,
      ...(tool.min !== undefined ? { min: tool.min } : {}), ...(tool.inputs ? { inputs: tool.inputs } : {}),
      ...(tool.op ? { op: tool.op } : {}), ...(tool.unit ? { unit: tool.unit } : {}),
    })),
  });
  let application: ApplicationContract | undefined;
  switch (intent.lane) {
    case "delivery": {
      const normalized = normalizeBlueprint(null, prompt);
      const spec = { ...normalized, items: fallbackBlueprint(prompt, 200).items };
      application = { ...appBase, lane: "delivery", delivery: {
        items: spec.items.map(item => ({
          name: item.name, priceBrl: item.price, priceCents: toApplicationCents(item.price),
          description: item.description, category: item.category ?? null, image: item.image ?? null,
        })),
        addons: spec.addons.map(addon => ({ name: addon.name, priceCents: toApplicationCents(addon.price)! })),
        deliveryFeeCents: toApplicationCents(spec.deliveryFee), freeDeliveryOverCents: toApplicationCents(spec.freeDeliveryOver),
        payments: spec.payments, trackingSteps: spec.trackingSteps, hasAdmin: spec.hasAdmin,
        courierMarker: courierMarker(prompt), pixKey: spec.ops?.pixKey || null,
      }};
      break;
    }
    case "booking": {
      const spec = normalizeBookingSpec(null, prompt);
      application = { ...appBase, tagline: spec.tagline, lane: "booking", booking: {
        services: spec.services.map(service => ({
          name: service.name, priceCents: toApplicationCents(service.price), priceBrl: brl(service.price),
          minutes: service.minutes, category: service.category,
        })),
        staff: spec.staff, hours: { open: spec.open, close: spec.close }, closedDays: spec.closed,
        whatsapp: spec.wa || null,
      }};
      break;
    }
    case "modular": {
      const spec = buildModularSpec(prompt, brand, free?.lead ?? "");
      const flow = spec.flow;
      application = { ...appBase, tagline: spec.lead || null, lane: "modular", routine: {
        timerSeconds: spec.timer,
        features: spec.features.map(feature => ({ name: feature.name, detail: feature.detail, widgetKind: feature.k ?? widgetKind(feature.name) })),
        onboarding: flow ? {
          askGoal: flow.steps.some(step => step.id === "goal" || /objetivo/i.test(step.q)),
          askLevel: flow.steps.some(step => step.id === "level" || /nível|experiência/i.test(step.q)),
          askTime: flow.steps.some(step => /^(time|hours?)$/i.test(step.id) || /tempo|horas por dia/i.test(step.q)),
          flow,
        } : null,
      }};
      break;
    }
    case "chameleon": {
      if (chamSpec) application = { ...appBase, lane: "chameleon", collection: collectionData(chamSpec) };
      break;
    }
    case "chameleon-tabs": {
      if (chamSpec) {
        const spec = withDeclaredTabs(chamSpec, tabs);
        application = { ...appBase, lane: "chameleon-tabs",
          declaredTabs: tabs.map((tab, index) => ({ title: tab.title, lines: tab.lines, icon: navIcon(tab.title, index) })),
          collection: collectionData(spec),
        };
      }
      break;
    }
    case "tabs": {
      application = { ...appBase, lane: "tabs", tabs: {
        declaredTabs: tabs.map((tab, index) => ({ title: tab.title, lines: tab.lines, icon: navIcon(tab.title, index) })),
        pixKey: pixKeyFromPrompt(prompt) || null, whatsapp: WA(prompt) || null,
      }};
      break;
    }
    case "media": {
      application = { ...appBase, lane: "media", media: {
        tracks: mediaItems.map(item => ({
          name: item.name, by: item.by, genre: item.genre, src: item.src, type: item.type,
          image: item.image, description: item.description, duration: item.duration,
        })),
        isVideo: isVideoApp(prompt),
      }};
      break;
    }
    case "screens": {
      const declared = extractDeclaredTabs(prompt);
      const lines = prompt.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
      application = { ...appBase, lane: "screens", screens: declared.length
        ? declared.map(tab => ({ title: tab.title, lines: tab.lines }))
        : [{ title: brand, lines }],
      };
      break;
    }
    default: break;
  }

  // Identidade visual determinística (herda imagem de referência quando fornecida)
  const design = siteDesign(brand, prompt, input.reference ?? null);
  const promptPalette = pickPromptPalette(prompt);
  const refAccent = input.reference?.palette.accent && /^#[0-9a-f]{6}$/i.test(input.reference.palette.accent) ? input.reference.palette.accent : null;
  const dark = Boolean(free?.dark || showcase?.dark || input.reference?.theme === "dark" || /\b(dark\s*mode|tema\s+escuro|fundo\s+escuro|preto\s+aveludado)\b/i.test(prompt)) && !wantsLightTheme(prompt);
  const ir: UniversalIR = {
    version: IR_VERSION,
    meta: { brand, tagline: free?.lead ?? bookingSpec?.tagline ?? null, intentLane: intent.lane, primaryKind: primaryKindOf(intent, capRes.blocks), sourceLength: prompt.length },
    modules,
    entities,
    screens,
    flows,
    permissions,
    capabilities: { requested: capRes.requested, resolved: capRes.resolved, autoAdded: capRes.autoAdded, serverEnforced: capRes.serverEnforced, unmetConditions: cond.unmet },
    visual: { theme: dark ? "dark" : "light", editorial: design.editorial, glass: design.glass, accent: showcase?.accent ?? refAccent ?? promptPalette.accent ?? promptPalette.primary ?? pickAccentHex(prompt), fontFamily: design.family, displayFont: design.display, radius: design.radius, palette: design.palette ? { ...design.palette, bg: input.reference || showcase ? design.palette.bg : promptPalette.bg ?? design.palette.bg } : design.palette, userImageCount: input.userImages?.length ?? 0 },
    ...(commerce ? { commerce } : {}),
    ...(application ? { application } : {}),
    facts: { sectionsCount: free?.sections.length ?? 0, itemsCount, servicesCount, staffCount: bookingSpec?.staff.length ?? 0, featuresCount: routineFeatures.length, mediaCount: mediaItems.length, whatsapp: WA(prompt) || null, address: pickAddress(prompt) || null, pixConfigured: Boolean(ops?.pixKey) },
  };

  const checked = validateIR(ir);
  if (!checked.ok) throw new Error(`UniversalIR inválida: ${checked.issues.join("; ")}`);
  return checked.ir;
}
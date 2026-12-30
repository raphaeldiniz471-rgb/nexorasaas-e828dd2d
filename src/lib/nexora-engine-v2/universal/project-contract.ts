import type { UniversalIR } from "../ir/schema";

export type ProjectArchetype = "website" | "saas" | "store" | "delivery" | "booking" | "app" | "custom";
export type ProjectContract = {
  version: "nexora.contract.v1";
  originalPrompt: string;
  brand: string;
  intent: { archetype: ProjectArchetype; summary: string };
  palette: { mode: "light" | "dark"; bg: string | null; fg: string | null; primary: string | null; accent: string | null; rawHexes: string[] };
  backend: {
    entities: Array<{ slug: string; label: string; fields: Array<{ name: string; type: string; required?: boolean; options?: string[] }> }>;
    routes: string[];
    requiresAuth: boolean;
    requiresPayments: boolean;
    security: { ownerIsolation: true; serverSideValidation: true; noDemoRowsInDatabase: true; rlsRequired: boolean };
  };
  frontend: {
    visualBrief: string[];
    requestedSections: string[];
    deliverables: string[];
    allowFreeLayout: true;
    allowOverlapAndMedia: true;
  };
  media: {
    userImageCount: number;
    neededAssets: Array<{ id: string; role: "hero" | "section" | "product" | "detail"; description: string; targetPath: string }>;
    forbidFakeAvatars: true;
  };
  execution: {
    maxParallelMs: 300_000;
    barrierRequired: true;
    lanes: Array<{ id: "backend" | "frontend" | "media" | "join_audit"; mode: "parallel" | "barrier"; budgetMs: number }>;
    unassignedLines: string[];
  };
};

type BuildProjectContractInput = { prompt: string; brand?: string | null; ir?: UniversalIR | null; userImageCount?: number };
const HEX = /#(?:[0-9a-f]{3}|[0-9a-f]{6})\b/gi;
const slug = (value: string): string => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "entity";
function extractPromptEntities(prompt: string): ProjectContract["backend"]["entities"] {
  const lines = prompt.split(/\r?\n/);
  const result: ProjectContract["backend"]["entities"] = [];
  let current: ProjectContract["backend"]["entities"][number] | null = null;
  const addFields = (raw: string) => {
    if (!current) return;
    for (const part of raw.split(/[,;]+/)) {
      const match = /^\s*([\p{L}_][\p{L}\p{N}_ -]{0,49}?)(?:\s*:\s*([\p{L}_-]+))?(\s*!|\s+obrigat[oó]rio)?\s*$/iu.exec(part);
      if (!match) continue;
      const name = match[1].trim();
      if (!name || current.fields.some(field => field.name === name)) continue;
      current.fields.push({ name, type: match[2]?.trim().toLowerCase() || "text", ...(match[3] ? { required: true } : {}) });
    }
  };
  for (const line of lines) {
    const sameLine = /(?:^|[.\n;])\s*(?:entidade|entity)\s*:\s*([^|;]+?)(?:\s*[|;]\s*campos?\s*:\s*(.+))?\s*$/iu.exec(line);
    const plural = /^\s*(?:entidades|entities)\s*:\s*(.+)\s*$/iu.exec(line);
    if (sameLine || plural) {
      const names = plural ? plural[1]!.split(/[,;]+/) : [sameLine![1]!];
      for (const rawName of names) {
        const label = rawName.trim();
        if (!label) continue;
        const key = slug(label);
        if (result.some(entity => entity.slug === key)) continue;
        current = { slug: key, label, fields: [] };
        result.push(current);
      }
      if (sameLine?.[2]) addFields(sameLine[2]);
      continue;
    }
    const fields = /^\s*(?:campos|fields)\s*:\s*(.+)\s*$/iu.exec(line);
    if (fields) addFields(fields[1]!);
  }
  return result;
}

const clean = (value: unknown): string => typeof value === "string" ? value.trim() : "";
const detectArchetype = (prompt: string, ir?: UniversalIR | null): ProjectArchetype => {
  if (ir) {
    const lane = ir.meta.intentLane;
    if (lane === "delivery") return "delivery";
    if (lane === "booking") return "booking";
    if (lane === "store" || lane === "marketplace" || ir.meta.primaryKind === "commerce") return "store";
    if (lane === "saas" || ir.meta.primaryKind === "saas") return "saas";
    if (ir.meta.primaryKind === "website" || lane === "site") return "website";
    if (ir.meta.primaryKind === "application" || lane === "modular" || lane === "tabs" || lane === "screens") return "app";
    return "custom";
  }
  if (/\b(delivery|entrega\s+de\s+pedidos|motoboy|card[aá]pio)\b/i.test(prompt)) return "delivery";
  if (/\b(agendamento|reservas?|booking|marcar\s+hor[aá]rio)\b/i.test(prompt)) return "booking";
  if (/\b(saas|software\s+como\s+servi[cç]o|assinaturas?|multiusu[aá]rio)\b/i.test(prompt)) return "saas";
  if (/\b(e-?commerce|loja\s+(?:virtual|online)|cat[aá]logo\s+de\s+produtos)\b/i.test(prompt)) return "store";
  if (/\b(aplicativo|app\s+(?:web|mobile)|aplica[cç][aã]o)\b/i.test(prompt)) return "app";
  if (/\b(site|website|p[aá]gina\s+institucional|landing\s+page)\b/i.test(prompt)) return "website";
  return "custom";
};
const labelledHex = (prompt: string, labels: string[]): string | null => {
  const label = labels.join("|");
  const match = new RegExp("(?:^|[\\n;,.])\\s*(?:" + label + ")\\s*(?:da\\s+paleta\\s*)?[:=\\-]\\s*(#(?:[0-9a-f]{3}|[0-9a-f]{6}))\\b", "i").exec(prompt);
  if (!match) return null;
  const hex = match[1]!.toUpperCase();
  return hex.length === 4 ? "#" + [...hex.slice(1)].map(c => c + c).join("") : hex;
};
export function buildProjectContract(input: BuildProjectContractInput): ProjectContract {
  const prompt = String(input.prompt ?? "");
  const ir = input.ir ?? null;
  const archetype = detectArchetype(prompt, ir);
  const rawHexes = [...new Set(prompt.match(HEX)?.map(hex => hex.toUpperCase()) ?? [])];
  const declaredBrand = prompt.match(/(?:chamad[oa]|nome(?:\s+do\s+projeto)?)\s+["“]?([A-ZÀ-Ú][A-Za-zÀ-ú0-9&.-]*(?:\s+[A-Za-zÀ-ú0-9&.-]+){0,4})["”]?/i)?.[1]?.trim().replace(/[.,;:]+$/, "");
  const brand = clean(input.brand) || clean(ir?.meta.brand) || declaredBrand || "Projeto Nexora";
  const mode = ir?.visual.theme ?? (/\b(dark|modo\s+escuro|tema\s+escuro|fundo\s+escuro)\b/i.test(prompt) ? "dark" : "light");
  const entities = ir ? ir.entities.map(entity => ({
    slug: entity.slug, label: entity.label,
    fields: entity.fields.map(field => ({ name: field.name, type: field.type, required: field.required, ...(field.options ? { options: [...field.options] } : {}) })),
  })) : extractPromptEntities(prompt);
  const routes = ir ? ir.screens.map(screen => screen.path) : [...new Set([...prompt.matchAll(/(?:rota|route|p[aá]gina)\s*[:=]?\s*(\/[a-z0-9_/-]+)/gi)].map(m => m[1]!))];
  const requestedSections = ir ? ir.screens.map(screen => screen.label) :
    prompt.split(/\r?\n/).map(line => line.trim()).filter(line => /\b(se[cç][aã]o|tela|p[aá]gina|dashboard|painel|cat[aá]logo|checkout|login)\b/i.test(line)).map(line => line.replace(/^[-*\d.\s]+/, ""));
  const visualBrief = [
    ...prompt.split(/\r?\n/).map(line => line.trim()).filter(line => /\b(layout|visual|estilo|design|tipografia|fonte|paleta|fundo|destaque|minimalista|editorial|responsivo|mobile|dark|claro|escuro)\b/i.test(line)),
    ...(ir ? [ir.visual.editorial ? "Direção editorial." : "", ir.visual.glass ? "Superfícies com glass." : ""].filter(Boolean) : []),
  ];
  const requiresAuth = ir ? ir.permissions.serverAuthRequired || ir.permissions.mode !== "public" :
    archetype === "saas" || /\b(login|autentica[cç][aã]o|criar\s+conta|usu[aá]rios?|painel\s+(?:admin|do\s+dono)|[áa]rea\s+restrita)\b/i.test(prompt);
  const requiresPayments = ir ? ir.capabilities.resolved.includes("commerce.payment") || Boolean(ir.commerce?.capabilities.payment) :
    /\b(pagamento|checkout|pix|cart[aã]o|gateway|cobran[cç]a)\b/i.test(prompt);
  const structuredOnly = (line: string) => /^(?:\s*(?:fundo|texto|cor\s+principal|destaque|background|foreground|primary|accent)\s*[:=].*|\s*(?:contato|whatsapp|telefone|e-?mail)\s*[:=].*|\s*(?:entidade|entity)\s*[:=].*)$/i.test(line);
  const unassignedLines = prompt.split(/\r?\n/).filter(line => line.trim() && !structuredOnly(line));
  const imageCount = Number.isFinite(input.userImageCount) ? Math.max(0, Math.floor(input.userImageCount!)) : ir?.visual.userImageCount ?? 0;
  const assetDescription = visualBrief[0] || "Imagem original coerente com a identidade visual e a paleta descritas no prompt.";
  return {
    version: "nexora.contract.v1",
    originalPrompt: prompt,
    brand,
    intent: { archetype, summary: prompt.trim().slice(0, 320) || "Projeto definido pelo usuário." },
    palette: {
      mode,
      bg: ir?.visual.palette?.bg ?? labelledHex(prompt, ["fundo", "background", "bg"]),
      fg: ir?.visual.palette?.fg ?? labelledHex(prompt, ["texto", "text", "foreground", "fg"]),
      primary: ir?.visual.accent ?? labelledHex(prompt, ["cor\\s+principal", "primary", "prim[aá]ria"]),
      accent: ir?.visual.accent ?? labelledHex(prompt, ["destaque", "accent", "cor\\s+de\\s+destaque"]),
      rawHexes,
    },
    backend: {
      entities,
      routes: routes.length ? routes : ["/"],
      requiresAuth,
      requiresPayments,
      security: { ownerIsolation: true, serverSideValidation: true, noDemoRowsInDatabase: true, rlsRequired: Boolean(ir?.permissions.tenantIsolation) || requiresAuth || entities.length > 0 },
    },
    frontend: { visualBrief, requestedSections, deliverables: ["styles/tokens.css", "pages/Home.tsx", ...(archetype === "saas" ? ["pages/Dashboard.tsx"] : []), "data/client.ts"], allowFreeLayout: true, allowOverlapAndMedia: true },
    media: { userImageCount: imageCount, neededAssets: [{ id: "hero-primary", role: "hero", description: assetDescription, targetPath: "public/media/hero.webp" }], forbidFakeAvatars: true },
    execution: {
      maxParallelMs: 300_000, barrierRequired: true,
      lanes: [
        { id: "backend", mode: "parallel", budgetMs: 300_000 },
        { id: "frontend", mode: "parallel", budgetMs: 300_000 },
        { id: "media", mode: "parallel", budgetMs: 300_000 },
        { id: "join_audit", mode: "barrier", budgetMs: 300_000 },
      ],
      unassignedLines,
    },
  };
}

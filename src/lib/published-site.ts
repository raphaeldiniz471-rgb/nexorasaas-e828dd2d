import { sanitizeSiteHtmlImages } from "./site-image-utils";

const leadScript = (slug: string) =>
  `<script>(function(){var siteSlug=${JSON.stringify(slug)};document.addEventListener('submit',async function(e){var f=e.target;if(!(f instanceof HTMLFormElement))return;e.preventDefault();var b=new FormData(f),v=function(){for(var i=0;i<arguments.length;i++){var x=b.get(arguments[i]);if(typeof x==='string'&&x.trim())return x.trim()}return''};var button=f.querySelector('[type="submit"]'),old=button&&button.textContent,status=f.querySelector('[data-nexora-status]');if(!status){status=document.createElement('p');status.setAttribute('data-nexora-status','');status.setAttribute('role','status');status.style.cssText='margin-top:12px;font:500 14px/1.4 system-ui';f.appendChild(status)}try{if(button){button.disabled=true;button.textContent='Enviando...'}status.textContent='';var r=await fetch('https://mynexora.org/api/public/site-leads',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({slug:siteSlug,name:v('name','nome','full_name'),email:v('email'),phone:v('phone','telefone','whatsapp'),message:v('message','mensagem','assunto'),website:v('website'),pageUrl:location.href})});if(!r.ok)throw new Error();f.reset();status.textContent='Mensagem enviada com sucesso!';status.style.color='#16a34a'}catch(_){status.textContent='Não foi possível enviar agora. Tente novamente.';status.style.color='#dc2626'}finally{if(button){button.disabled=false;button.textContent=old}}})})();</script>`;

export function preparePublishedHtml(html: string, slug: string) {
  const clean = sanitizeSiteHtmlImages(html)
    .replace(/<base\b[^>]*>/gi, "")
    .replace(/<meta[^>]+http-equiv=["'](?:content-security-policy|refresh)["'][^>]*>/gi, "");
  const seo = `<link rel="canonical" href="https://mynexora.org/s/${slug}"><meta property="og:url" content="https://mynexora.org/s/${slug}"><meta name="robots" content="index,follow">`;
  const withSeo = /<\/head>/i.test(clean)
    ? clean.replace(/<\/head>/i, `${seo}</head>`)
    : `${seo}${clean}`;
  const captureScript = leadScript(slug);
  const withLeadCapture = withSeo
    .replace(/<form\b/gi, '<form data-nexora-lead="true"')
    .replace(/<\/body>/i, `${captureScript}</body>`);
  return withLeadCapture.includes("</body>")
    ? withLeadCapture
    : `${withLeadCapture}${captureScript}`;
}

export function htmlMeta(html: string) {
  const get = (pattern: RegExp) =>
    html
      .match(pattern)?.[1]
      ?.replace(/<[^>]+>/g, "")
      .trim() ?? "";
  return {
    title: get(/<title[^>]*>([\s\S]*?)<\/title>/i).slice(0, 60) || "Site criado com Nexora",
    description: get(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)/i).slice(0, 160),
  };
}

const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char,
  );

type SystemSnapshot = {
  kind?: string;
  version?: number;
  system_type?: string;
  intention?: Record<string, unknown>;
  entities?: EntitySnapshot[];
  states?: StateSnapshot[];
  flows?: FlowSnapshot[];
  records?: Array<{ entity_name?: string; data?: Record<string, unknown>; state?: string | null }>;
  manifest?: Record<string, unknown>;
};

type FieldSnapshot = { name?: string; type?: string; label?: string; ref?: string };
type EntitySnapshot = {
  name?: string;
  label?: string | null;
  schema?: { fields?: FieldSnapshot[] };
  fields?: FieldSnapshot[];
};
type StateSnapshot = {
  entity_name?: string;
  entity?: string;
  name?: string;
  label?: string;
  is_initial?: boolean;
  is_terminal?: boolean;
  initial?: boolean;
  terminal?: boolean;
  machine?: Array<{ name?: string; label?: string; initial?: boolean; terminal?: boolean }>;
};
type FlowSnapshot = {
  entity_name?: string;
  entity?: string;
  from_state?: string;
  from?: string;
  to_state?: string;
  to?: string;
  trigger?: string;
};

const SYSTEM_BRANDS: Record<string, string> = {
  saas: "ClientFlow",
  ecommerce: "Cartiva",
  dashboard: "DataPulse",
  marketplace: "MarketHub",
  crm: "NexoOps",
  internal: "NexoOps",
};

const SYSTEM_COPY: Record<string, { title: string; lead: string; primary: string; secondary: string; accent: string }> = {
  saas: {
    title: "Gestão de clientes, planos e assinaturas em um painel único.",
    lead: "Controle usuários, sessões, billing e ciclo de vida da assinatura com dados estruturados desde o primeiro acesso.",
    primary: "Abrir painel",
    secondary: "Ver planos",
    accent: "#38bdf8",
  },
  ecommerce: {
    title: "Loja completa com catálogo, carrinho e pedidos prontos para operar.",
    lead: "Produtos, estoque, checkout e acompanhamento de pedidos organizados em uma experiência de compra objetiva.",
    primary: "Ver produtos",
    secondary: "Abrir carrinho",
    accent: "#22c55e",
  },
  dashboard: {
    title: "Métricas confiáveis para decisões rápidas.",
    lead: "Bases de dados, indicadores e estados de processamento apresentados em painéis claros para acompanhamento diário.",
    primary: "Ver métricas",
    secondary: "Importar dados",
    accent: "#f59e0b",
  },
  marketplace: {
    title: "Operação multi-vendedor com anúncios, compradores e transações.",
    lead: "Conecte oferta e demanda com controle de sellers, listings, pagamentos, repasses e histórico transacional.",
    primary: "Explorar ofertas",
    secondary: "Área do vendedor",
    accent: "#a855f7",
  },
  crm: {
    title: "Pipeline comercial com contatos, negócios e atividades no lugar certo.",
    lead: "Acompanhe oportunidades do primeiro contato à proposta, com histórico e próximos passos sempre visíveis.",
    primary: "Abrir pipeline",
    secondary: "Novo contato",
    accent: "#14b8a6",
  },
  internal: {
    title: "Gestão interna estruturada para equipes que precisam de execução.",
    lead: "Entidades, fluxos e registros operacionais prontos para organizar rotinas, aprovações e acompanhamento.",
    primary: "Abrir sistema",
    secondary: "Ver fluxos",
    accent: "#14b8a6",
  },
};

function normalizeSystemType(snapshot: SystemSnapshot) {
  const raw = String(snapshot.system_type || snapshot.manifest?.systemType || snapshot.manifest?.system_type || inferTypeFromEntities(snapshot) || "saas").toLowerCase();
  return raw === "internal" ? "crm" : raw;
}

function inferTypeFromEntities(snapshot: SystemSnapshot) {
  const manifestEntities = Array.isArray(snapshot.manifest?.entities)
    ? (snapshot.manifest?.entities as EntitySnapshot[])
    : [];
  const entities = (snapshot.entities?.length ? snapshot.entities : manifestEntities)
    .map((entity) => String(entity.name ?? "").toLowerCase());
  const has = (...keys: string[]) => entities.some((name) => keys.some((key) => name.includes(key)));
  if (has("product", "order", "cart")) return "ecommerce";
  if (has("seller", "buyer", "listing", "transaction")) return "marketplace";
  if (has("dataset", "metric", "indicator")) return "dashboard";
  if (has("subscription", "plan", "session")) return "saas";
  if (has("contact", "deal", "activity")) return "crm";
  return null;
}

function safeSystemBrand(snapshot: SystemSnapshot, type: string) {
  const fallback = SYSTEM_BRANDS[type] || "Nexora System";
  const raw = String(snapshot.intention?.business || "").replace(/\s+/g, " ").trim();
  if (!raw) return fallback;
  const looksLikePrompt =
    raw.length > 32 ||
    raw.split(/\s+/).length > 4 ||
    /\b(criar|crie|quero|preciso|faça|fazer|monte|gerar|desenvolva|construa)\b/i.test(raw) ||
    /\b(saas|e-?commerce|aplicativo|app\b|login|usu[áa]rios?|clientes?|planos?|dashboard|marketplace|sistema|loja)\b/i.test(raw);
  return looksLikePrompt ? fallback : raw.slice(0, 36);
}

function manifestArray<T>(snapshot: SystemSnapshot, key: string): T[] {
  const value = snapshot.manifest?.[key];
  return Array.isArray(value) ? (value as T[]) : [];
}

function normalizeEntities(snapshot: SystemSnapshot): EntitySnapshot[] {
  const raw = snapshot.entities?.length ? snapshot.entities : manifestArray<EntitySnapshot>(snapshot, "entities");
  return raw
    .filter((entity) => entity?.name)
    .map((entity) => ({
      name: entity.name,
      label: entity.label ?? entity.name,
      schema: { fields: entity.schema?.fields ?? entity.fields ?? [] },
    }));
}

function normalizeRecords(snapshot: SystemSnapshot) {
  const direct = Array.isArray(snapshot.records) ? snapshot.records : [];
  if (direct.length > 0) {
    return direct.map((record) => ({
      entity_name: record.entity_name,
      data: record.data ?? {},
      state: record.state ?? null,
    }));
  }
  // Backfill visual para projetos antigos: antes da persistência de seed, o manifesto
  // já trazia dados iniciais, mas system_records ficava vazio. A prévia pública passa
  // a hidratar esses dados para nunca renderizar uma tela técnica/sem conteúdo.
  const seed = manifestArray<{ entity?: string; records?: Array<Record<string, unknown>> }>(snapshot, "seed");
  return seed.flatMap((group) =>
    (group.records ?? []).map((row) => {
      const { __state, ...data } = row;
      return {
        entity_name: group.entity,
        data,
        state: typeof __state === "string" ? __state : null,
      };
    }),
  );
}

function normalizeFlows(snapshot: SystemSnapshot) {
  const raw = snapshot.flows?.length ? snapshot.flows : manifestArray<FlowSnapshot>(snapshot, "flows");
  return raw
    .filter((flow) => flow?.trigger)
    .map((flow) => ({
      entity_name: flow.entity_name ?? flow.entity,
      from_state: flow.from_state ?? flow.from,
      to_state: flow.to_state ?? flow.to,
      trigger: flow.trigger,
    }));
}

function normalizeStates(snapshot: SystemSnapshot) {
  const raw = snapshot.states?.length ? snapshot.states : manifestArray<StateSnapshot>(snapshot, "states");
  return raw.flatMap((state) => {
    if (Array.isArray(state.machine)) {
      return state.machine.map((machineState) => ({
        entity_name: state.entity_name ?? state.entity,
        name: machineState.name,
        is_initial: !!machineState.initial,
        is_terminal: !!machineState.terminal,
      }));
    }
    return [{
      entity_name: state.entity_name ?? state.entity,
      name: state.name,
      is_initial: !!(state.is_initial ?? state.initial),
      is_terminal: !!(state.is_terminal ?? state.terminal),
    }];
  }).filter((state) => state.name);
}

function preferredEntity(type: string, entities: EntitySnapshot[], records: ReturnType<typeof normalizeRecords>) {
  const prefs: Record<string, string[]> = {
    saas: ["pets", "tutors", "consultations", "appointments", "users", "sessions"],
    ecommerce: ["products", "orders", "cart_items"],
    dashboard: ["metrics", "datasets", "users"],
    marketplace: ["listings", "transactions", "sellers", "buyers"],
    crm: ["deals", "contacts", "activities"],
    internal: ["deals", "contacts", "activities"],
  };
  const withRecords = (name?: string) => !!name && records.some((record) => record.entity_name === name);
  const preferredWithRecords = (prefs[type] ?? []).find(withRecords);
  if (preferredWithRecords) return entities.find((entity) => entity.name === preferredWithRecords);
  return entities.find((entity) => withRecords(entity.name)) ?? entities.find((entity) => (prefs[type] ?? []).includes(String(entity.name))) ?? entities[0];
}

function recordTitle(data: Record<string, unknown>, fallback?: string) {
  for (const key of ["name", "title", "email", "key", "customer_email", "source"]) {
    const value = data[key];
    if (value != null && value !== "") return displayValue(value);
  }
  const first = Object.values(data)[0];
  return first != null ? displayValue(first) : fallback ?? "Registro";
}

function displayValue(value: unknown) {
  if (value == null || value === "") return "—";
  if (typeof value === "number") return Number.isFinite(value) ? value.toLocaleString("pt-BR") : "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function prettyLabel(name?: string | null) {
  if (!name) return "";
  return String(name).replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function renderSystemSite(snapshotInput: SystemSnapshot | Record<string, unknown>, slug: string) {
  const snapshot = snapshotInput as SystemSnapshot;
  const type = normalizeSystemType(snapshot);
  const fallbackAccent = (SYSTEM_COPY[type] ?? SYSTEM_COPY.saas).accent;
  const brand = escapeHtml(safeSystemBrand(snapshot, type));
  const entities = normalizeEntities(snapshot);
  const records = normalizeRecords(snapshot);
  const manifest = (snapshot.manifest ?? {}) as Record<string, unknown>;
  const bp = (manifest.blueprint ?? {}) as { design?: Record<string, string> };
  const d = bp.design ?? {};
  const isHex = (v: unknown) => typeof v === "string" && /^#[\da-f]{3,8}$/i.test(v);
  const accent = isHex(d.primary) ? d.primary! : fallbackAccent;
  const bg = isHex(d.surface) ? d.surface! : "#0a0d14";
  const surface2 = isHex(d.surfaceMuted) ? d.surfaceMuted! : "#111827";
  const textColor = isHex(d.text) ? d.text! : "#e6edf7";
  const textMutedColor = isHex(d.textMuted) ? d.textMuted! : "#7d8aa1";
  const fontFamily = d.font === "serif"
    ? 'ui-serif,Georgia,"Times New Roman",serif'
    : d.font === "display"
      ? '"Space Grotesk","Inter",ui-sans-serif,system-ui'
      : d.font === "mono"
        ? 'ui-monospace,SFMono-Regular,Menlo,monospace'
        : 'ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif';
  const modulesRaw = Array.isArray(manifest.modules) ? (manifest.modules as Array<Record<string, unknown>>) : [];
  const navRaw = Array.isArray(manifest.navigation) ? (manifest.navigation as Array<Record<string, unknown>>) : [];
  const navItems = (navRaw.length
    ? navRaw.map((n) => ({ label: String(n.label ?? ""), route: String(n.route ?? "#") }))
    : [{ label: "Dashboard", route: "#dashboard" }, ...entities.map((e) => ({ label: prettyLabel(e.label || e.name), route: `#${e.name}` }))]
  ).filter((n) => n.label);

  const kpis = entities.slice(0, 4).map((entity) => {
    const count = records.filter((r) => r.entity_name === entity.name).length;
    return `<div class="kpi"><span>${escapeHtml(prettyLabel(entity.label || entity.name))}</span><strong>${count}</strong></div>`;
  }).join("");

  const sections = entities.map((entity) => {
    const fields = (entity.schema?.fields ?? []).slice(0, 5);
    const rows = records.filter((r) => r.entity_name === entity.name).slice(0, 8);
    const head = fields.length
      ? `<tr>${fields.map((f) => `<th>${escapeHtml(prettyLabel(f.label || f.name))}</th>`).join("")}<th>Status</th></tr>`
      : `<tr><th>Registro</th><th>Status</th></tr>`;
    const body = rows.length
      ? rows.map((r) => {
          const data = r.data ?? {};
          if (!fields.length) {
            return `<tr><td><strong>${escapeHtml(recordTitle(data, entity.name))}</strong></td><td>${r.state ? escapeHtml(r.state) : "—"}</td></tr>`;
          }
          return `<tr>${fields.map((f) => `<td>${escapeHtml(displayValue(data[f.name ?? ""]))}</td>`).join("")}<td>${r.state ? escapeHtml(r.state) : "—"}</td></tr>`;
        }).join("")
      : `<tr><td colspan="${Math.max(2, fields.length + 1)}" class="empty">Nenhum registro ainda. Adicione o primeiro pelo painel.</td></tr>`;
    return `<section class="card" id="${escapeHtml(entity.name)}"><header><h2>${escapeHtml(prettyLabel(entity.label || entity.name))}</h2><button class="btn-sm" type="button">+ Novo</button></header><table>${head}${body}</table></section>`;
  }).join("");

  const moduleChips = modulesRaw.slice(0, 6).map((m) => `<span class="chip">${escapeHtml(prettyLabel(String(m.label ?? m.name ?? "")))}</span>`).join("");

  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${brand}</title><meta name="description" content="${brand} — painel de gestão"><style>
*{box-sizing:border-box}body,html{margin:0;background:${bg};color:${textColor};font:14px/1.5 ${fontFamily}}a{color:inherit;text-decoration:none}
.app{display:grid;grid-template-columns:248px 1fr;min-height:100vh}
aside{background:${surface2};border-right:1px solid rgba(255,255,255,.06);padding:20px 14px;position:sticky;top:0;height:100vh;overflow:auto}
.brand{display:flex;gap:10px;align-items:center;font-weight:800;font-size:16px;margin-bottom:22px}
.brand i{width:28px;height:28px;border-radius:8px;background:${accent};box-shadow:0 0 24px ${accent}66;display:block}
nav.side a{display:block;padding:9px 12px;border-radius:8px;color:${textMutedColor};font-weight:600;font-size:13px;margin-bottom:2px}
nav.side a:hover{background:rgba(255,255,255,.05);color:${textColor}}
main{padding:28px 32px;overflow:auto}
.topbar{display:flex;align-items:center;justify-content:space-between;margin-bottom:24px;gap:16px;flex-wrap:wrap}
.topbar h1{margin:0;font-size:22px;font-weight:800}
.topbar .sub{color:${textMutedColor};font-size:13px;margin-top:2px}
.chips{display:flex;gap:6px;flex-wrap:wrap}
.chip{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);padding:5px 10px;border-radius:999px;font-size:11px;color:${textMutedColor}}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-bottom:24px}
.kpi{background:${surface2};border:1px solid rgba(255,255,255,.06);border-radius:14px;padding:16px 18px}
.kpi span{color:${textMutedColor};font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.06em}
.kpi strong{display:block;font-size:30px;margin-top:6px;color:${accent}}
.card{background:${surface2};border:1px solid rgba(255,255,255,.06);border-radius:14px;padding:18px;margin-bottom:16px}
.card header{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}
.card h2{margin:0;font-size:15px;font-weight:700}
.btn-sm{background:${accent};color:${bg};border:0;border-radius:8px;padding:7px 12px;font-weight:700;font-size:12px;cursor:pointer}
table{width:100%;border-collapse:collapse;font-size:13px}
th{text-align:left;color:${textMutedColor};font-size:11px;text-transform:uppercase;letter-spacing:.06em;padding:8px 10px;border-bottom:1px solid rgba(255,255,255,.06);font-weight:600}
td{padding:10px;border-bottom:1px solid rgba(255,255,255,.04);color:${textColor}}
td.empty{text-align:center;color:${textMutedColor};padding:24px 10px;font-style:italic}
@media(max-width:760px){.app{grid-template-columns:1fr}aside{position:static;height:auto;display:flex;gap:8px;overflow-x:auto;padding:12px}aside .brand{margin:0 8px 0 0}nav.side{display:flex;gap:4px}nav.side a{white-space:nowrap;padding:6px 10px}main{padding:18px}}
</style></head><body><div class="app"><aside><div class="brand"><i></i>${brand}</div><nav class="side">${navItems.map((n) => `<a href="${escapeHtml(n.route)}">${escapeHtml(n.label)}</a>`).join("")}</nav></aside><main><div class="topbar"><div><h1 id="dashboard">${brand}</h1><div class="sub">Painel de gestão</div></div><div class="chips">${moduleChips}</div></div><div class="kpis">${kpis}</div>${sections}</main></div></body></html>`;
  return preparePublishedHtml(html, slug);
}

export function renderLegacySite(spec: Record<string, unknown>, slug: string) {
  const hero = (spec.hero ?? {}) as Record<string, unknown>;
  const palette = (spec.palette ?? {}) as Record<string, unknown>;
  const features = Array.isArray(spec.features)
    ? (spec.features as Array<Record<string, unknown>>)
    : [];
  const testimonials = Array.isArray(spec.testimonials)
    ? (spec.testimonials as Array<Record<string, unknown>>)
    : [];
  const faq = Array.isArray(spec.faq) ? (spec.faq as Array<Record<string, unknown>>) : [];
  const cta = (spec.cta ?? {}) as Record<string, unknown>;
  const images = (spec.images ?? {}) as Record<string, unknown>;
  const brand = escapeHtml(spec.brand || "Site");
  const tagline = escapeHtml(spec.tagline || hero.sub || "");
  const bg = /^#[\da-f]{3,6}$/i.test(String(palette.bg)) ? String(palette.bg) : "#0b1020";
  const text = /^#[\da-f]{3,6}$/i.test(String(palette.text)) ? String(palette.text) : "#f5f7fb";
  const accent = /^#[\da-f]{3,6}$/i.test(String(palette.accent))
    ? String(palette.accent)
    : "#22d3ee";
  const heroImage =
    typeof images.hero === "string"
      ? `<img class="hero-img" src="${escapeHtml(images.hero)}" alt="${brand}" fetchpriority="high">`
      : "";
  const cards = features
    .map(
      (item) =>
        `<article><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.desc)}</p></article>`,
    )
    .join("");
  const quotes = testimonials
    .map(
      (item) =>
        `<blockquote><p>“${escapeHtml(item.quote)}”</p><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.role)}</small></blockquote>`,
    )
    .join("");
  const questions = faq
    .map(
      (item) =>
        `<details><summary>${escapeHtml(item.q)}</summary><p>${escapeHtml(item.a)}</p></details>`,
    )
    .join("");
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${brand}</title><meta name="description" content="${tagline}"><style>*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:${bg};color:${text};font:16px/1.6 system-ui,sans-serif}a{color:inherit}.wrap{width:min(1120px,calc(100% - 40px));margin:auto}nav{position:sticky;top:0;padding:18px 0;background:${bg}e8;backdrop-filter:blur(16px);z-index:2}nav .wrap{display:flex;justify-content:space-between;align-items:center}.btn{display:inline-block;background:${accent};color:${bg};padding:13px 22px;border-radius:999px;text-decoration:none;font-weight:700}header{padding:90px 0 60px;text-align:center}h1{font-size:clamp(42px,8vw,82px);line-height:1.02;margin:18px auto;max-width:900px}header p{max-width:680px;margin:0 auto 30px;opacity:.75}.hero-img{display:block;width:100%;max-height:600px;object-fit:cover;border-radius:28px;margin-top:55px}section{padding:70px 0}h2{font-size:clamp(30px,5vw,50px)}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}article,blockquote,details{margin:0;padding:24px;border:1px solid ${text}22;border-radius:20px;background:${text}08}blockquote small{display:block;opacity:.65}details{margin-bottom:12px}summary{cursor:pointer;font-weight:700}.cta{text-align:center;background:${accent}18;border-radius:30px;padding:55px}footer{padding:35px 0;text-align:center;opacity:.65}@media(max-width:760px){.grid{grid-template-columns:1fr}header{padding-top:60px}}</style></head><body><nav><div class="wrap"><strong>${brand}</strong><a class="btn" href="#contato">Contato</a></div></nav><header><div class="wrap"><small>${escapeHtml(hero.eyebrow)}</small><h1>${escapeHtml(hero.headline || brand)}</h1><p>${escapeHtml(hero.sub || tagline)}</p><a class="btn" href="#contato">${escapeHtml(hero.ctaPrimary || "Começar agora")}</a>${heroImage}</div></header><main><section><div class="wrap"><h2>O que oferecemos</h2><div class="grid">${cards}</div></div></section><section><div class="wrap"><h2>Quem usa, recomenda</h2><div class="grid">${quotes}</div></div></section><section><div class="wrap"><h2>Perguntas frequentes</h2>${questions}</div></section><section id="contato"><div class="wrap cta"><h2>${escapeHtml(cta.headline || "Vamos conversar?")}</h2><p>${escapeHtml(cta.sub)}</p><a class="btn" href="mailto:contato@exemplo.com">${escapeHtml(cta.button || "Entrar em contato")}</a></div></section></main><footer>${escapeHtml(spec.footer || `© ${brand}`)}</footer></body></html>`;
  return preparePublishedHtml(html, slug);
}

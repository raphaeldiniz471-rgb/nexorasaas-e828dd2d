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
  entities?: Array<{ name?: string; label?: string | null; schema?: { fields?: Array<{ name?: string; type?: string; label?: string }> } }>;
  states?: Array<{ entity_name?: string; name?: string; is_initial?: boolean; is_terminal?: boolean }>;
  flows?: Array<{ entity_name?: string; from_state?: string; to_state?: string; trigger?: string }>;
  records?: Array<{ entity_name?: string; data?: Record<string, unknown>; state?: string | null }>;
  manifest?: Record<string, unknown>;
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
  const raw = String(snapshot.system_type || snapshot.manifest?.systemType || "saas").toLowerCase();
  return raw === "internal" ? "crm" : raw;
}

function displayValue(value: unknown) {
  if (value == null || value === "") return "—";
  if (typeof value === "number") return Number.isFinite(value) ? value.toLocaleString("pt-BR") : "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export function renderSystemSite(snapshotInput: SystemSnapshot | Record<string, unknown>, slug: string) {
  const snapshot = snapshotInput as SystemSnapshot;
  const type = normalizeSystemType(snapshot);
  const copy = SYSTEM_COPY[type] ?? SYSTEM_COPY.saas;
  const brand = escapeHtml(
    String(snapshot.intention?.business || SYSTEM_BRANDS[type] || "Nexora System"),
  );
  const entities = Array.isArray(snapshot.entities) ? snapshot.entities : [];
  const records = Array.isArray(snapshot.records) ? snapshot.records : [];
  const flows = Array.isArray(snapshot.flows) ? snapshot.flows : [];
  const states = Array.isArray(snapshot.states) ? snapshot.states : [];
  const mainEntity = entities.find((entity) => records.some((record) => record.entity_name === entity.name)) ?? entities[0];
  const mainRecords = records.filter((record) => record.entity_name === mainEntity?.name).slice(0, 6);
  const totalRecords = records.length;
  const activeFlows = flows.length;
  const terminalStates = states.filter((state) => state.is_terminal).length;
  const entityCards = entities
    .map((entity) => {
      const count = records.filter((record) => record.entity_name === entity.name).length;
      const fields = entity.schema?.fields ?? [];
      return `<article class="entity-card"><div><span>${escapeHtml(entity.label || entity.name)}</span><strong>${count}</strong></div><p>${escapeHtml(fields.slice(0, 4).map((field) => field.label || field.name).filter(Boolean).join(" · ") || "Modelo de dados pronto")}</p></article>`;
    })
    .join("");
  const rows = mainRecords
    .map((record) => {
      const entries = Object.entries(record.data ?? {}).slice(0, 4);
      return `<tr><td><strong>${escapeHtml(entries[0]?.[1] ?? record.entity_name)}</strong>${record.state ? `<small>${escapeHtml(record.state)}</small>` : ""}</td>${entries.slice(1, 4).map(([, value]) => `<td>${escapeHtml(displayValue(value))}</td>`).join("")}</tr>`;
    })
    .join("");
  const flowItems = flows
    .slice(0, 6)
    .map((flow) => `<li><span>${escapeHtml(flow.entity_name)}</span><strong>${escapeHtml(flow.from_state)} → ${escapeHtml(flow.to_state)}</strong><em>${escapeHtml(flow.trigger)}</em></li>`)
    .join("");
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${brand} — ${escapeHtml(type.toUpperCase())}</title><meta name="description" content="${escapeHtml(copy.lead)}"><style>
*{box-sizing:border-box}body{margin:0;background:#070a12;color:#eef4ff;font:15px/1.5 ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}a{color:inherit;text-decoration:none}.wrap{width:min(1180px,calc(100% - 32px));margin:auto}.shell{min-height:100vh;background:linear-gradient(135deg,#070a12 0%,#101827 50%,#071018 100%)}nav{position:sticky;top:0;z-index:5;border-bottom:1px solid rgba(255,255,255,.08);background:rgba(7,10,18,.86);backdrop-filter:blur(18px)}nav .wrap{display:flex;align-items:center;justify-content:space-between;padding:16px 0}.logo{display:flex;gap:10px;align-items:center;font-weight:800}.logo i{width:28px;height:28px;border-radius:8px;background:${copy.accent};box-shadow:0 0 32px ${copy.accent}88}.pill{border:1px solid rgba(255,255,255,.14);border-radius:999px;padding:8px 12px;color:#b9c6d8;font-size:12px}.hero{padding:62px 0 34px}.hero-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(360px,.78fr);gap:34px;align-items:center}.kicker{color:${copy.accent};font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase}.hero h1{font-size:clamp(38px,7vw,76px);line-height:1;margin:14px 0 18px;letter-spacing:0}.hero p{max-width:680px;color:#aebbd0;font-size:18px;margin:0 0 26px}.actions{display:flex;gap:12px;flex-wrap:wrap}.btn{display:inline-flex;align-items:center;justify-content:center;border-radius:10px;padding:13px 18px;font-weight:800;background:${copy.accent};color:#061018}.btn.secondary{background:rgba(255,255,255,.07);color:#f8fbff;border:1px solid rgba(255,255,255,.14)}.panel{border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.055);border-radius:18px;padding:16px;box-shadow:0 24px 80px rgba(0,0,0,.45)}.metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:22px}.metric{border:1px solid rgba(255,255,255,.08);background:rgba(0,0,0,.18);border-radius:14px;padding:14px}.metric strong{display:block;font-size:26px}.metric span{color:#94a3b8;font-size:12px}.table{width:100%;border-collapse:collapse;overflow:hidden}.table th{text-align:left;color:#8090a6;font-size:11px;text-transform:uppercase;padding:10px}.table td{border-top:1px solid rgba(255,255,255,.08);padding:12px 10px;color:#dce7f7}.table small{display:block;color:${copy.accent};font-size:11px;margin-top:2px}.section{padding:34px 0}.section h2{font-size:30px;margin:0 0 16px}.entities{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.entity-card{border:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.045);border-radius:16px;padding:16px}.entity-card div{display:flex;justify-content:space-between;gap:12px}.entity-card span{font-weight:800}.entity-card strong{color:${copy.accent};font-size:24px}.entity-card p{margin:10px 0 0;color:#9aa8bc;font-size:13px}.flows{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;padding:0;list-style:none}.flows li{display:grid;grid-template-columns:1fr 1.5fr auto;gap:10px;align-items:center;border:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.04);border-radius:14px;padding:14px}.flows span,.flows em{color:#94a3b8;font-style:normal;font-size:12px}.cta{margin:34px 0 0;border-radius:22px;padding:28px;background:linear-gradient(135deg,${copy.accent}22,rgba(255,255,255,.06));border:1px solid rgba(255,255,255,.1);display:flex;align-items:center;justify-content:space-between;gap:20px}.cta h2{margin:0 0 6px}.cta p{margin:0;color:#b8c5d8}footer{padding:26px 0;color:#718096;font-size:12px}@media(max-width:860px){.hero-grid{grid-template-columns:1fr}.entities{grid-template-columns:1fr 1fr}.flows{grid-template-columns:1fr}.cta{display:block}.cta .btn{margin-top:18px}.panel{overflow:auto}}@media(max-width:520px){.entities,.metrics{grid-template-columns:1fr}.hero{padding-top:38px}.wrap{width:min(100% - 24px,1180px)}}
</style></head><body><div class="shell"><nav><div class="wrap"><div class="logo"><i></i>${brand}</div><div class="pill">${escapeHtml(type)} · v${escapeHtml(snapshot.version ?? 1)}</div></div></nav><main><section class="hero"><div class="wrap hero-grid"><div><div class="kicker">Sistema operacional data-first</div><h1>${escapeHtml(copy.title)}</h1><p>${escapeHtml(copy.lead)}</p><div class="actions"><a class="btn" href="#dados">${escapeHtml(copy.primary)}</a><a class="btn secondary" href="#fluxos">${escapeHtml(copy.secondary)}</a></div><div class="metrics"><div class="metric"><strong>${entities.length}</strong><span>entidades</span></div><div class="metric"><strong>${totalRecords}</strong><span>registros iniciais</span></div><div class="metric"><strong>${activeFlows}</strong><span>automações</span></div></div></div><div class="panel" id="dados"><table class="table"><thead><tr><th>${escapeHtml(mainEntity?.label || mainEntity?.name || "Dados")}</th><th>Campo</th><th>Valor</th><th>Status</th></tr></thead><tbody>${rows || `<tr><td><strong>Sistema pronto</strong></td><td>${entities.length}</td><td>${activeFlows}</td><td>${terminalStates}</td></tr>`}</tbody></table></div></div></section><section class="section"><div class="wrap"><h2>Modelo de dados</h2><div class="entities">${entityCards}</div></div></section><section class="section" id="fluxos"><div class="wrap"><h2>Fluxos do sistema</h2><ul class="flows">${flowItems}</ul><div class="cta"><div><h2>Pronto para evoluir dentro da Nexora.</h2><p>Este sistema já nasce com entidades, registros, estados e transições para edição no workspace.</p></div><a class="btn" href="#dados">Continuar</a></div></div></section></main><footer><div class="wrap">${brand} · Publicado com Nexora</div></footer></div></body></html>`;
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

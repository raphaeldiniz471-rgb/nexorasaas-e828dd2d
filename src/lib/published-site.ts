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

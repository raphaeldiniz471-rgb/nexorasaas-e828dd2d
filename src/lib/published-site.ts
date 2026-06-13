import { sanitizeSiteHtmlImages } from "./site-image-utils";

const LEAD_SCRIPT = `<script>(function(){document.addEventListener('submit',async function(e){var f=e.target;if(!(f instanceof HTMLFormElement))return;e.preventDefault();var b=new FormData(f),v=function(){for(var i=0;i<arguments.length;i++){var x=b.get(arguments[i]);if(typeof x==='string'&&x.trim())return x.trim()}return''};var button=f.querySelector('[type="submit"]'),old=button&&button.textContent;try{if(button){button.disabled=true;button.textContent='Enviando...'}var r=await fetch('/api/public/site-leads',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({slug:location.pathname.split('/').filter(Boolean).pop(),name:v('name','nome','full_name'),email:v('email'),phone:v('phone','telefone','whatsapp'),message:v('message','mensagem','assunto'),website:v('website'),pageUrl:location.href})});if(!r.ok)throw new Error();f.reset();alert('Mensagem enviada com sucesso!')}catch(_){alert('Não foi possível enviar agora. Tente novamente.')}finally{if(button){button.disabled=false;button.textContent=old}}})})();</script>`;

export function preparePublishedHtml(html: string, slug: string) {
  const clean = sanitizeSiteHtmlImages(html)
    .replace(/<base\b[^>]*>/gi, "")
    .replace(/<meta[^>]+http-equiv=["'](?:content-security-policy|refresh)["'][^>]*>/gi, "");
  const seo = `<link rel="canonical" href="https://mynexora.org/s/${slug}"><meta property="og:url" content="https://mynexora.org/s/${slug}"><meta name="robots" content="index,follow">`;
  const withSeo = clean.replace(/<\/head>/i, `${seo}</head>`);
  const withLeadCapture = withSeo
    .replace(/<form\b/gi, '<form data-nexora-lead="true"')
    .replace(/<\/body>/i, `${LEAD_SCRIPT}</body>`);
  return withLeadCapture.includes("</body>") ? withLeadCapture : `${withLeadCapture}${LEAD_SCRIPT}`;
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

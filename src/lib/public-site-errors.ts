/** Páginas de erro públicas — nunca expõem detalhes técnicos ao visitante. */

type PublicErrorKind = "not-found" | "unpublished" | "invalid-domain" | "temporary";

const COPY: Record<PublicErrorKind, { status: number; title: string; text: string }> = {
  "not-found": { status: 404, title: "Este site não foi encontrado.", text: "O endereço pode estar incorreto ou o site foi removido." },
  unpublished: { status: 404, title: "Este site ainda não foi publicado.", text: "Volte em instantes — o responsável ainda está finalizando." },
  "invalid-domain": { status: 404, title: "Não foi possível encontrar este site.", text: "Verifique o endereço digitado." },
  temporary: { status: 503, title: "Estamos trabalhando para restaurar este site.", text: "Tente novamente em alguns minutos." },
};

export function publicErrorHtml(kind: PublicErrorKind): string {
  const c = COPY[kind];
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${c.title}</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0b0f;color:#f4f4f5;font:400 16px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;padding:24px}main{max-width:34rem;text-align:center}h1{font-size:1.4rem;margin:0 0 .6rem}p{margin:0;color:#a1a1aa}</style></head><body><main><h1>${c.title}</h1><p>${c.text}</p></main></body></html>`;
}

export function publicErrorResponse(kind: PublicErrorKind): Response {
  return new Response(publicErrorHtml(kind), {
    status: COPY[kind].status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

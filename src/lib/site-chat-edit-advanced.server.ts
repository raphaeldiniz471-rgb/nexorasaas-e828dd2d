/**
 * NEXORA — CAMADA AVANÇADA DO EDITOR POR CHAT (100% NATIVA, ZERO IA EXTERNA).
 *
 * Tudo que antes era "não posso fazer" virou operação determinística:
 *  - trocar imagens (banco nativo de mídia ou URL do próprio site),
 *  - adicionar seções novas (depoimentos, FAQ, preços, contato, CTA, galeria…),
 *  - duplicar, mover e reordenar blocos,
 *  - trocar links, telefone/WhatsApp, alt de imagens,
 *  - melhorar textos (copy polish determinístico),
 *  - trocar tipografia.
 */

export type AdvancedOp =
  | { op: "replace_image"; index?: number; url?: string; query?: string; all?: boolean }
  | { op: "add_section"; kind: SectionKind; position?: "end" | "start" | "after_hero" }
  | { op: "duplicate_block"; find: string }
  | { op: "move_block"; find: string; direction: "up" | "down" | "start" | "end" }
  | { op: "set_attr"; find: string; attr: string; value: string }
  | { op: "improve_text"; scope: "titulo" | "subtitulo" | "textos" | "botoes" | "todos" }
  | {
      op: "add_text";
      text: string;
      kind?: "titulo" | "subtitulo" | "paragrafo" | "botao" | "lista";
      position?: "start" | "end" | "after";
      anchor?: string;
      href?: string;
    }
  | { op: "add_image"; url?: string; alt?: string; position?: "start" | "end" | "after"; anchor?: string }
  | { op: "rename_brand"; to: string; from?: string };


export type SectionKind =
  | "depoimentos"
  | "faq"
  | "precos"
  | "contato"
  | "cta"
  | "galeria"
  | "sobre"
  | "equipe"
  | "horarios"
  | "beneficios";

export type AdvancedResult = { ok: boolean; detail: string };

const SAFE_ATTRS = new Set(["href", "alt", "title", "src", "target"]);

/* ---------------------------------- utils --------------------------------- */

function esc(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function deburr(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Extrai todas as tags <img ...> do HTML. */
export function listImages(html: string): Array<{ tag: string; src: string; alt: string; index: number }> {
  const out: Array<{ tag: string; src: string; alt: string; index: number }> = [];
  const re = /<img\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const tag = m[0];
    out.push({
      tag,
      src: /src\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1] ?? "",
      alt: /alt\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1] ?? "",
      index: m.index,
    });
  }
  return out;
}

/** Localiza o bloco (section/article/div…) que contém `find`. */
export function locateBlock(
  html: string,
  find: string,
  tags = ["section", "article", "footer", "header", "aside", "nav", "div"],
): { start: number; end: number; tag: string } | null {
  const idx = html.indexOf(find);
  if (idx === -1) return null;
  for (const tag of tags) {
    const openRe = new RegExp(`<${tag}\\b`, "gi");
    let start = -1;
    let m: RegExpExecArray | null;
    while ((m = openRe.exec(html)) !== null) {
      if (m.index <= idx) start = m.index;
      else break;
    }
    if (start === -1) continue;
    const scan = new RegExp(`<${tag}\\b|<\\/${tag}\\s*>`, "gi");
    scan.lastIndex = start;
    let depth = 0;
    let t: RegExpExecArray | null;
    while ((t = scan.exec(html)) !== null) {
      if (t[0].startsWith("</")) {
        depth -= 1;
        if (depth === 0) {
          const end = t.index + t[0].length;
          if (end > idx) return { start, end, tag };
          break;
        }
      } else depth += 1;
    }
  }
  return null;
}

function sectionRanges(html: string): Array<{ start: number; end: number }> {
  const ranges: Array<{ start: number; end: number }> = [];
  const re = /<section\b/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const block = locateBlock(html.slice(m.index), "<section", ["section"]);
    if (!block) continue;
    ranges.push({ start: m.index, end: m.index + block.end });
    re.lastIndex = m.index + block.end;
  }
  return ranges;
}

/* ------------------------------- seções novas ------------------------------ */

const WRAP = (inner: string, bg: string) =>
  `\n<section data-nx-added="1" style="padding:72px 20px;background:${bg}">` +
  `<div style="max-width:1080px;margin:0 auto">${inner}</div></section>\n`;

const H = (t: string) =>
  `<h2 style="font-size:2rem;line-height:1.2;margin:0 0 28px;text-align:center">${t}</h2>`;

const CARD = (inner: string) =>
  `<div style="background:rgba(255,255,255,.06);border:1px solid rgba(127,127,127,.25);border-radius:16px;padding:22px">${inner}</div>`;

const GRID = (cols: string, cells: string[]) =>
  `<div style="display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(${cols},1fr))">${cells.join("")}</div>`;

export function buildSection(kind: SectionKind, ctx: { name?: string; images?: string[] } = {}): string {
  const brand = ctx.name?.trim() || "nossa equipe";
  const imgs = (ctx.images ?? []).slice(0, 6);

  switch (kind) {
    case "depoimentos":
      return WRAP(
        H("O que dizem nossos clientes") +
          GRID(
            "260px",
            [
              ["Atendimento impecável do início ao fim. Voltarei com certeza.", "Ana Ribeiro", "cliente há 2 anos"],
              ["Qualidade acima do que eu esperava, e no prazo combinado.", "Marcos Lima", "cliente há 1 ano"],
              ["Recomendo de olhos fechados. Cuidado com cada detalhe.", "Juliana Alves", "cliente há 3 anos"],
            ].map(([q, n, r]) => CARD(`<p style="margin:0 0 14px">“${q}”</p><strong>${n}</strong><br><small>${r}</small>`)),
          ),
        "transparent",
      );
    case "faq":
      return WRAP(
        H("Perguntas frequentes") +
          [
            ["Como faço para começar?", "Fale com a gente pelo formulário ou WhatsApp e recebemos seu pedido na hora."],
            ["Qual o prazo de atendimento?", "Respondemos em até 1 dia útil e agendamos conforme sua disponibilidade."],
            ["Quais formas de pagamento?", "Pix, cartão em até 12x e dinheiro."],
          ]
            .map(
              ([q, a]) =>
                `<div style="border-bottom:1px solid rgba(127,127,127,.25);padding:16px 0"><strong>${q}</strong><p style="margin:8px 0 0;opacity:.85">${a}</p></div>`,
            )
            .join(""),
        "transparent",
      );
    case "precos":
      return WRAP(
        H("Planos e preços") +
          GRID(
            "240px",
            [
              ["Essencial", "R$ 99", ["Atendimento padrão", "Suporte por WhatsApp"]],
              ["Completo", "R$ 199", ["Tudo do Essencial", "Prioridade no agendamento", "Acompanhamento mensal"]],
              ["Premium", "R$ 349", ["Tudo do Completo", "Atendimento exclusivo", "Benefícios extras"]],
            ].map(([t, p, items]) =>
              CARD(
                `<h3 style="margin:0 0 6px">${t}</h3><div style="font-size:2rem;font-weight:800;margin-bottom:12px">${p}</div>` +
                  `<ul style="margin:0;padding-left:18px;opacity:.85">${(items as string[]).map((i) => `<li>${i}</li>`).join("")}</ul>`,
              ),
            ),
          ),
        "transparent",
      );
    case "contato":
      return WRAP(
        H("Fale com a gente") +
          `<form style="display:grid;gap:12px;max-width:520px;margin:0 auto">
<input type="text" name="nome" placeholder="Seu nome" style="padding:14px;border-radius:12px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit">
<input type="email" name="email" placeholder="Seu e-mail" style="padding:14px;border-radius:12px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit">
<textarea name="mensagem" rows="4" placeholder="Como podemos ajudar?" style="padding:14px;border-radius:12px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit"></textarea>
<button type="submit" style="padding:14px;border-radius:12px;border:0;font-weight:700;cursor:pointer">Enviar mensagem</button>
</form>`,
        "transparent",
      );
    case "cta":
      return WRAP(
        `<div style="text-align:center"><h2 style="font-size:2rem;margin:0 0 12px">Pronto para começar com ${brand}?</h2>` +
          `<p style="opacity:.85;margin:0 0 22px">Fale com a gente hoje e receba um atendimento sob medida.</p>` +
          `<a href="#contato" style="display:inline-block;padding:16px 28px;border-radius:999px;font-weight:700;text-decoration:none;border:1px solid currentColor">Começar agora</a></div>`,
        "transparent",
      );
    case "galeria":
      return WRAP(
        H("Galeria") +
          GRID(
            "220px",
            (imgs.length ? imgs : ["", "", ""]).map((u) =>
              u
                ? `<img src="${u}" alt="Foto do nosso trabalho" loading="lazy" style="width:100%;height:220px;object-fit:cover;border-radius:16px">`
                : `<div style="height:220px;border-radius:16px;background:rgba(127,127,127,.2)"></div>`,
            ),
          ),
        "transparent",
      );
    case "sobre":
      return WRAP(
        H("Sobre nós") +
          `<p style="max-width:760px;margin:0 auto;text-align:center;opacity:.88;line-height:1.7">Somos ${brand}: um time que trata cada atendimento como único. Investimos em estrutura, treinamento e escuta para entregar um resultado que você sente na primeira visita.</p>`,
        "transparent",
      );
    case "equipe":
      return WRAP(
        H("Nosso time") +
          GRID(
            "220px",
            [
              ["Camila Souza", "Responsável técnica"],
              ["Rafael Duarte", "Atendimento"],
              ["Beatriz Nunes", "Especialista"],
            ].map(([n, r], i) =>
              CARD(
                (imgs[i]
                  ? `<img src="${imgs[i]}" alt="${n}" loading="lazy" style="width:100%;height:180px;object-fit:cover;border-radius:12px;margin-bottom:12px">`
                  : "") + `<strong>${n}</strong><br><small style="opacity:.8">${r}</small>`,
              ),
            ),
          ),
        "transparent",
      );
    case "horarios":
      return WRAP(
        H("Horários de atendimento") +
          `<div style="max-width:480px;margin:0 auto">${[
            ["Segunda a sexta", "09h – 19h"],
            ["Sábado", "09h – 16h"],
            ["Domingo", "Fechado"],
          ]
            .map(
              ([d, h]) =>
                `<div style="display:flex;justify-content:space-between;padding:12px 0;border-bottom:1px solid rgba(127,127,127,.25)"><span>${d}</span><strong>${h}</strong></div>`,
            )
            .join("")}</div>`,
        "transparent",
      );
    case "beneficios":
      return WRAP(
        H("Por que escolher a gente") +
          GRID(
            "240px",
            [
              ["Atendimento humano", "Você fala com pessoas de verdade, sem robô."],
              ["Qualidade comprovada", "Padrão consistente em cada entrega."],
              ["Sem surpresas", "Preço combinado é preço final."],
            ].map(([t, d]) => CARD(`<strong>${t}</strong><p style="margin:8px 0 0;opacity:.85">${d}</p>`)),
          ),
        "transparent",
      );
  }
}

/* --------------------------- melhoria de texto (copy) --------------------------- */

const FILLERS: Array<[RegExp, string]> = [
  [/^\s*(bem[- ]vindos?\s+(ao|à|a)\s+)/i, ""],
  [/\b(muito\s+)?melhor\s+do\s+mercado\b/gi, "referência na região"],
  [/\bo\s+melhor\b/gi, "referência"],
  [/\bnós\s+somos\s+/gi, "Somos "],
  [/\bconfira\b/gi, "Conheça"],
  [/\bclique\s+aqui\b/gi, "Quero saber mais"],
  [/\bsaiba\s+mais\b/gi, "Quero saber mais"],
  [/\benviar\b/gi, "Quero falar agora"],
  [/\bmais\s+informações\b/gi, "Falar com a equipe"],
  [/\s{2,}/g, " "],
];

/** Polimento determinístico de copy: remove clichê, ativa verbo, arruma pontuação. */
export function polishCopy(text: string, kind: "heading" | "paragraph" | "button"): string {
  let out = text.trim();
  for (const [re, to] of FILLERS) out = out.replace(re, to);
  out = out.replace(/\s+([,.;:!?])/g, "$1");
  if (!out) return text.trim();
  out = out.charAt(0).toUpperCase() + out.slice(1);
  if (kind === "paragraph" && !/[.!?]$/.test(out)) out += ".";
  if (kind === "heading") out = out.replace(/[.]$/, "");
  if (kind === "button") out = out.replace(/[.]$/, "").slice(0, 32);
  return out;
}

const SCOPE_TAGS: Record<string, Array<{ tag: string; kind: "heading" | "paragraph" | "button" }>> = {
  titulo: [{ tag: "h1", kind: "heading" }],
  subtitulo: [
    { tag: "h2", kind: "heading" },
    { tag: "h3", kind: "heading" },
  ],
  textos: [{ tag: "p", kind: "paragraph" }],
  botoes: [
    { tag: "button", kind: "button" },
    { tag: "a", kind: "button" },
  ],
  todos: [
    { tag: "h1", kind: "heading" },
    { tag: "h2", kind: "heading" },
    { tag: "h3", kind: "heading" },
    { tag: "p", kind: "paragraph" },
  ],
};

/* ------------------------------ aplicação ------------------------------ */

export function applyAdvancedOp(
  html: string,
  op: AdvancedOp,
  ctx: { name?: string; images?: string[] } = {},
): { html: string } & AdvancedResult {
  switch (op.op) {
    case "replace_image": {
      const pool = (op.url ? [op.url] : ctx.images ?? []).filter(Boolean);
      if (!pool.length) return { html, ok: false, detail: "Nenhuma imagem nova disponível para a troca" };
      const images = listImages(html);
      if (!images.length) return { html, ok: false, detail: "O site não tem imagens para trocar" };
      const q = op.query ? deburr(op.query) : "";
      let targets = images;
      if (q) {
        const matched = images.filter((i) => deburr(`${i.alt} ${i.src}`).includes(q));
        if (matched.length) targets = matched;
      }
      if (!op.all) {
        const i = Math.min(Math.max((op.index ?? 1) - 1, 0), targets.length - 1);
        targets = [targets[i]!];
      }
      let out = html;
      let n = 0;
      targets.forEach((img, k) => {
        const url = pool[k % pool.length]!;
        if (!img.src || img.src === url) return;
        const next = img.tag.replace(/src\s*=\s*["'][^"']*["']/i, `src="${url}"`);
        out = out.replace(img.tag, next);
        n += 1;
      });
      return n
        ? { html: out, ok: true, detail: `${n} imagem(ns) trocada(s)` }
        : { html, ok: false, detail: "Não localizei a imagem pedida" };
    }

    case "add_section": {
      const block = buildSection(op.kind, ctx);
      if (op.position === "start") {
        const m = /<body[^>]*>/i.exec(html);
        if (!m) return { html, ok: false, detail: "Não localizei o início da página" };
        return { html: html.replace(m[0], `${m[0]}${block}`), ok: true, detail: `Seção "${op.kind}" adicionada no topo` };
      }
      if (op.position === "after_hero") {
        const ranges = sectionRanges(html);
        if (ranges.length) {
          const at = ranges[0]!.end;
          return {
            html: html.slice(0, at) + block + html.slice(at),
            ok: true,
            detail: `Seção "${op.kind}" adicionada após o início`,
          };
        }
      }
      if (/<footer\b/i.test(html)) {
        return {
          html: html.replace(/<footer\b/i, `${block}<footer`),
          ok: true,
          detail: `Seção "${op.kind}" adicionada antes do rodapé`,
        };
      }
      if (/<\/body>/i.test(html)) {
        return { html: html.replace(/<\/body>/i, `${block}</body>`), ok: true, detail: `Seção "${op.kind}" adicionada` };
      }
      return { html, ok: false, detail: "Não localizei onde inserir a seção" };
    }

    case "duplicate_block": {
      const loc = locateBlock(html, op.find);
      if (!loc) return { html, ok: false, detail: `Não encontrei "${op.find.slice(0, 50)}"` };
      const block = html.slice(loc.start, loc.end);
      return {
        html: html.slice(0, loc.end) + block + html.slice(loc.end),
        ok: true,
        detail: `Bloco <${loc.tag}> duplicado`,
      };
    }

    case "move_block": {
      const loc = locateBlock(html, op.find, ["section", "article", "aside", "div"]);
      if (!loc) return { html, ok: false, detail: `Não encontrei "${op.find.slice(0, 50)}"` };
      const block = html.slice(loc.start, loc.end);
      const without = html.slice(0, loc.start) + html.slice(loc.end);
      const ranges = sectionRanges(without);
      let at: number;
      if (op.direction === "start") {
        at = ranges[0]?.start ?? (/<body[^>]*>/i.exec(without)?.index ?? 0);
        const bodyOpen = /<body[^>]*>/i.exec(without);
        if (!ranges.length && bodyOpen) at = bodyOpen.index + bodyOpen[0].length;
      } else if (op.direction === "end") {
        at = ranges.length ? ranges[ranges.length - 1]!.end : without.search(/<\/body>/i);
      } else {
        const before = ranges.filter((r) => r.end <= loc.start);
        const after = ranges.filter((r) => r.start >= loc.start);
        at =
          op.direction === "up"
            ? before[before.length - 1]?.start ?? (ranges[0]?.start ?? loc.start)
            : after[0]?.end ?? loc.start;
      }
      if (at < 0) return { html, ok: false, detail: "Não consegui reposicionar o bloco" };
      return {
        html: without.slice(0, at) + block + without.slice(at),
        ok: true,
        detail: `Bloco movido (${op.direction})`,
      };
    }

    case "set_attr": {
      if (!SAFE_ATTRS.has(op.attr.toLowerCase())) return { html, ok: false, detail: "Atributo não permitido" };
      if (/["'<>]/.test(op.value)) return { html, ok: false, detail: "Valor inválido" };
      const idx = html.indexOf(op.find);
      if (idx === -1) return { html, ok: false, detail: `Não encontrei "${op.find.slice(0, 50)}"` };
      const openStart = html.lastIndexOf("<", idx);
      const openEnd = html.indexOf(">", openStart);
      if (openStart === -1 || openEnd === -1) return { html, ok: false, detail: "Não localizei o elemento" };
      let tag = html.slice(openStart, openEnd + 1);
      const attrRe = new RegExp(`\\s${esc(op.attr)}\\s*=\\s*["'][^"']*["']`, "i");
      tag = attrRe.test(tag)
        ? tag.replace(attrRe, ` ${op.attr}="${op.value}"`)
        : tag.replace(/\s*\/?>$/, ` ${op.attr}="${op.value}">`);
      return {
        html: html.slice(0, openStart) + tag + html.slice(openEnd + 1),
        ok: true,
        detail: `${op.attr} atualizado`,
      };
    }

    case "improve_text": {
      const specs = SCOPE_TAGS[op.scope] ?? SCOPE_TAGS["todos"]!;
      let out = html;
      let n = 0;
      for (const { tag, kind } of specs) {
        const re = new RegExp(`(<${tag}\\b[^>]*>)([^<]{3,300})(<\\/${tag}>)`, "gi");
        out = out.replace(re, (full, open: string, text: string, close: string) => {
          const next = polishCopy(text, kind);
          if (next === text.trim() || /[<>]/.test(next)) return full;
          n += 1;
          return `${open}${next}${close}`;
        });
      }
      return n
        ? { html: out, ok: true, detail: `${n} texto(s) melhorado(s)` }
        : { html, ok: false, detail: "Os textos já estavam bons — nada a melhorar" };
    }

    case "add_text": {
      const text = (op.text ?? "").trim();
      if (text.length < 2 || /[<>]/.test(text)) return { html, ok: false, detail: "Texto inválido para inserir" };
      const kind = op.kind ?? "paragrafo";
      const href = op.href && !/["'<>]/.test(op.href) ? op.href : "#contato";
      const el =
        kind === "titulo"
          ? `<h2 style="font-size:2rem;line-height:1.2;margin:0 0 16px">${text}</h2>`
          : kind === "subtitulo"
            ? `<h3 style="font-size:1.3rem;line-height:1.35;margin:0 0 12px;opacity:.9">${text}</h3>`
            : kind === "botao"
              ? `<a href="${href}" style="display:inline-block;padding:14px 26px;border-radius:12px;background:currentColor;color:inherit;text-decoration:none;font-weight:700;border:1px solid rgba(127,127,127,.35)">${text}</a>`
              : kind === "lista"
                ? `<ul style="margin:0;padding-left:20px;line-height:1.8">${text
                    .split(/\s*[;|•]\s*|\s*\n\s*/)
                    .filter(Boolean)
                    .map((li) => `<li>${li}</li>`)
                    .join("")}</ul>`
                : `<p style="font-size:1.05rem;line-height:1.7;margin:0 0 14px">${text}</p>`;
      const block = `\n<section data-nx-added="1" style="padding:56px 20px"><div style="max-width:1080px;margin:0 auto">${el}</div></section>\n`;
      return insertContent(html, { block, inline: el, position: op.position, anchor: op.anchor }, "Texto adicionado");
    }

    case "add_image": {
      const url = op.url || (ctx.images ?? [])[0];
      if (!url || /["'<>]/.test(url)) return { html, ok: false, detail: "Nenhuma imagem disponível para adicionar" };
      const alt = (op.alt ?? ctx.name ?? "Imagem do site").replace(/["'<>]/g, "").slice(0, 120);
      const img = `<img src="${url}" alt="${alt}" loading="lazy" style="width:100%;height:auto;border-radius:16px;display:block" />`;
      const block = `\n<section data-nx-added="1" style="padding:56px 20px"><div style="max-width:1080px;margin:0 auto">${img}</div></section>\n`;
      return insertContent(html, { block, inline: img, position: op.position, anchor: op.anchor }, "Imagem adicionada");
    }

    case "rename_brand": {
      const to = (op.to ?? "").trim();
      const from = (op.from ?? ctx.name ?? "").trim();
      if (!to || /[<>]/.test(to)) return { html, ok: false, detail: "Informe o novo nome do projeto" };
      if (!from) return { html, ok: false, detail: "Não sei qual nome substituir" };
      if (deburr(from) === deburr(to)) return { html, ok: false, detail: "O nome já é esse" };
      const re = new RegExp(esc(from), "gi");
      let n = 0;
      const out = html.replace(/>([^<]+)</g, (full, text: string) => {
        if (!new RegExp(esc(from), "i").test(text)) return full;
        n += 1;
        return `>${text.replace(re, to)}<`;
      });
      return n
        ? { html: out, ok: true, detail: `Nome alterado para "${to}" (${n} ocorrência(s))` }
        : { html, ok: false, detail: `Não encontrei "${from}" no conteúdo do site` };
    }
  }
}

/** Insere conteúdo novo: depois de um trecho âncora, no topo ou no fim da página. */
function insertContent(
  html: string,
  cfg: { block: string; inline: string; position?: "start" | "end" | "after"; anchor?: string },
  label: string,
): { html: string } & AdvancedResult {
  if (cfg.anchor) {
    const loc = locateBlock(html, cfg.anchor, ["section", "article", "header", "div"]);
    if (loc) {
      const inner = html.lastIndexOf("</div>", loc.end);
      const at = inner > loc.start ? inner : loc.end;
      return { html: html.slice(0, at) + cfg.inline + html.slice(at), ok: true, detail: `${label} na seção indicada` };
    }
  }
  if (cfg.position === "start") {
    const m = /<body[^>]*>/i.exec(html);
    if (m) return { html: html.replace(m[0], `${m[0]}${cfg.block}`), ok: true, detail: `${label} no topo` };
  }
  if (/<footer\b/i.test(html)) {
    return { html: html.replace(/<footer\b/i, `${cfg.block}<footer`), ok: true, detail: `${label} antes do rodapé` };
  }
  if (/<\/body>/i.test(html)) {
    return { html: html.replace(/<\/body>/i, `${cfg.block}</body>`), ok: true, detail: label };
  }
  return { html, ok: false, detail: "Não localizei onde inserir o conteúdo" };
}

/** CSS de tipografia nativa (sem fontes remotas, sem @import). */
export function fontCss(family: string, scope: "titulos" | "corpo" | "todos" = "todos"): string | null {
  const clean = family.replace(/["'<>;{}]/g, "").trim().slice(0, 60);
  if (!clean) return null;
  const stack = `'${clean}', system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`;
  const selector =
    scope === "titulos" ? "h1,h2,h3,h4" : scope === "corpo" ? "body,p,li,a" : "body,h1,h2,h3,h4,p,li,a,button";
  return `${selector}{font-family:${stack} !important;}`;
}


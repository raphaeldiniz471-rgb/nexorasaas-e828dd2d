/**
 * NEXORA — REQUIREMENT EVIDENCE TRACE (camada 14 da diretriz de fidelidade).
 *
 * Aqui um requisito FUNCIONAL só é considerado atendido quando existe
 * EVIDÊNCIA verificável no artefato entregue, em três dimensões:
 *
 *   implemented → a estrutura existe no HTML
 *   functional  → o comportamento existe (script/destino/canal real)
 *   responsive  → existe composição própria para o celular
 *
 * Regras absolutas:
 *  - detecção por CLASSE de requisito (tabela declarativa), nunca por caso
 *    especial de um requisito individual;
 *  - só é exigido o que o cliente pediu explicitamente (sem falso positivo);
 *  - o que foi pedido e não tem evidência nunca é marcado como concluído
 *    (sem falso negativo silencioso).
 */

export type EvidenceDimension = "implemented" | "functional" | "responsive";
export type EvidenceStatus = "COMPLETE" | "PARTIAL" | "MISSING";

export type FunctionalRequirementCode =
  | "FORM"
  | "MAP"
  | "MOBILE_NAV"
  | "BOOKING"
  | "MULTIPAGE"
  | "GALLERY"
  | "WHATSAPP"
  | "PHONE_CALL"
  | "EMAIL_LINK"
  | "LIGHTBOX"
  | "NAV_LINKS";

export type RequirementEvidence = {
  /** Identificador rastreável (REQ-F001…). */
  id: string;
  code: FunctionalRequirementCode;
  /** O que o cliente pediu, em linguagem humana. */
  demand: string;
  /** Trecho do pedido que originou o requisito (nunca inventado). */
  origin: string;
  required: boolean;
  /** Impede a entrega? Falso quando depende de dado que o cliente não forneceu. */
  blocking: boolean;
  /** Dado real que falta do cliente (nada é inventado no lugar). */
  pendingClientData: string | null;
  status: EvidenceStatus;
  section: string | null;
  component: string | null;
  dimensions: Record<EvidenceDimension, boolean>;
  /** Provas encontradas no HTML final. */
  evidence: string[];
  /** O que falta, em linguagem objetiva. */
  gaps: string[];
};

export type RequirementEvidenceReport = {
  version: "NEXORA_REQUIREMENT_EVIDENCE_V1";
  ok: boolean;
  score: number;
  items: RequirementEvidence[];
  missingRequired: RequirementEvidence[];
  partialRequired: RequirementEvidence[];
  /** Pedidos que só ficam completos com conteúdo real do cliente. */
  pendingClientData: RequirementEvidence[];
  directive: string;
};

type Probe = {
  code: FunctionalRequirementCode;
  demand: string;
  /** Pedido explícito do cliente. */
  ask: RegExp;
  /** Requisito sempre auditado (mesmo sem pedido explícito). */
  always?: boolean;
  /** Auditoria obrigatória só quando o artefato tem o recurso em questão. */
  relevant?: (html: string) => boolean;
  /** Conteúdo real do cliente sem o qual a funcionalidade não pode existir. */
  dataDependency?: string;
  /** O cliente forneceu esse dado? Se sim, a falha é do motor e bloqueia. */
  dataAvailable?: (ask: string) => boolean;
  section: (html: string) => string | null;
  component: string;
  implemented: (html: string) => boolean;
  functional: (html: string) => boolean;
  responsive: (html: string) => boolean;
  /** Nomes das provas positivas, para o relatório. */
  proof: (html: string) => string[];
};

const has = (html: string, rx: RegExp) => rx.test(html);
const sectionOf = (html: string, kind: string): string | null =>
  new RegExp(`data-section="${kind}"`, "i").test(html) ? kind : null;

const MOBILE_QUERY = /@media[^{]*max-width\s*:\s*(?:4[0-9]{2}|[5-8][0-9]{2}|9[0-6][0-9])px/i;
const SCRIPT_BEHAVIOR = /<script[^>]*id="nx-behavior-script"[\s\S]*?<\/script>/i;

function behaviorScript(html: string): string {
  return html.match(SCRIPT_BEHAVIOR)?.[0] ?? "";
}

/** Todo script inline da página — o comportamento pode vir de mais de um bloco. */
function allScripts(html: string): string {
  return (html.match(/<script\b[\s\S]*?<\/script>/gi) ?? []).join("\n");
}

const PROBES: Probe[] = [
  {
    code: "FORM",
    demand: "formulário de contato que realmente envia a mensagem",
    ask: /formul[áa]rio|form de contato|campo de contato|captar (?:leads?|contatos?)|deixar (?:o )?(?:contato|recado|mensagem)/i,
    section: (h) => sectionOf(h, "contact_form") ?? sectionOf(h, "contact"),
    component: "nx-form",
    implemented: (h) =>
      has(h, /<form[^>]*data-nexora-lead-form/i) &&
      has(h, /name="name"/i) &&
      has(h, /name="(?:email|phone)"/i) &&
      has(h, /type="submit"/i),
    functional: (h) => /site-leads/.test(allScripts(h)) && has(h, /data-nexora-status/i),
    responsive: (h) => MOBILE_QUERY.test(h) && has(h, /min-height:\s*48px|min-height:48px/i),
    proof: (h) => [
      ...(has(h, /<form[^>]*data-nexora-lead-form/i) ? ["form[data-nexora-lead-form]"] : []),
      ...(/site-leads/.test(allScripts(h)) ? ["envio real para /api/public/site-leads"] : []),
      ...(has(h, /name="website"/i) ? ["proteção anti-spam (honeypot)"] : []),
    ],
  },
  {
    code: "MAP",
    dataAvailable: (ask) => /\b(?:rua|avenida|av\.?|travessa|rodovia|estrada|pra[çc]a|alameda)\b/i.test(ask),
    dataDependency: "endereço completo",
    demand: "mapa real da localização",
    ask: /\bmapa\b|google maps|maps? incorporado|localiza[çc][ãa]o no mapa|como chegar/i,
    section: (h) => sectionOf(h, "location") ?? sectionOf(h, "contact"),
    component: "nx-map",
    implemented: (h) => has(h, /<iframe[^>]+(?:openstreetmap|google\.com\/maps)/i),
    functional: (h) => has(h, /nx-map-link|google\.com\/maps\/search/i),
    responsive: (h) => has(h, /\.nx-map\{[^}]*width:\s*100%/i),
    proof: (h) => [
      ...(has(h, /openstreetmap/i) ? ["iframe de mapa com o endereço informado"] : []),
      ...(has(h, /google\.com\/maps\/search/i) ? ["link direto para rota no Google Maps"] : []),
    ],
  },
  {
    code: "MOBILE_NAV",
    demand: "menu de navegação funcional no celular",
    ask: /menu (?:mobile|no celular|hamb[úu]rguer|hamburguer)|hamb[úu]rguer|menu responsivo/i,
    section: () => "header",
    component: "nav-toggle",
    implemented: (h) => has(h, /class="[^"]*nav-toggle/i) && has(h, /aria-expanded/i),
    functional: (h) => /nav-toggle|aria-expanded/.test(allScripts(h)),
    responsive: (h) => MOBILE_QUERY.test(h) && has(h, /nav-toggle/i),
    proof: (h) => [
      ...(has(h, /class="[^"]*nav-toggle/i) ? ["botão de menu com aria-expanded"] : []),
      ...(/nav-toggle/.test(allScripts(h)) ? ["abertura/fechamento controlado por script"] : []),
    ],
  },
  {
    code: "BOOKING",
    demand: "agendamento com canal real de atendimento",
    ask: /agendament|agendar|marcar (?:hor[áa]rio|consulta)|reserva(?:r|s)?\b/i,
    section: (h) => sectionOf(h, "booking"),
    component: "sec-booking",
    // Agendar por WhatsApp/telefone é agendamento real: aceita a seção dedicada OU um canal direto.
    implemented: (h) =>
      has(h, /data-section="booking"/i) || has(h, /href="(?:https:\/\/(?:wa\.me|api\.whatsapp)|tel:)/i),
    functional: (h) =>
      has(h, /href="(?:https:\/\/(?:wa\.me|api\.whatsapp)|tel:|mailto:)/i),
    responsive: (h) => MOBILE_QUERY.test(h) || has(h, /<meta[^>]+viewport/i),
    proof: (h) => [
      ...(has(h, /data-section="booking"/i) ? ["área de agendamento renderizada"] : []),
      ...(has(h, /wa\.me|tel:/i) ? ["canal real de contato para confirmar o horário"] : []),
    ],
  },
  {
    code: "MULTIPAGE",
    demand: "páginas separadas navegáveis",
    ask: /p[áa]ginas? (?:separadas?|internas?|distintas?)|multi[- ]?p[áa]gina|site com \d+ p[áa]ginas|uma p[áa]gina para cada/i,
    section: () => "site",
    component: "data-page",
    implemented: (h) => (h.match(/data-page="/g) ?? []).length >= 2,
    functional: (h) => /data-page/.test(allScripts(h)) && has(h, /href="#\//i),
    responsive: (h) => MOBILE_QUERY.test(h),
    proof: (h) => [
      `${(h.match(/data-page="/g) ?? []).length} páginas na árvore`,
      ...(/hashchange/.test(allScripts(h)) ? ["troca de página por rota (#/slug)"] : []),
    ],
  },
  {
    code: "GALLERY",
    dataDependency: "fotos reais do negócio",
    demand: "galeria de imagens",
    ask: /galeria|portf[óo]lio|nossas fotos|fotos d[oa]s? (?:trabalhos?|ambiente|espa[çc]o)/i,
    section: (h) => sectionOf(h, "gallery"),
    component: "sec-gallery",
    implemented: (h) => has(h, /data-section="gallery"/i) && has(h, /<img/i),
    functional: (h) => has(h, /data-section="gallery"[\s\S]{0,6000}?<img[^>]+src=/i),
    responsive: (h) => MOBILE_QUERY.test(h),
    proof: (h) => (has(h, /data-section="gallery"/i) ? ["galeria com imagens reais"] : []),
  },
  {
    code: "LIGHTBOX",
    dataDependency: "fotos reais do negócio",
    demand: "ampliar as fotos da galeria",
    ask: /ampliar (?:as )?(?:fotos|imagens)|lightbox|clicar na foto/i,
    section: (h) => sectionOf(h, "gallery"),
    component: "nx-lb",
    implemented: (h) => has(h, /data-lightbox=/i),
    functional: (h) => /nx-lb/.test(allScripts(h)),
    responsive: (h) => has(h, /#nx-lb/i),
    proof: (h) => (has(h, /data-lightbox=/i) ? ["imagens abrem ampliadas com teclado e foco"] : []),
  },
  {
    code: "WHATSAPP",
    dataAvailable: (ask) => /(?:\(?\d{2}\)?\s?)?9?\d{4}[-\s]?\d{4}/.test(ask),
    dataDependency: "número de WhatsApp",
    demand: "contato por WhatsApp",
    ask: /whatsapp|whats\b|zap\b/i,
    section: () => null,
    component: "wa-link",
    implemented: (h) => has(h, /href="https:\/\/(?:wa\.me|api\.whatsapp\.com)/i),
    functional: (h) => has(h, /wa\.me\/\d{10,}|api\.whatsapp\.com\/send\?phone=\d{10,}/i),
    responsive: () => true,
    proof: (h) => (has(h, /wa\.me\/\d{10,}/i) ? ["link de WhatsApp com o número informado"] : []),
  },
  {
    code: "PHONE_CALL",
    dataAvailable: (ask) => /(?:\(?\d{2}\)?\s?)?9?\d{4}[-\s]?\d{4}/.test(ask),
    dataDependency: "telefone",
    demand: "ligação direta pelo telefone informado",
    ask: /(?:bot[ãa]o|link) de liga[çc][ãa]o|ligar (?:direto|para)|clique para ligar/i,
    section: () => null,
    component: "tel-link",
    implemented: (h) => has(h, /href="tel:\+?\d{8,}/i),
    functional: (h) => has(h, /href="tel:\+?\d{8,}/i),
    responsive: () => true,
    proof: (h) => (has(h, /href="tel:/i) ? ["link tel: com o número informado"] : []),
  },
  {
    code: "EMAIL_LINK",
    dataAvailable: (ask) => /[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(ask),
    dataDependency: "e-mail",
    demand: "contato por e-mail clicável",
    ask: /e-?mail (?:de )?contato|escrever (?:um )?e-?mail|mailto/i,
    section: () => null,
    component: "mailto-link",
    implemented: (h) => has(h, /href="mailto:[^"]+@/i),
    functional: (h) => has(h, /href="mailto:[^"]+@[^"]+\./i),
    responsive: () => true,
    proof: (h) => (has(h, /mailto:/i) ? ["e-mail clicável"] : []),
  },
  {
    code: "NAV_LINKS",
    demand: "todos os links do menu levam a um destino existente",
    ask: /./,
    always: true,
    relevant: (h) => /href="#/i.test(h),
    section: () => "header",
    component: "nav",
    implemented: (h) => has(h, /<nav/i) || !has(h, /href="#/i),
    functional: (h) => brokenAnchors(h).length === 0,
    responsive: () => true,
    proof: (h) => {
      const broken = brokenAnchors(h);
      return broken.length ? [] : ["todas as âncoras do menu resolvem"];
    },
  },
];

/** Âncoras internas (#id) sem elemento correspondente na página. */
export function brokenAnchors(html: string): string[] {
  const ids = new Set(
    Array.from(html.matchAll(/\bid="([^"]+)"/g)).map((m) => (m[1] ?? "").toLowerCase()),
  );
  const pages = new Set(
    Array.from(html.matchAll(/data-page="([^"]+)"/g)).map((m) => (m[1] ?? "").toLowerCase()),
  );
  const broken: string[] = [];
  for (const m of html.matchAll(/href="#([^"]+)"/g)) {
    const raw = (m[1] ?? "").toLowerCase();
    if (!raw) continue;
    if (raw.startsWith("/")) {
      if (!pages.has(raw.slice(1))) broken.push(`#${raw}`);
      continue;
    }
    if (!ids.has(raw)) broken.push(`#${raw}`);
  }
  return Array.from(new Set(broken));
}

const DIMENSION_LABEL: Record<EvidenceDimension, string> = {
  implemented: "estrutura ausente no HTML",
  functional: "comportamento real ausente (não passa de desenho)",
  responsive: "sem composição própria para o celular",
};

export function traceRequirementEvidence(input: {
  html: string;
  prompt: string;
  sessionContext?: string;
  /** Seções que o planejamento aprovou — usadas apenas como reforço de pedido. */
  plannedSections?: string[];
}): RequirementEvidenceReport {
  const html = input.html ?? "";
  // Menções condicionais ("caso sejam adicionados", "se houver") não viram exigência obrigatória.
  const ask = `${input.prompt ?? ""}\n${input.sessionContext ?? ""}`
    .split(/\n/)
    .filter((l) => !/\b(?:caso (?:sej|exist|haj|tenh)\w*|se (?:houver|existir|necess[áa]rio|for o caso)|futuramente|opcional(?:mente)?|quando (?:houver|for adicionad))/i.test(l))
    .join("\n");
  const planned = new Set((input.plannedSections ?? []).map((s) => s.toLowerCase()));
  const items: RequirementEvidence[] = [];

  PROBES.forEach((probe, index) => {
    const askMatch = probe.always ? null : ask.match(probe.ask);
    const plannedMatch =
      probe.code === "GALLERY"
        ? planned.has("gallery")
        : probe.code === "BOOKING"
          ? planned.has("booking")
          : probe.code === "FORM"
            ? planned.has("contact_form")
            : false;
    const relevant = probe.relevant ? probe.relevant(html) : true;
    const required = Boolean((probe.always || askMatch || plannedMatch) && relevant);

    const dimensions: Record<EvidenceDimension, boolean> = {
      implemented: probe.implemented(html),
      functional: probe.functional(html),
      responsive: probe.responsive(html),
    };
    // Sem estrutura não existe comportamento: evita "funcional" fantasma.
    if (!dimensions.implemented && probe.code !== "NAV_LINKS") dimensions.functional = false;

    const gaps = (Object.keys(dimensions) as EvidenceDimension[])
      .filter((d) => !dimensions[d])
      .map((d) => `${probe.code}: ${DIMENSION_LABEL[d]}`);

    const status: EvidenceStatus = gaps.length === 0 ? "COMPLETE" : dimensions.implemented ? "PARTIAL" : "MISSING";

    const dataMissing = probe.dataAvailable ? !probe.dataAvailable(ask) : true;
    const pendingClientData =
      status !== "COMPLETE" && probe.dataDependency && dataMissing ? probe.dataDependency : null;

    items.push({
      id: `REQ-F${String(index + 1).padStart(3, "0")}`,
      code: probe.code,
      blocking: required && !pendingClientData,
      pendingClientData,
      demand: probe.demand,
      origin: askMatch ? askMatch[0] : probe.always ? "auditoria obrigatória de navegação" : plannedMatch ? "seção aprovada no plano do site" : "",
      required,
      status,
      section: probe.section(html),
      component: probe.component,
      dimensions,
      evidence: probe.proof(html),
      gaps,
    });
  });

  const requiredItems = items.filter((i) => i.required);
  const blockingItems = requiredItems.filter((i) => i.blocking);
  const missingRequired = blockingItems.filter((i) => i.status === "MISSING");
  const partialRequired = blockingItems.filter((i) => i.status === "PARTIAL");
  const pendingClientData = requiredItems.filter((i) => i.pendingClientData);
  const score = requiredItems.length
    ? Math.round(
        (requiredItems.reduce(
          (acc, i) => acc + (i.status === "COMPLETE" ? 1 : i.status === "PARTIAL" ? 0.5 : 0),
          0,
        ) /
          requiredItems.length) *
          100,
      )
    : 100;

  const pendingNote = pendingClientData.length
    ? [
        "PENDENTE DE CONTEÚDO REAL DO CLIENTE (nada foi inventado no lugar):",
        ...pendingClientData.map((i) => `- ${i.id} ${i.demand} → falta ${i.pendingClientData}`),
      ].join("\n")
    : "";
  const directive = missingRequired.length || partialRequired.length
    ? [
        "CORREÇÃO OBRIGATÓRIA DE FUNCIONALIDADE (pedido do cliente sem evidência real):",
        ...[...missingRequired, ...partialRequired].map(
          (i) => `- ${i.id} ${i.demand} → ${i.gaps.join("; ")}`,
        ),
      ].join("\n")
    : pendingNote;

  return {
    version: "NEXORA_REQUIREMENT_EVIDENCE_V1",
    ok: missingRequired.length === 0 && partialRequired.length === 0,
    score,
    items,
    missingRequired,
    partialRequired,
    pendingClientData,
    directive,
  };
}

/** Linha de log compacta e comparável entre gerações. */
export function evidenceLogLine(report: RequirementEvidenceReport): string {
  const per = report.items
    .filter((i) => i.required)
    .map((i) => `${i.code}=${i.status}`)
    .join(" ");
  return `[nge][evidence] ok=${report.ok} score=${report.score} ${per}`;
}

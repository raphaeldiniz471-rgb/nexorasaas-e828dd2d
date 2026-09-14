/**
 * SECTION CONTENT CONTRACT — cada seção é validada ANTES da montagem.
 *
 * 1. Qual é a função? 2. Existe conteúdo suficiente? 3. É coerente?
 * 4. Está baseado em dados reais? 5. Existe invenção? 6. Existe conteúdo interno?
 * 7. Há redundância? 8. Essa seção precisa existir?
 * Saída: OK / REGENERATE / RESTRUCTURE / REMOVE.
 */
import type { Briefing, CompositionTree, SectionContentContract, SectionNode, WebsiteContentContract } from "./types";
import { validateText } from "./sanitizer";

/** Dado obrigatório por tipo de seção (sem ele a seção não pode existir). */
const REQUIRED: Record<string, (b: Briefing, sec: SectionNode) => { ok: boolean; needs: string[]; facts: string[] }> = {
  services: (b) => ({ ok: b.serviceFacts.length > 0 || b.services.length > 0 || b.products.length > 0, needs: ["serviços informados"], facts: ["services"] }),
  pricing: (b) => ({ ok: b.serviceFacts.some((x) => !!x.price), needs: ["preços informados"], facts: ["prices"] }),
  testimonials: (b) => ({ ok: b.testimonials.length > 0, needs: ["depoimentos reais"], facts: ["testimonials"] }),
  team: (b) => ({ ok: b.team.length > 0, needs: ["profissionais informados"], facts: ["team"] }),
  gallery: (_b, sec) => ({ ok: sec.media.length >= 3, needs: ["ao menos 3 imagens reais"], facts: ["assets"] }),
  location: (b) => ({ ok: b.addressLines.length > 0 || b.hoursLines.length > 0, needs: ["endereço ou horários"], facts: ["address", "hours"] }),
  process: (b, sec) => ({ ok: b.processSteps.length > 0 || (sec.components[0]?.data.length ?? 0) >= 3, needs: ["etapas do atendimento"], facts: ["process"] }),
  faq: (_b, sec) => ({ ok: (sec.components[0]?.data.length ?? 0) >= 2, needs: ["perguntas baseadas em fatos"], facts: ["faq"] }),
  contact: (b) => ({ ok: Object.keys(b.contacts).length > 0, needs: ["um canal de contato"], facts: ["contact"] }),
  menu: (b) => ({ ok: (b.menuCategories?.length ?? 0) > 0 || b.serviceFacts.length > 0, needs: ["categorias e itens do cardápio"], facts: ["menuCategories"] }),
  chef: (b) => ({ ok: (b.people?.length ?? 0) > 0, needs: ["pessoa e função informadas"], facts: ["people"] }),
  reservations: (b) => ({ ok: (b.reservations?.length ?? 0) > 0 || !!b.contacts.whatsapp, needs: ["horários ou canal de reserva"], facts: ["reservations", "contact"] }),
};

const stringsOf = (sec: SectionNode): Array<{ value: string; kind: "headline" | "title" | "body" | "label" }> => {
  const out: Array<{ value: string; kind: "headline" | "title" | "body" | "label" }> = [];
  sec.components.forEach((c) => {
    Object.entries(c.content).forEach(([k, v]) => {
      if (typeof v !== "string" || !v) return;
      if (/image|href|whatsapp|phone|email|instagram|demo/i.test(k)) return;
      out.push({ value: v, kind: k === "headline" ? "headline" : k === "title" ? "title" : /cta|label|hint|eyebrow/i.test(k) ? "label" : "body" });
    });
    c.data.forEach((d) =>
      Object.entries(d).forEach(([k, v]) => {
        if (typeof v !== "string" || !v || /image|href|price/i.test(k)) return;
        // nome de item (serviço, plano, pergunta) é fato do usuário: nunca pode ser apagado por ser curto
        out.push({ value: v, kind: k === "title" ? "label" : "body" });
      }),
    );
  });
  return out;
};

export function buildSectionContracts(tree: CompositionTree, b: Briefing, contract: WebsiteContentContract): Record<string, SectionContentContract> {
  const out: Record<string, SectionContentContract> = {};
  tree.pages.forEach((page) =>
    page.sections.forEach((sec) => {
      const comp = sec.components[0];
      const req = REQUIRED[sec.type]?.(b, sec) ?? { ok: true, needs: [], facts: [] };
      const issues = stringsOf(sec).flatMap((t) => validateText(t.value, { kind: t.kind }));

      let status: SectionContentContract["status"] = "OK";
      if (!req.ok) status = "REMOVE";
      else if (issues.some((i) => i.code === "INTERNAL_LEAK")) status = "REGENERATE";
      else if (issues.length) status = "RESTRUCTURE";

      out[sec.id] = {
        sectionId: sec.id,
        type: sec.type,
        purpose: sec.purpose,
        title: String(comp?.content["title"] ?? comp?.content["headline"] ?? ""),
        supportingText: String(comp?.content["lead"] ?? comp?.content["sub"] ?? comp?.content["text"] ?? ""),
        contentItems: comp?.data ?? [],
        sourceFacts: req.facts,
        conversionRole: sec.conversionRole,
        requiredData: req.needs,
        fallbackStrategy: contract.contentRequirements[sec.type]?.length ? "neutral" : "omit",
        status,
        issues,
        ...(sec.type === "menu" ? { richKind: "menu" as const } : sec.type === "chef" ? { richKind: "people" as const } : sec.type === "reservations" ? { richKind: "reservations" as const } : {}),
      };
    }),
  );
  return out;
}

/** Remove seções impossíveis e limpa qualquer texto reprovado. */
export function applySectionContracts(
  tree: CompositionTree,
  contracts: Record<string, SectionContentContract>,
  protectedTypes: string[] = [],
): { tree: CompositionTree; removed: string[]; cleaned: number } {
  const guarded = new Set(protectedTypes);
  const removed: string[] = [];
  let cleaned = 0;


  const scrubSection = (sec: SectionNode): SectionNode => {
    const contract = contracts[sec.id];
    if (!contract || contract.status === "OK") return sec;
    const bad = new Set(contract.issues.filter((i) => i.code === "INTERNAL_LEAK" || i.code === "FRAGMENT" || i.code === "CLICHE").map((i) => i.text));
    if (!bad.size) return sec;
    const components = sec.components.map((c) => {
      const content: Record<string, unknown> = {};
      Object.entries(c.content).forEach(([k, v]) => {
        if (typeof v === "string" && bad.has(v)) {
          cleaned++;
          content[k] = "";
        } else content[k] = v;
      });
      const data = c.data
        .map((d) => {
          const row: Record<string, string> = {};
          Object.entries(d).forEach(([k, v]) => {
            if (bad.has(v)) {
              cleaned++;
              row[k] = "";
            } else row[k] = v;
          });
          return row;
        })
        .filter((d) => Object.values(d).some((v) => v));
      return { ...c, content, data };
    });
    return { ...sec, components };
  };

  const pages = tree.pages.map((page) => ({
    ...page,
    sections: page.sections
      .filter((sec) => {
        const keep = guarded.has(sec.type) || contracts[sec.id]?.status !== "REMOVE";
        if (!keep) removed.push(sec.type);
        return keep;
      })
      .map(scrubSection),
  }));

  return {
    tree: { ...tree, pages, variantsUsed: pages.flatMap((p) => p.sections.map((s) => `${s.type}:${s.variant}`)) },
    removed,
    cleaned,
  };
}

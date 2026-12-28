import { describe, expect, it } from "vitest";
import { runEngineV2 } from "../index";
import { detectAppKind } from "../apps";
import { readFreeSite } from "./free";
import { editSite, readSiteState } from "./site-editor";
import { shouldGenerateSiteCover } from "../image-policy";

const lumina = `Crie um site chamado "Lumina Estética Avançada". Tema escuro, detalhes dourados, visual editorial.
Capa:
Título: "A essência da beleza natural"
Subtítulo: "Cuidado para apresentar sua melhor versão."
Botão: "Agendar avaliação"
Procedimentos:
- Limpeza de pele: Cuidado facial personalizado.
- Massagem relaxante: Um momento de bem-estar.
Sobre:
Título: "O conceito Lumina"
Texto: "Um estúdio dedicado ao cuidado individual."
Contato:
Título: "Venha nos conhecer"
WhatsApp: 21997002538
Mensagem pronta: "vi pelo site e quero marcar um procedimento"`;

function html(prompt: string, extra: Parameters<typeof runEngineV2>[0] = { prompt }) {
  const r = runEngineV2({ ...extra, prompt });
  expect(r.ok).toBe(true);
  if (!r.ok) throw new Error(r.reason);
  expect(r.stages).toContain("site:free");
  expect(r.stages).not.toContain("site:free_skipped");
  expect(r.html).not.toContain("v2-hero");
  return r.html;
}
describe("Single modern website compiler", () => {
  it("accepts short sites without a section trigger and keeps applications separate", () => {
    const h = html('Crie um site chamado "Padaria Sol"');
    expect(readSiteState(h)?.brand).toBe("Padaria Sol");
    expect(readFreeSite("Crie um aplicativo de notas")).toBeNull();
    expect(detectAppKind("Crie um SaaS de clientes")).toBe("saas");
    html('Site chamado "Artes". Catálogo: quadros; esculturas; gravuras');
    expect(runEngineV2({ prompt: "" }).ok).toBe(false);
  });
  it("keeps title/body fields inside their sections rather than manufacturing sections", () => {
    const h = html(lumina), state = readSiteState(h);
    expect(state?.site?.accent).toBe("#d4af37");
    expect(state?.site?.title).toBe("A essência da beleza natural");
    expect(state?.site?.sections.map((s) => s.title)).toContain("O conceito Lumina");
    expect(state?.site?.sections.some((s) => /^(Título|Subtítulo|Texto|Mensagem pronta)$/.test(s.title))).toBe(false);
    expect(state?.site?.sections.find((s) => s.title === "Procedimentos")?.cards[0]).toMatchObject({ title: "Limpeza de pele", text: "Cuidado facial personalizado" });
    expect(state?.site?.sections.find((s) => s.title === "O conceito Lumina")?.paras).toEqual(["Um estúdio dedicado ao cuidado individual"]);
  });
  it("links the owner's ready message to the real WhatsApp", () => {
    const h = html(lumina);
    expect(h).toContain(`https://wa.me/5521997002538?text=${encodeURIComponent("vi pelo site e quero marcar um procedimento")}`);
  });
  it("does not replace a cited absent photograph with a generated or searched cover", () => {
    const h = html('Site chamado "Studio"\nCapa (Foto 2):\nBeleza natural', { prompt: "", userImages: ["https://example.com/one.jpg"], visuals: { hero: "/api/public/site-image?path=generated" } });
    expect(h).not.toContain('class="nx-sc-cover"');
  });
  it("generates one cover only without uploads, opt-outs, cited photos or literal property showcases", () => {
    expect(shouldGenerateSiteCover(lumina, 0)).toBe(true);
    expect(shouldGenerateSiteCover(lumina, 1)).toBe(false);
    expect(shouldGenerateSiteCover(`${lumina}\nSem imagens`, 0)).toBe(false);
    expect(shouldGenerateSiteCover(`${lumina}\nFoto 1`, 0)).toBe(false);
  });
  it("persists the native direction and keeps it on chat edits", () => {
    const h = html(lumina);
    expect(readSiteState(h)?.o.design?.display).toBe("Cormorant Garamond");
    const edit = editSite(h, 'mude o título para "Cuidado com você"', () => null);
    expect(edit.changes.length).toBeGreaterThan(0);
    expect(readSiteState(edit.html)?.site?.title).toBe("Cuidado com você");
    expect(readSiteState(edit.html)?.o.design).toEqual(readSiteState(h)?.o.design);
    const messageEdit = editSite(h, 'mude a mensagem pronta para "Quero agendar uma avaliação"', () => null);
    expect(readSiteState(messageEdit.html)?.o.contact?.message).toBe("Quero agendar uma avaliação");
    expect(readSiteState(html('Site chamado "Logi". Visual técnico sem serifa, tema claro.'))?.o.design?.editorial).toBe(false);
  });
});
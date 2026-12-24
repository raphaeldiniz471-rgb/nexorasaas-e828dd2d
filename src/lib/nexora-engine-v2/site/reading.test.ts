import { describe, expect, it, vi } from "vitest";
import { acceptSiteReading, type SiteReading } from "./reading";
import { readFreeSite } from "./free";
import { runEngineV2 } from "../index";
import { editSite, readSiteState } from "./site-editor";
import { siteBrief } from "../universal/site-compose.server";
import { readSiteDoc } from "../universal/site-bridge";

const prompt = `Crie um site chamado "Aurum Studio", arquitetura e interiores.
Hero:
Título: Use uma frase de impacto
Subtítulo: Crie um texto para explorar o portfólio
Serviços: Arquitetura; Interiores; Reformas
Manifesto: Escreva sobre arquitetura e interiores sem números inventados
WhatsApp: 11999998888
Mensagem pronta: Quero conversar sobre meu projeto
Tema claro com detalhes bronze #a3804c`;
function draft(p = prompt) {
  const n = readFreeSite(p, true)!;
  return { brand: "Aurum Studio", brandEvidence: 'chamado "Aurum Studio"', title: "Arquitetura que acolhe sua forma de viver", lead: "Arquitetura e interiores pensados para o seu espaço.", sections: n.sections.map(s => ({ source: s.id, evidence: s.title === "Serviços" ? "Serviços: Arquitetura; Interiores; Reformas" : "Manifesto: Escreva sobre arquitetura e interiores sem números inventados", title: s.title, paras: ["Seu espaço, sua maneira de viver."] })) };
}
describe("Leitura editorial de sites", () => {
  it("separa instruções de copy e preserva serviços, cores, mensagem e edição", () => {
    const r = acceptSiteReading(draft(), prompt);
    expect(r.ok).toBe(true); if (!r.ok) throw Error(r.reason);
    expect(r.spec.title).toBe("Arquitetura que acolhe sua forma de viver");
    expect(r.spec.sections.find(s => s.title === "Serviços")?.cards.map(c => c.title)).toEqual(["Arquitetura", "Interiores", "Reformas"]);
    expect(r.spec.accent).toBe("#a3804c");
    const built = runEngineV2({ prompt, siteSpec: r.spec });
    expect(built.ok).toBe(true); if (!built.ok) throw Error(built.reason);
    expect(built.html).not.toContain("Use uma frase");
    expect(built.html).toContain(encodeURIComponent("Quero conversar sobre meu projeto"));
    expect(siteBrief(readSiteDoc(built.html)!)).toContain(r.spec.lead!);
    const changed = editSite(built.html, 'Mude a cor para azul', () => "#2563eb");
    expect(readSiteState(changed.html)?.site?.lead).toBe(r.spec.lead);
  });
  it("recusa marca, evidência, instruções e números sem base", () => {
    for (const change of [{ brand: "Outra Marca" }, { brandEvidence: "inventado" }, { title: "Use uma frase de impacto" }, { lead: "Mais de 500 clientes atendidos" }, { title: "Resultado garantido" }]) expect(acceptSiteReading({ ...draft(), ...change }, prompt).ok).toBe(false);
    const d = draft(); d.sections[0]!.evidence = "algo que não existe";
    expect(acceptSiteReading(d, prompt)).toEqual({ ok: false, reason: "evidence" });
  });
  it("não permite omitir serviços nem duplicar fontes", () => {
    const d = draft(); d.sections = [];
    expect(acceptSiteReading(d, prompt).ok).toBe(false);
    const dupe = draft(); dupe.sections.push(dupe.sections[0]!);
    expect(acceptSiteReading(dupe, prompt)).toEqual({ ok: false, reason: "source" });
  });
  it("limpa observações de layout sem trocar serviços nem aceitar dígitos do telefone como métricas", () => {
    const p = prompt.replace("Serviços:", "Serviços (cartões):");
    const d = draft();
    const src = readFreeSite(p, true)!.sections.find(s => s.title.includes("Serviços"))!;
    d.sections[0] = { source: src.id, evidence: "Serviços (cartões):", title: "Serviços", paras: ["Arquitetura, interiores e reformas."] };
    const r = acceptSiteReading(d, p); expect(r.ok).toBe(true);
    if (r.ok) expect(r.spec.sections[0]?.title).toBe("Serviços");
    expect(acceptSiteReading({ ...draft(), lead: "Já atendemos 9999 projetos." }, prompt)).toEqual({ ok: false, reason: "claims" });
  });
  it("mantém título literal do dono", () => {
    const p = prompt.replace("Use uma frase de impacto", "Espaços para viver bem");
    expect(acceptSiteReading(draft(p), p)).toEqual({ ok: false, reason: "literal_copy" });
    expect(acceptSiteReading({ ...draft(p), title: "Espaços para viver bem" }, p).ok).toBe(true);
  });
  it("preserva preços e índices das fotos sem aceitar novos depoimentos", () => {
    const p = 'Site chamado "Aurum Studio"\nProjetos:\n- Casa (Foto 2): R$ 300.000\nContato:\nWhatsApp: 11999998888';
    const n = readFreeSite(p, true)!;
    const d: SiteReading = { brand: "Aurum Studio", brandEvidence: 'chamado "Aurum Studio"', title: "Conheça o projeto", lead: "Um espaço para conhecer.", sections: n.sections.map(s => ({ source: s.id, evidence: "Projetos:", title: s.title, paras: [] as string[] })) };
    const r = acceptSiteReading(d, p); expect(r.ok).toBe(true);
    if (r.ok) expect(r.spec.sections).toEqual(n.sections);
    d.sections.push({ source: null, evidence: "Projetos:", title: "Depoimentos", paras: ["Todos adoraram"] });
    expect(acceptSiteReading(d, p).ok).toBe(false);
  });
});

vi.mock("@lovable.dev/ai-gateway", () => ({ GatewayError: class extends Error {}, streamResponse: vi.fn() }));
describe("Fluxo da IA editorial", () => {
  it("consome uma chamada completa e não repete uma falha", async () => {
    const { streamResponse } = await import("@lovable.dev/ai-gateway");
    const mock = vi.mocked(streamResponse);
    mock.mockResolvedValueOnce((async function* () { yield { type: "response.output_text.delta", delta: JSON.stringify(draft()) }; yield { type: "response.completed" }; })() as never);
    const { readSiteEditorial } = await import("./reading.server");
    expect((await readSiteEditorial(prompt)).ok).toBe(true);
    mock.mockRejectedValueOnce(new Error("falha"));
    expect((await readSiteEditorial(prompt)).ok).toBe(false);
    mock.mockResolvedValueOnce((async function* () { yield { type: "response.output_text.delta", delta: JSON.stringify(draft()) }; })() as never);
    expect(await readSiteEditorial(prompt)).toEqual({ ok: false, reason: "incomplete" });
    mock.mockResolvedValueOnce((async function* () { yield { type: "response.refusal.done" }; yield { type: "response.completed" }; })() as never);
    expect(await readSiteEditorial(prompt)).toEqual({ ok: false, reason: "refused" });
    expect(mock).toHaveBeenCalledTimes(4);
  });
});

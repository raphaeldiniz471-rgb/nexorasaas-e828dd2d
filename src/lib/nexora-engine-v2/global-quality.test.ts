import { describe, it, expect } from "vitest";
import { runEngineV2 } from "./index";
import { buildUniversalIR } from "./ir/builder";
import { compileUniversalProject } from "./universal-compiler";
import { preparePublishedHtml } from "../published-site";

// Bloco 4: o que todo projeto gerado precisa cumprir, seja qual for a faixa que o monta.
const X = `<img src=x onerror="window.__xss=1"><script>window.__xss=1</script>"'>`;
const CASES: Array<[string, string]> = [
  ["site", "Crie um site para o estúdio Lumina Estética.\nProcedimentos:\n- Limpeza de Pele (higienização completa)\nContato:\nEndereço: Av. das Américas - RJ\nWhatsApp: 21997002538\nMensagem pronta: Vi pelo site e quero marcar um procedimento"],
  ["site curto", "Barbearia do Zé, cortes e barba em Copacabana"],
  ["loja", "Crie uma loja de roupas chamada Alfa Moda: Camisa Slim R$ 50, Calça Jeans R$ 90, Blazer R$ 200. WhatsApp 21997002538"],
  ["abas", "Quero um aplicativo chamado Barber Prime. Abas: Início, Serviços, Perfil\nServiços:\n- Corte R$ 40\n- Barba R$ 30\nWhatsApp: 21997002538"],
  ["pessoal", "Crie um aplicativo de notas pessoais"],
  ["rotina", "Crie um aplicativo de treino com rotina semanal"],
  ["telas", "Crie um aplicativo para barbearia com planos mensais e agendamento"],
  ["mídia", "Crie um aplicativo de música para ouvir podcasts"],
  ["saas", "Crie um SaaS de gestão para clínicas chamado ClinicaPro: Pacientes (nome, telefone), Consultas (data, status)"],
];
const HOSTILE: Array<[string, string]> = [
  ["site", `Crie um site para a clínica Vita${X}.\nServiços:\n- Consulta ${X} (avaliação ${X})\nContato:\nEndereço: Rua A ${X}\nWhatsApp: 21997002538\nMensagem pronta: Olá ${X}`],
  ["loja", `Crie uma loja chamada Moda${X}: Camisa ${X} R$ 50, Calça R$ 90. WhatsApp 21997002538`],
  ["abas", `Quero um aplicativo chamado Barber${X}. Abas: Início, Serviços ${X}, Perfil\nServiços:\n- Corte ${X} R$ 40\n- Barba R$ 30`],
  ["pessoal", `Crie um aplicativo de notas pessoais chamado Notas${X}`],
  ["rotina", `Crie um aplicativo de treino com rotina semanal chamado Treino${X}`],
  ["saas", `Crie um SaaS de gestão para clínicas chamado Clin${X}: Pacientes (nome, telefone ${X}), Consultas (data, status)`],
];
const build = (prompt: string) => {
  const r = runEngineV2({ prompt, projectName: "Novo projeto" });
  if (!r.ok) throw new Error(r.reason);
  return r.html;
};
const meta = (html: string, key: string) => new RegExp(`<meta[^>]+(?:name|property)="${key}"[^>]+content="([^"]*)"`).exec(html)?.[1] ?? "";
const tags = (html: string, re: RegExp) => html.match(re) ?? [];

describe.each(CASES)("qualidade global — %s", (_name, prompt) => {
  const html = build(prompt);
  it("SEO: idioma, tela de celular, título, descrição e dados de compartilhamento preenchidos", () => {
    expect(html.trimStart().toLowerCase().startsWith("<!doctype html>")).toBe(true);
    expect(html).toMatch(/<html[^>]+lang="pt-BR"/);
    expect(meta(html, "viewport")).toContain("width=device-width");
    expect((/<title>([^<]*)<\/title>/.exec(html)?.[1] ?? "").trim().length).toBeGreaterThan(1);
    expect(meta(html, "description").trim().length).toBeGreaterThan(1);
    expect(meta(html, "og:title").trim().length).toBeGreaterThan(1);
    expect(meta(html, "og:type")).toBe("website");
  });
  it("SEO: a publicação acrescenta endereço canônico e permite indexação", () => {
    const pub = preparePublishedHtml(html, "teste", "https://teste.mynexora.org");
    expect(pub).toContain('<link rel="canonical" href="https://teste.mynexora.org/">');
    expect(pub).toContain('property="og:url"');
    expect(pub).toContain('content="index,follow"');
  });
  it("segurança: nova aba nunca recebe acesso nem referência da página de origem", () => {
    for (const t of tags(html, /<(?:a|form)\b[^>]*target="_blank"[^>]*>/g)) expect(t).toMatch(/rel="[^"]*noopener[^"]*noreferrer/);
    for (const t of tags(html, /window\.open\([^;]*?_blank[^;]*?\)(?=[;}])/g)) expect(t).toContain("noopener");
  });
  it("segurança: sem script externo, recurso http inseguro, link javascript ou execução de texto", () => {
    expect(tags(html, /<script[^>]+src=/g)).toEqual([]);
    expect(tags(html, /(?:src|href)="http:\/\//g)).toEqual([]);
    expect(tags(html, /href="\s*javascript:/gi)).toEqual([]);
    expect(tags(html, /\beval\(|new Function\(|document\.write\(/g)).toEqual([]);
  });
  it("acessibilidade: toda imagem declara texto alternativo", () => {
    // Só a marcação da página: o texto dentro dos scripts é código, não imagem.
    for (const t of tags(html.replace(/<script\b[\s\S]*?<\/script>/g, ""), /<img\b[^>]*>/g)) expect(t).toMatch(/\salt=/);
  });
});

describe.each(HOSTILE)("pedido hostil não vira código na página — %s", (_name, prompt) => {
  const html = build(prompt);
  // Fora dos blocos de script (onde o texto vive como dado JSON), nenhuma tag do pedido pode existir crua.
  const outside = html.replace(/<script\b[\s\S]*?<\/script>/g, "");
  it("texto do pedido fica escapado no HTML", () => {
    expect(outside).not.toMatch(/<img src=x/i);
    expect(outside).not.toContain("<script>window.__xss");
  });
  it("texto do pedido não fecha o bloco de dados nem abre outro script", () => {
    expect(html).not.toContain("<script>window.__xss=1</script>");
    expect(html).not.toMatch(/window\.__xss=1<\/script>\s*"/);
  });
});


describe("qualidade global — compilador universal isolado", () => {
  const ir = buildUniversalIR({ prompt: "Crie um site institucional para Aurora. WhatsApp: 21997002538" });
  const result = compileUniversalProject({ ir, content: { title: `Aurora${X}`, description: "Apresentação institucional", whatsappMessage: `Olá ${X}` } });
  if (!result.ok) throw new Error(result.issues.join("; "));
  for (const screen of result.project.screens) {
    it(`${screen.id}: metadados preenchidos e publicação canônica compatível`, () => {
      expect(meta(screen.html, "description")).not.toBe("");
      expect(meta(screen.html, "og:title")).not.toBe("");
      expect(meta(screen.html, "viewport")).toContain("width=device-width");
      const pub = preparePublishedHtml(screen.html, "teste", "https://teste.mynexora.org");
      expect(pub).toContain('<link rel="canonical" href="https://teste.mynexora.org/">');
      // Compatibility check only: compile-only previews are NOT approved for publishing.
      expect(screen.html).toContain('content="noindex,nofollow"');
    });
    it(`${screen.id}: conteúdo hostil escapado e links seguros, sem script executável`, () => {
      expect(screen.html).not.toContain("<img src=x");
      expect(screen.html).not.toContain("<script>window.__xss");
      expect(tags(screen.html, /<script[^>]+src=/g)).toEqual([]);
      expect(tags(screen.html, /href="\s*javascript:/gi)).toEqual([]);
      for (const t of tags(screen.html, /<a\b[^>]*target="_blank"[^>]*>/g)) expect(t).toContain('rel="noopener noreferrer"');
      expect(result.project.executable).toBe(false);
    });
  }
});

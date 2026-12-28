import { describe, it, expect } from "vitest";
import { detectSaasNiche, iconForLabel, sanitizeIcons, artDirection } from "../saas/art-direction";
import { sanitizeSaasTemplates } from "../shell";

describe("direção de arte SaaS", () => {
  it("lê o nicho do pedido", () => {
    expect(detectSaasNiche("SaaS de gestão de clínicas e prontuários")).toBe("health");
    expect(detectSaasNiche("CRM de vendas B2B com pipeline")).toBe("sales");
    expect(artDirection("clínica médica")).toMatch(/SAÚDE/);
  });
  it("ícone por tela", () => {
    expect(iconForLabel("Pacientes")).toBe("stethoscope");
    expect(iconForLabel("Consultas")).toBe("calendar");
    expect(iconForLabel("Painel")).toBe("chart");
  });
  it("aceita só ícones da biblioteca", () => {
    expect(sanitizeIcons({ Pacientes: "users", X: "<script>" })).toEqual({ Pacientes: "users" });
  });
  it("ficha e menu da IA exigem marcadores e ações; menu sem botão", () => {
    const t = sanitizeSaasTemplates({
      nav: '<button data-act="go">{{icon}}<span class="x-l">{{label}}</span>{{badge}}</button>',
      rec: '<div class="x-r"><b>{{initials}}</b><h3>{{title}}</h3>{{status}}<button data-act="edit">Editar</button><button data-act="del">Excluir</button></div>',
    });
    expect(t.nav).toContain("{{label}}");
    expect(t.nav).not.toContain("<button");
    expect(t.rec).toContain('data-act="del"');
    expect(sanitizeSaasTemplates({ rec: '<div>{{title}}<button data-act="edit">E</button><button data-act="del">X</button></div>' }).rec).toContain("{{title}}");
  });
});

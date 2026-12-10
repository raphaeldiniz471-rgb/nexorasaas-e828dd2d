import { describe, expect, it } from "vitest";
import { deviceStage, deviceStageCss } from "./device-stage";
import { lightScene, lightSeed } from "./light-grammar";
import { nativeSemanticPlan } from "./semantic-contract";
import { parseRequirements } from "../structure";
import { compileSemanticApp } from "./visual-compiler";
import { brandEmblem } from "./emblem";

const prompt = `SaaS RotaSync, plataforma de gestão para frotas.
Headline: Sua frota organizada em um só lugar
Veículos (Placa, Modelo, Quilometragem).
Ordens (Veículo, Valor R$, Status: Aberta/Em oficina/Concluída).`;

describe("vitrine com aparelhos", () => {
  it("mostra só rótulos reais e nenhum número inventado", () => {
    const html = deviceStage({ menu: [{ label: "Veículos", icon: "" }], kpis: ["Ordens"], cols: ["Placa", "Modelo"] });
    expect(html).toContain("Veículos"); expect(html).toContain("Placa");
    expect(html.replace(/<[^>]+>/g, "")).not.toMatch(/\d/);
    expect(html).toContain('aria-hidden="true"');
  });
  it("escapa texto do dono e só usa a capa quando existe", () => {
    const html = deviceStage({ menu: [{ label: "<script>x</script>", icon: "" }], kpis: [], cols: [] });
    expect(html).not.toContain("<script>"); expect(html).not.toContain("nx-stage-bg");
    expect(deviceStage({ menu: [], kpis: [], cols: [], cover: "https://x.test/a.jpg" })).toContain("nx-stage-bg");
  });
  it("o celular fica do lado da luz, o 3D só vale em tela larga e não há cor fixa", () => {
    for (const p of ["barbearia", "frota", "clínica", "academia"]) {
      const seed = lightSeed(p), css = deviceStageCss(seed), side = lightScene(seed).side;
      expect(css).toContain(`${side}:max(3%`);
      expect(css.indexOf("rotateY")).toBeGreaterThan(css.indexOf("@media(min-width:861px)"));
      expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    }
    expect(new Set(["a", "b", "c", "d", "e", "f"].map((p) => deviceStageCss(lightSeed(p)))).size).toBeGreaterThanOrEqual(5);
  });
  it("o SaaS compilado traz notebook e celular com as telas reais do pedido", () => {
    const html = compileSemanticApp({ brand: "RotaSync", prompt, plan: nativeSemanticPlan(parseRequirements(prompt), prompt) }) ?? "";
    const stage = html.slice(html.indexOf('<div class="nx-stage"'));
    expect(stage).toContain("nx-dv-laptop"); expect(stage).toContain("nx-dv-phone");
    expect(stage).toContain("Veículos"); expect(stage).toContain("Valor"); expect(stage).toContain('data-type="status"');
  });
  it("topo em duas colunas: aparelho dentro do topo, selos factuais e só o total em dinheiro ganha valor", () => {
    const p2 = `${prompt}\nPainel com faturamento total das ordens.`;
    const html = compileSemanticApp({ brand: "RotaSync", prompt: p2, plan: nativeSemanticPlan(parseRequirements(p2), p2) }) ?? "";
    const hero = html.slice(html.indexOf('<main class="nx-hero nx-hero-split"'), html.indexOf("</main>"));
    expect(hero).toContain('class="nx-stage"'); expect(hero).toContain("nx-seals"); expect(hero).toContain("Direto no navegador");
    expect(hero).toContain("Exemplo ilustrativo");
    expect(deviceStage({ menu: [], kpis: ["Total", "Ordens"], cols: [], values: ["R$ 10,00", ""] }).match(/<b>/g)).toHaveLength(2); // notebook + celular, nunca o indicador sem valor
    expect(deviceStageCss(lightSeed("frota"))).not.toContain("box-reflect");
  });
  it("vitrine: insígnia do ramo no lugar da letra, Antes × Depois desenhado e destaque em serifa", () => {
    const html = compileSemanticApp({ brand: "RotaSync", prompt, plan: nativeSemanticPlan(parseRequirements(prompt), prompt) }) ?? "";
    const from = html.indexOf('nx-pub nx-commercial'), page = html.slice(from, html.indexOf('<section id="s-', from));
    expect(page).toContain('class="nx-mark nx-emblem"'); expect(page).not.toContain('<span class="nx-mark">R</span>');
    expect(page.match(/data-side="before"/g)).toHaveLength(3); expect(page.match(/data-side="after"/g)).toHaveLength(3);
    expect(page).toContain("Com <span data-nx-brand>RotaSync</span>");
    expect(page.indexOf("nx-compare-rows")).toBeGreaterThan(page.indexOf("</main>")); expect(page.indexOf("nx-compare-rows")).toBeLessThan(page.indexOf("nx-modules"));
    expect(html).toContain("family=Instrument+Serif:ital@1");
    // Ramos diferentes recebem glifos diferentes; a mesma entrada repete a mesma insígnia e nenhuma cor é fixa.
    const a = brandEmblem(3, "SaaS para barbearias", "layers"), b = brandEmblem(3, "SaaS para clínica médica", "layers");
    expect(a).not.toBe(b); expect(brandEmblem(3, "SaaS para barbearias", "layers")).toBe(a);
    expect(brandEmblem(1, "x", "calendar")).not.toBe(brandEmblem(2, "x", "calendar"));
    expect(a).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
  it("vitrine: perguntas frequentes desenhadas, grade assimétrica e prévia só com colunas ilustráveis", () => {
    const html = compileSemanticApp({ brand: "RotaSync", prompt, plan: nativeSemanticPlan(parseRequirements(prompt), prompt) }) ?? "";
    const from = html.indexOf('nx-pub nx-commercial'), page = html.slice(from, html.indexOf('<section id="s-', from));
    const faq = page.slice(page.indexOf('nx-faq-list'), page.indexOf('nx-public-close'));
    expect(faq.match(/<details /g)).toHaveLength(4); expect(faq.match(/<details [^>]* open>/g)).toHaveLength(1);
    expect(page.indexOf('nx-faq-list')).toBeGreaterThan(page.indexOf('nx-modules'));
    // A auditoria aceita só os dois scripts canônicos: interação e movimento ficam em CSS.
    expect(html.match(/<script/g)).toHaveLength(2); expect(html).toContain("prefers-reduced-motion:no-preference");
    expect(html).toContain("grid-column:span 7"); expect(html).toContain("grid-column:span 5");
    expect(page).toMatch(/Criar minha conta <svg[^>]*><path d="M5 12h14M13 6l6 6-6 6"/);
    const views = page.slice(page.indexOf('nx-modules'), page.indexOf('nx-faq-list'));
    expect(views).not.toMatch(/nx-public-cell"[^>]*>—</);
  });
});

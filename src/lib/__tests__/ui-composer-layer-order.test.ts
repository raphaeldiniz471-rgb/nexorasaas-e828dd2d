/**
 * ORDEM DE GERAÇÃO OFICIAL — Landing → Auth → Product.
 * Vender primeiro, operar depois.
 */
import { describe, it, expect } from "bun:test";
import { composeUI } from "../ui-composer.server";
import { detectNiche } from "../niche-library.server";
import { officialFrontendManifest } from "./helpers/official-chain";

describe("composeUI · ordem Landing → Auth → Product", () => {
  it("SaaS de academia profissional: Landing/Planos vêm antes de Signup/Login que vêm antes de Dashboard/módulos", () => {
    const pack = detectNiche("Crie um SaaS de academia profissional");
    const spec = {
      systemType: "saas",
      intention: { niche: pack?.key ?? null },
      entities: [{ name: "aluno" }],
      blueprint: { pages: [] },
    frontend: officialFrontendManifest(["/dashboard", "/operacoes"]),
    } as never;

    const out = composeUI(spec, "saas", pack ?? undefined) as unknown as {
      blueprint: { pages: Array<{ slug: string; type: string; title: string }> };
      pages: Array<{ slug: string }>;
    };
    const slugs = out.blueprint.pages.map((p) => p.slug || "home");

    const idx = (s: string) => slugs.indexOf(s);
    const iHome = idx("home");
    const iPlanos = idx("planos");
    const iSignup = idx("signup");
    const iLogin = idx("login");
    const iDash = idx("dashboard");

    expect(iHome).toBeGreaterThanOrEqual(0);
    expect(iSignup).toBeGreaterThanOrEqual(0);
    expect(iLogin).toBeGreaterThanOrEqual(0);
    expect(iDash).toBeGreaterThanOrEqual(0);

    // Landing antes de Auth antes de Product.
    expect(iHome).toBeLessThan(iSignup);
    expect(iPlanos).toBeLessThan(iSignup);
    expect(iSignup).toBeLessThan(iDash);
    expect(iLogin).toBeLessThan(iDash);

    // Espelho spec.pages sincronizado.
    expect(out.pages).toBe(out.blueprint.pages);

    // Home com CTAs "Criar conta" → /signup e "Entrar" → /login.
    const home = out.blueprint.pages.find((p) => (p.slug || "") === "home");
    expect(home).toBeDefined();
    const homeSections = (home as unknown as { sections: Array<{ kind: string; props?: { href?: string; primaryCta?: { href?: string }; secondaryCta?: { href?: string } } }> }).sections;
    const cta = homeSections.find((s) => s.kind === "cta");
    expect(cta?.props?.primaryCta?.href).toBe("/signup");
    expect(cta?.props?.secondaryCta?.href).toBe("/login");
  });
});

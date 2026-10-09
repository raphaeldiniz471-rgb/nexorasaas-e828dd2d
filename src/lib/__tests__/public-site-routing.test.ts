import { describe, expect, it } from "vitest";
import {
  classifyHost,
  nexoraSubdomainUrl,
  normalizeHostname,
  resolvePublicUrl,
  slugifyProjectName,
  uniqueSlug,
} from "../public-site-routing";

describe("public-site-routing", () => {
  it("trata hosts da aplicação como app", () => {
    expect(classifyHost("mynexora.org").kind).toBe("app");
    expect(classifyHost("www.mynexora.org").kind).toBe("app");
    expect(classifyHost("localhost:8080").kind).toBe("app");
  });

  it("reconhece subdomínio de site publicado", () => {
    const c = classifyHost("barbearia-do-ze.mynexora.org");
    expect(c.kind).toBe("nexora-subdomain");
    if (c.kind === "nexora-subdomain") expect(c.slug).toBe("barbearia-do-ze");
  });

  it("não trata subdomínio reservado como site", () => {
    expect(classifyHost("app.mynexora.org").kind).toBe("app");
  });

  it("reconhece domínio personalizado", () => {
    expect(classifyHost("clinicavida.com.br").kind).toBe("custom-domain");
  });

  it("gera slug a partir do nome do projeto", () => {
    expect(slugifyProjectName("Barbearia do Zé!")).toBe("barbearia-do-ze");
  });

  it("garante slug único", () => {
    expect(uniqueSlug("pet-shop", ["pet-shop", "pet-shop-2"])).toBe("pet-shop-3");
  });

  it("prioriza domínio personalizado ativo", () => {
    const r = resolvePublicUrl({
      slug: "pet-shop",
      domains: [{ domain: "petshop.com.br", status: "active", is_primary: true }],
    });
    expect(r.source).toBe("custom-domain");
    expect(r.url).toBe("https://petshop.com.br");
  });

  it("usa caminho /s/ no domínio Nexora quando o domínio não está ativo", () => {
    const r = resolvePublicUrl({
      slug: "pet-shop",
      domains: [{ domain: "petshop.com.br", status: "pending" }],
    });
    expect(r.url).toBe("https://mynexora.org/s/pet-shop");
    expect(r.host).toBe("mynexora.org");
    expect(r.source).toBe("nexora-path");
  });
});

import { describe, expect, it } from "vitest";
import { NX_CANONICAL_MARK, renderCanonicalSiteHtml } from "../site-canonical-render";
import { SITE_ORGANIZATION_VERSION } from "../site-image-utils";

describe("render canônico versionado", () => {
  it("atualiza sites marcados pela versão canônica antiga", () => {
    const html = '<!doctype html><html><head><style id="nexora-layout-organization-v42">.old{width:50%}</style><!--nx-canonical--></head><body><main><section><h1>Marca antiga</h1></section></main></body></html>';
    const rendered = renderCanonicalSiteHtml(html, "barbearia");
    const visible = rendered.replace(/<style\b[\s\S]*?<\/style>/gi, "");

    expect(rendered).toContain(NX_CANONICAL_MARK);
    expect(rendered).toContain(`id="nexora-layout-organization-v${SITE_ORGANIZATION_VERSION}"`);
    expect(rendered).not.toContain("<!--nx-canonical-->");
    expect(rendered).not.toContain('id="nexora-layout-organization-v42"');
  });

  it("reprocessa a versão canônica v2 que ainda continha organização móvel antiga", () => {
    const html = '<!doctype html><html><head><style id="nexora-layout-organization-v42">.old{max-width:50%;margin-left:auto}</style><!--nx-canonical-v2--></head><body><main><section><h1>Marca</h1></section><section><h2>Como funciona</h2><ol><li><span>1</span><h3>Passo 1</h3><p>Agende pelo WhatsApp</p></li></ol></section></main></body></html>';
    const rendered = renderCanonicalSiteHtml(html, "barbearia");
    const visible = rendered.replace(/<style\b[\s\S]*?<\/style>/gi, "");

    expect(rendered).toContain(NX_CANONICAL_MARK);
    expect(rendered).toContain(`id="nexora-layout-organization-v${SITE_ORGANIZATION_VERSION}"`);
    expect(visible).toContain('data-nx-section-kind="process"');
    expect(rendered).not.toContain("<!--nx-canonical-v2-->");
    expect(rendered).not.toContain(".old{max-width:50%;margin-left:auto}");
  });

  it("não duplica a organização na versão canônica atual", () => {
    const html = "<!doctype html><html><head></head><body><main><section><h1>Marca</h1></section></main></body></html>";
    const once = renderCanonicalSiteHtml(html);
    const twice = renderCanonicalSiteHtml(once);

    expect(twice).toBe(once);
    expect(twice.match(new RegExp(`id="nexora-layout-organization-v${SITE_ORGANIZATION_VERSION}"`, "g"))).toHaveLength(1);
  });
});
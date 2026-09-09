import { describe, expect, it } from "vitest";
import { NX_CANONICAL_MARK, renderCanonicalSiteHtml } from "../site-canonical-render";

describe("render canônico versionado", () => {
  it("atualiza sites marcados pela versão canônica antiga", () => {
    const html = '<!doctype html><html><head><style id="nexora-layout-organization-v42">.old{width:50%}</style><!--nx-canonical--></head><body><main><section><h1>Marca antiga</h1></section></main></body></html>';
    const rendered = renderCanonicalSiteHtml(html, "barbearia");

    expect(rendered).toContain(NX_CANONICAL_MARK);
    expect(rendered).toContain('id="nexora-layout-organization-v44"');
    expect(rendered).not.toContain("<!--nx-canonical-->");
    expect(rendered).not.toContain('id="nexora-layout-organization-v42"');
  });

  it("não duplica a organização na versão canônica atual", () => {
    const html = "<!doctype html><html><head></head><body><main><section><h1>Marca</h1></section></main></body></html>";
    const once = renderCanonicalSiteHtml(html);
    const twice = renderCanonicalSiteHtml(once);

    expect(twice).toBe(once);
    expect(twice.match(/id="nexora-layout-organization-v44"/g)).toHaveLength(1);
  });
});
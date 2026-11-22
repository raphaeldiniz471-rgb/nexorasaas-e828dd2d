import { describe, it, expect } from "vitest";
import { splitProject, zipFiles, crc32 } from "./exporter";
describe("exporter", () => {
  const html = '<html><head><style>.a{color:red}</style><script type="application/json" id="nx-data">{"x":1}</script></head><body><p>oi</p><script>var a=1</script></body></html>';
  it("separa css e js e mantém dados", () => {
    const f = splitProject(html, "X");
    expect(f["styles.css"]).toBe(".a{color:red}");
    expect(f["app.js"]).toBe("var a=1");
    expect(f["index.html"]).toContain('id="nx-data"');
    expect(f["index.html"]).toContain('href="styles.css"');
    expect(f["index.html"]).not.toContain("var a=1");
  });
  it("zip válido com assinatura e crc", () => {
    const z = zipFiles({ "a.txt": "abc" });
    expect([z[0], z[1], z[2], z[3]]).toEqual([0x50, 0x4b, 3, 4]);
    expect(crc32(new TextEncoder().encode("abc"))).toBe(0x352441c2);
  });
});

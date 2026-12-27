import { describe, it, expect } from "vitest";
import { unzipSync } from "fflate";
import { splitProject, zipFiles, crc32 } from "./exporter";
import { compileSoftwarePackage } from "../universal/software";
import { nativeSemanticPlan } from "./semantic-contract";
import { withNativeBusiness } from "./native-business";
import { parseRequirements } from "../structure";
import { compileSemanticApp } from "./visual-compiler";

const prompt = [
  "Crie o Caixa Certo: sistema de vendas.",
  "Vendas (Cliente, Valor: dinheiro, Quantidade: número, Status: Aberto, Pago, Entregue).",
  "Clientes (Nome, Telefone).",
  "A quantidade deve ser maior que zero.",
  "Depois de entregue a venda não pode ser alterada nem excluída.",
].join("\n")

function modularFixture() {
  const plan = withNativeBusiness(nativeSemanticPlan(parseRequirements(prompt), prompt), prompt);
  const html = compileSemanticApp({ plan, prompt, brand: "Caixa Certo" });
  if (!html) throw new Error("Não foi possível compilar o fixture SaaS modular.");
  return { html, packageFiles: compileSoftwarePackage(plan, prompt, "Caixa Certo") };
}

function mutateNxData(html: string, mutate: (data: Record<string, any>) => void) {
  const match = html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/);
  if (!match) throw new Error("Fixture sem nx-data.");
  const data = JSON.parse(match[1]!) as Record<string, any>;
  mutate(data);
  const replacement = '<script type="application/json" id="nx-data">' + JSON.stringify(data) + '</script>';
  return html.replace(match[0], replacement);
}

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

  it("empacota e extrai o ZIP SaaS modular completo com todos os bytes íntegros", () => {
    const { html: source, packageFiles } = modularFixture();
    const files = splitProject(source, "Caixa Certo");
    const archive = zipFiles(files);
    // unzipSync parses the actual generated ZIP archive; this is not a mock of the archive format.
    const extracted = unzipSync(archive);
    const decoder = new TextDecoder();
    const restored = Object.fromEntries(
      Object.entries(extracted).map(([path, bytes]) => [path, decoder.decode(bytes)]),
    );

    expect(Object.keys(restored).sort()).toEqual(Object.keys(files).sort());
    expect(restored["index.html"]).toContain('href="styles.css"');
    expect(restored["index.html"]).toContain('src="app.js"');
    expect(restored["styles.css"]).toBe(files["styles.css"]);
    expect(restored["app.js"]).toBe(files["app.js"]);
    expect(restored["index.html"]).toBe(files["index.html"]);

    for (const [path, expected] of Object.entries(packageFiles)) {
      const archivePath = "software/" + path;
      expect(restored[archivePath], "arquivo ausente ou alterado: " + archivePath).toBe(expected);
      expect(new TextEncoder().encode(restored[archivePath]!).byteLength).toBe(
        new TextEncoder().encode(expected).byteLength,
      );
    }
    expect(Object.keys(restored).some(path => path.startsWith("software/modules/"))).toBe(true);
    expect(restored["software/manifest.json"]).toBe(packageFiles["manifest.json"]);
    expect(restored["software/data/schema.sql"]).toBe(packageFiles["data/schema.sql"]);
  });

  it("não exporta fontes modulares adulterados e recompila somente a partir do contrato", () => {
    const { html: source, packageFiles } = modularFixture();
    const tampered = mutateNxData(source, data => {
      data.softwarePackage = {
        version: "nexora.software.v1",
        files: {
          ...packageFiles,
          "modules/vendas/model.ts": "export const adulterado = true;",
        },
      };
    });
    const exported = splitProject(tampered, "Caixa Certo");

    expect(exported["software/modules/vendas/model.ts"]).toBe(packageFiles["modules/vendas/model.ts"]);
    expect(exported["software/modules/vendas/model.ts"]).not.toContain("adulterado");
    expect(exported["software/manifest.json"]).toBe(packageFiles["manifest.json"]);
  });

  it("rejeita contrato adulterado sem incluir fontes modulares não confiáveis", () => {
    const { html: source } = modularFixture();
    const tampered = mutateNxData(source, data => {
      data.ent[0].slug = "../fora-do-pacote";
    });
    const exported = splitProject(tampered, "Caixa Certo");

    expect(Object.keys(exported).some(path => path.startsWith("software/modules/"))).toBe(false);
    expect(exported["software/NOT_GENERATED.txt"]).toContain("não passou na validação modular");
    expect(exported["index.html"]).toContain('id="nx-data"');
  });
});

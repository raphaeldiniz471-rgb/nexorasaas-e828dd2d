import { describe, expect, it } from "vitest";
import { transform } from "sucrase";
import * as React from "react";
import * as jsx from "react/jsx-runtime";
import { renderToString } from "react-dom/server";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { compileSoftwarePackage } from "./software";
import { linkSoftware, memoryClient, softwareDocument, softwarePublishedDocument, type Transpile } from "./software-runtime";
import { nativeSemanticPlan } from "../saas/semantic-contract";
import { withNativeBusiness } from "../saas/native-business";
import { parseRequirements } from "../structure";
import { compileSemanticApp } from "../saas/visual-compiler";
import { softwareManifest } from "./software";
import { semanticSchema } from "../saas/semantic-contract";

const prompt = `Crie o Caixa Certo: sistema de vendas.\nVendas (Cliente, Valor: dinheiro, Valor do desconto: dinheiro, Quantidade: número, Status: Aberto, Pago, Entregue, Cancelado).\nClientes (Nome, Telefone).\nO valor do desconto não pode ser maior que o valor.\nDepois de entregue a venda não pode ser alterada nem excluída.`;
const files = () => compileSoftwarePackage(withNativeBusiness(nativeSemanticPlan(parseRequirements(prompt), prompt), prompt), prompt, "Caixa Certo");
const transpile: Transpile = (source, path) => transform(source, { transforms: path.endsWith(".tsx") ? ["typescript", "jsx", "imports"] : path.endsWith(".ts") ? ["typescript", "imports"] : ["imports"], jsxRuntime: "automatic", production: true, filePath: path }).code;
const load = (code: string) => { const g = globalThis as Record<string, unknown>; g["__nxReact"] = { react: React, "react/jsx-runtime": jsx }; new Function(code)(); return g["__nxLoad"] as (id: string) => Record<string, unknown>; };

describe("execução dos módulos gerados", () => {
  it("liga o pacote e desenha o módulo React de verdade", () => {
    const linked = linkSoftware(files(), transpile);
    if ("errors" in linked) throw new Error(linked.errors.join("; "));
    const run = load(linked.code);
    const View = run("modules/vendas/View.tsx")["View"] as React.FC<{ client: unknown }>;
    const html = renderToString(React.createElement(View, { client: memoryClient(() => []) }));
    expect(html).toContain("Vendas");
    expect(html).toContain('name="valor_do_desconto"');
  });
  it("aplica as regras do próprio pacote aos registros da execução", async () => {
    const linked = linkSoftware(files(), transpile);
    if ("errors" in linked) throw new Error(linked.errors.join("; "));
    const check = load(linked.code)("rules/check.js")["check"] as Parameters<typeof memoryClient>[0];
    const client = memoryClient(check);
    await expect(client.put("vendas", { id: "a", valor: 100, valor_do_desconto: 150, status: "Aberto" })).rejects.toThrow();
    await client.put("vendas", { id: "a", valor: 100, valor_do_desconto: 10, status: "Entregue" });
    await expect(client.remove("vendas", "a")).rejects.toThrow();
    expect((await client.list("vendas")).rows).toHaveLength(1);
  });
  it("recusa importação fora do pacote e código que não compila", () => {
    const f = files();
    const bad = linkSoftware({ ...f, "modules/vendas/View.tsx": `import x from "https://evil.example/x.js";\nimport fs from "node:fs";\nexport const View = () => [x, fs];` }, transpile);
    expect("errors" in bad && bad.errors).toHaveLength(2);
    const broken = linkSoftware({ ...f, "modules/vendas/View.tsx": "export const View = () => <div>;" }, transpile);
    expect("errors" in broken && broken.errors[0]).toContain("modules/vendas/View.tsx");
    const up = linkSoftware({ ...f, "modules/vendas/View.tsx": `import x from "../../../segredo";\nexport const View = () => x;` }, transpile);
    expect("errors" in up).toBe(true);
  });
  it("reporta módulos com falha e oferece recuperação isolada sem alterar os vizinhos", () => {
    const f = files();
    f["modules/quebrado/View.tsx"] = `export const View = () => { throw new Error("Falha intencional"); };`;
    f["modules/saudavel/View.tsx"] = `export const View = () => <div>Saudável</div>;`;
    const manifest = JSON.parse(f["manifest.json"]) as { modules: { id: string; label: string; view: string }[] };
    manifest.modules = [
      { id: "quebrado", label: "Quebrado", view: "modules/quebrado/View.tsx" },
      { id: "saudavel", label: "Saudável", view: "modules/saudavel/View.tsx" },
    ];
    f["manifest.json"] = JSON.stringify(manifest);
    const linked = linkSoftware(f, transpile);
    if ("errors" in linked) throw new Error(linked.errors.join("; "));
    const run = load(linked.code);
    const healthy = run("modules/saudavel/View.tsx")["View"] as React.FC;
    const broken = run("modules/quebrado/View.tsx")["View"] as React.FC;
    expect(renderToString(React.createElement(healthy))).toContain("Saudável");
    expect(() => renderToString(React.createElement(broken))).toThrow("Falha intencional");
    expect(renderToString(React.createElement(healthy))).toContain("Saudável");
    const doc = softwareDocument(f, transpile, readFileSync("public/nx-react-runtime.js", "utf8"), "abcdef0123456789", "Teste");
    if ("errors" in doc) throw new Error(doc.errors.join("; "));
    expect(doc.html).toContain("failedModules:failed.slice(0,8)");
    expect(doc.html).toContain('failed.indexOf(id)');
    expect(doc.html).toContain('id+": "+(e&&e.message)');
    expect(doc.html).toContain("mounted:mounted||[]");
    expect(doc.html).toContain("modules/quebrado/View.tsx");
    expect(doc.html).toContain("modules/saudavel/View.tsx");
    expect(doc.html).toContain("nx-module-error");
    expect(doc.html).toContain("Tentar recarregar módulo");
    expect(doc.html).toContain('self.setState({e:null})');
    expect(doc.html).toContain('views.map(function(v){return v.id})');
  });
  it("isola falha de inicialização e permite recarregar o módulo sem manter cache parcial", () => {
    const f = files();
    f["modules/falha/View.tsx"] = `if (globalThis.__nxShouldFail) throw new Error("Falha na inicialização"); export const View = () => <div>Recuperado</div>;`;
    const manifest = JSON.parse(f["manifest.json"]!) as { modules: { id: string; label: string; view: string }[] };
    manifest.modules.push({ id: "falha", label: "Falha", view: "modules/falha/View.tsx" });
    f["manifest.json"] = JSON.stringify(manifest);
    const linked = linkSoftware(f, transpile);
    if ("errors" in linked) throw new Error(linked.errors.join("; "));
    const g = globalThis as Record<string, unknown>;
    g["__nxShouldFail"] = true;
    try {
      const run = load(linked.code);
      expect(() => run("modules/falha/View.tsx")).toThrow("Falha na inicialização");
      g["__nxShouldFail"] = false;
      expect(run("modules/falha/View.tsx")["View"]).toBeTypeOf("function");
    } finally {
      delete g["__nxShouldFail"];
    }
    const doc = softwareDocument(f, transpile, readFileSync("public/nx-react-runtime.js", "utf8"), "abcdef0123456789", "Teste");
    if ("errors" in doc) throw new Error(doc.errors.join("; "));
    expect(doc.html).toContain('try{return{id:m.id,label:m.label,audience:m.audience,View:load(m.view).View}}catch(e)');
    expect(doc.html).toContain("function LoadFailure()");
    expect(doc.html).toContain("Tentar recarregar módulo");
    expect(doc.html).toContain('delete C[id]');
  });

  it("mantém módulo compartilhado acessível ao cliente e restringe apenas módulos exclusivos do owner", () => {
    const f = files();
    const manifest = JSON.parse(f["manifest.json"]!) as { screens: { id: string; module: string | null; audience?: string }[] };
    manifest.screens = [
      { id: "vendas_cliente", module: "vendas", audience: "client" },
      { id: "vendas_owner", module: "vendas", audience: "owner" },
      { id: "clientes_owner", module: "clientes", audience: "owner" },
    ];
    f["manifest.json"] = JSON.stringify(manifest);
    const doc = softwareDocument(f, transpile, readFileSync("public/nx-react-runtime.js", "utf8"), "abcdef0123456789", "Caixa Certo");
    if ("errors" in doc) throw new Error(doc.errors.join("; "));
    expect(doc.modules).toContain("vendas");
    expect(doc.ownerModules).not.toContain("vendas");
    expect(doc.ownerModules).toContain("clientes");
  });


  it("aplica timeout de 25s no host publicado e sempre libera busy no finally", () => {
    const doc = softwarePublishedDocument(files(), transpile, "00000000-0000-4000-8000-000000000001", "Caixa Certo");
    if ("errors" in doc) throw new Error(doc.errors.join("; "));
    expect(doc.html).toContain("setTimeout(function(){controller.abort()},25000)");
    expect(doc.html).toContain("signal:controller.signal");
    expect(doc.html).toContain("finally{clearTimeout(timer);busy=false}");
    expect(doc.html).toContain('if(action!=="list")blocked=true');
  });

  it("monta um documento isolado, sem acesso direto à API", () => {
    const doc = softwareDocument(files(), transpile, readFileSync("public/nx-react-runtime.js", "utf8"), "abcdef0123456789", "Caixa </script> Certo");
    if ("errors" in doc) throw new Error(doc.errors.join("; "));
    expect(doc.modules).toEqual(["vendas", "clientes"]);
    expect(doc.html).toContain("default-src 'none'");
    expect(doc.html.match(/<\/script>/g)).toHaveLength(3);
    expect(doc.html).not.toMatch(/<script[^>]+src=/);
    expect("errors" in softwareDocument(files(), transpile, "", "x", "X")).toBe(true);
    mkdirSync("/tmp/browser/f2-run", { recursive: true });
    writeFileSync("/tmp/browser/f2-run/doc.html", doc.html);
  });

  it("reabre o HTML salvo usando data.software, reidrata a sessão no host e mantém credenciais fora do iframe", () => {
    const plan = withNativeBusiness(nativeSemanticPlan(parseRequirements(prompt), prompt), prompt);
    const savedHtml = compileSemanticApp({ plan, prompt, brand: "Caixa Certo" });
    if (!savedHtml) throw new Error("Não foi possível compilar o documento salvo.");
    const dataMatch = savedHtml.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/);
    if (!dataMatch) throw new Error("Documento salvo sem #nx-data.");
    const savedData = JSON.parse(dataMatch[1]!) as Record<string, unknown>;
    const savedSemantic = semanticSchema.safeParse(savedData.semantic);
    if (!savedSemantic.success) throw new Error("Contrato semântico salvo inválido.");
    const expectedManifest = softwareManifest(plan);
    expect(savedData.software).toEqual(expectedManifest);

    // A reabertura recompila o pacote a partir do contrato e usa o manifesto canônico salvo.
    const savedPrompt = [
      ...(savedSemantic.data.business?.requirements.map(requirement => requirement.evidence) ?? []),
      ...savedSemantic.data.screens.flatMap(screen => screen.blocks.map(block => block.evidence ?? "")),
    ].filter(Boolean).join("\\n");
    const rehydratedPlan = {
      requirements: {
        entities: savedData.ent as typeof plan.requirements.entities,
        routes: savedData.routes as typeof plan.requirements.routes,
        dash: (savedData.dash ?? []) as typeof plan.requirements.dash,
        ...(savedData.tables ? { tables: savedData.tables as typeof plan.requirements.tables } : {}),
      },
      semantic: savedSemantic.data,
    };
    const packageFiles = compileSoftwarePackage(rehydratedPlan, savedPrompt, String(savedData.brand ?? "Caixa Certo"));
    expect(JSON.parse(packageFiles["manifest.json"]!)).toEqual(savedData.software);
    const firstOpen = softwarePublishedDocument(packageFiles, transpile, "00000000-0000-4000-8000-000000000001", "Caixa Certo");
    const reloadedDocument = softwarePublishedDocument(packageFiles, transpile, "00000000-0000-4000-8000-000000000001", "Caixa Certo");
    if ("errors" in firstOpen || "errors" in reloadedDocument) throw new Error("Falha ao reidratar o pacote publicado.");
    expect(firstOpen.modules).toEqual(expectedManifest.modules.map(module => module.id));
    expect(reloadedDocument.modules).toEqual(firstOpen.modules);

    // A sessão é recuperada/validada no host após novo documento; o iframe só recebe o papel.
    expect(reloadedDocument.html).toContain("localStorage.getItem(key)");
    expect(reloadedDocument.html).toContain('body:JSON.stringify({a:"me",s:session})');
    expect(reloadedDocument.html).toContain("save(session,d.r)");
    expect(reloadedDocument.html).toContain('frame.srcdoc=childDoc.replace("NX_RUNTIME_SENTINEL"');
    expect(reloadedDocument.html).toContain('kind:"session-role",role:role');
    expect(reloadedDocument.html).toContain('postMessage({nx:nonce,kind:"session-role",role:role},"*")');

    // Extrai o template srcdoc real embutido no host e inspeciona o escopo isolado.
    const childMatch = reloadedDocument.html.match(/childDoc=("(?:\\.|[^"\\])*");/);
    if (!childMatch) throw new Error("Documento publicado sem template isolado do iframe.");
    const childDocument = JSON.parse(childMatch[1]!) as string;
    expect(childDocument).toContain("default-src 'none'");
    expect(childDocument).not.toMatch(/localStorage|app-auth|nx-sess|nx_sess/i);
    expect(childDocument).toContain("createClient");
    expect(childDocument).not.toContain("NX_TEST_SESSION_SECRET_7f3a");
    expect(reloadedDocument.html).not.toContain("NX_TEST_SESSION_SECRET_7f3a");
  });

});

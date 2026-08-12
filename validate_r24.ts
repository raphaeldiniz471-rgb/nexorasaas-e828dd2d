import { composeUI } from "./src/lib/ui-composer.server";

async function testR24() {
  console.log("--- TESTE R24 FINAL VALIDATION ---");

  // Cenário 1: APPLICATION simples
  const appSpec: any = {
    projectIntent: "application",
    entities: [{ name: "Task" }, { name: "Category" }],
    navigation: [
      { label: "Dashboard", route: "/dashboard" },
      { label: "Tasks", route: "/tasks" }
    ],
    blueprint: {
      pages: [
        { slug: "dashboard", title: "Dashboard", type: "dashboard" },
        { slug: "tasks", title: "Tasks", type: "list" }
      ]
    }
  };

  const appResult = composeUI(appSpec as any, "internal");
  const appPages = appResult.blueprint.pages.map((p: any) => p.slug);
  console.log("APPLICATION Pages:", appPages);
  const hasMarketing = appPages.includes("home") || appPages.includes("planos");
  console.log("APPLICATION tem marketing?", hasMarketing ? "SIM (FALHA)" : "NÃO (PASS)");

  // Cenário 2: SAAS real
  const saasSpec: any = {
    projectIntent: "saas",
    entities: [{ name: "User" }],
    navigation: [],
    blueprint: { pages: [] }
  };

  const saasResult = composeUI(saasSpec as any, "saas");
  const saasPages = saasResult.blueprint.pages.map((p: any) => p.slug);
  console.log("SAAS Pages:", saasPages);
  const hasSaasMarketing = saasPages.includes("home") && saasPages.includes("planos");
  console.log("SAAS tem marketing?", hasSaasMarketing ? "SIM (PASS)" : "NÃO (FALHA)");
}

testR24().catch(console.error);

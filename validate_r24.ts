import { composeUI } from "./src/lib/ui-composer.server";

async function testR24() {
  console.log("--- TESTE R24 FINAL VALIDATION ---");

  const meta = {
    origin: "master_document",
    why: "unit_test",
    evidence: ["test"],
    trace: { origin: "unit_test" }
  };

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
        { slug: "dashboard", title: "Dashboard", type: "dashboard", meta },
        { slug: "tasks", title: "Tasks", type: "list", meta }
      ]
    }
  };

  try {
    const appResult = composeUI(appSpec as any, "internal");
    const appPages = appResult.blueprint.pages.map((p: any) => p.slug);
    console.log("APPLICATION Pages:", appPages);
    const hasMarketing = appPages.includes("home") || appPages.includes("planos");
    console.log("APPLICATION tem marketing?", hasMarketing ? "SIM (FALHA)" : "NÃO (PASS)");
  } catch (e: any) {
    console.log("APPLICATION Erro:", e.message);
  }

  // Cenário 2: SAAS real com página de produto
  const saasSpec: any = {
    projectIntent: "saas",
    entities: [{ name: "User" }],
    navigation: [
      { label: "App", route: "/app" }
    ],
    blueprint: { 
      pages: [
        { slug: "app", title: "App", type: "dashboard", meta }
      ] 
    }
  };

  try {
    const saasResult = composeUI(saasSpec as any, "saas");
    const saasPages = saasResult.blueprint.pages.map((p: any) => p.slug);
    console.log("SAAS Pages:", saasPages);
    const hasSaasMarketing = saasPages.includes("home") && saasPages.includes("planos");
    console.log("SAAS tem marketing?", hasSaasMarketing ? "SIM (PASS)" : "NÃO (FALHA)");
  } catch (e: any) {
    console.log("SAAS Erro:", e.message);
  }

  // Cenário 3: APPLICATION com Landing Solicitada
  const appLandingSpec: any = {
    projectIntent: "application",
    entities: [{ name: "Task" }],
    navigation: [
      { label: "Landing", route: "/home" }
    ],
    blueprint: {
      pages: [
        { slug: "home", title: "Landing", type: "landing", meta: { ...meta, origin: "product_reasoning" } },
        { slug: "dashboard", title: "Dashboard", type: "dashboard", meta }
      ]
    }
  };

  try {
    const res = composeUI(appLandingSpec as any, "internal");
    const pages = res.blueprint.pages.map((p: any) => p.slug);
    console.log("APP + LANDING Pages:", pages);
    const hasHome = pages.includes("home");
    console.log("APP + LANDING tem home?", hasHome ? "SIM (PASS)" : "NÃO (FALHA)");
  } catch (e: any) {
    console.log("APP + LANDING Erro:", e.message);
  }
}

testR24().catch(console.error);

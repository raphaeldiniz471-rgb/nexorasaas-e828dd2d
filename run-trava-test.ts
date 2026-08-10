import { testSaasTrava } from "./src/lib/test-saas-trava.server";

async function main() {
  const result = await testSaasTrava();
  if (result.ok) {
    console.log("TESTE PASSOU");
    process.exit(0);
  } else {
    console.error("TESTE FALHOU:", result.error);
    process.exit(1);
  }
}

main();

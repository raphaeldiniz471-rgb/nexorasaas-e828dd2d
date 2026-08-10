
import { regressionTestFitcore } from "./delivery-regression-test.server";

async function main() {
  try {
    const result = await regressionTestFitcore();
    console.log("REGRESSION_RESULT:", JSON.stringify(result, null, 2));
    process.exit(0);
  } catch (e) {
    console.error("REGRESSION_ERROR:", e);
    process.exit(1);
  }
}

main();

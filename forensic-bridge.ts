import { runFitcoreForensicTest } from "./src/lib/fitcore-forensic-test.server.ts";
runFitcoreForensicTest().then(r => console.log("Final:", r)).catch(e => console.error(e));

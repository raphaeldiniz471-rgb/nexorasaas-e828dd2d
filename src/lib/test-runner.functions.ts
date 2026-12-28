import { createServerFn } from "@tanstack/react-start";
import { runP5E2ETest } from "./p5-e2e-test.functions";

export const executeTest = createServerFn({ method: "POST" })
  .handler(async () => {
    return await runP5E2ETest();
  });

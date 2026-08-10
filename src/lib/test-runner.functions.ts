import { createServerFn } from "@tanstack/react-start";
import { runFullE2ETest } from "./e2e-orchestrator.server";

export const executeTest = createServerFn({ method: "POST" })
  .handler(async () => {
    return await runFullE2ETest();
  });

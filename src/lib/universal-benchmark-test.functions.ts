import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { runUniversalBenchmarkInternal } from "./universal-benchmark-test.server";

export const runUniversalBenchmark = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    return runUniversalBenchmarkInternal(context.userId, context);
  });

import { test } from "bun:test";
import { auditRuntimeCacheInvalidation } from "../runtime-cache-invalidation-gate.server";
test("list", () => { console.log(JSON.stringify(auditRuntimeCacheInvalidation().findings, null, 1)); });

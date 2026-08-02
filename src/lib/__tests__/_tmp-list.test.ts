import { test } from "bun:test";
import { auditBusinessRuntimeConsumers } from "@/lib/business-runtime-consumer-audit.server";
test("list", () => { console.log(JSON.stringify(auditBusinessRuntimeConsumers().findings, null, 1)); });

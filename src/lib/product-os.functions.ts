import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { productOS } from "./product-os.server";

export const runProductOSAudit = createServerFn({ method: "POST" })
  .validator((d: { projectId: string }) => z.object({ projectId: z.string() }).parse(d))
  .handler(async ({ data }) => {
    // Usando userId fixo para bypass de middleware em teste de OS ou mockando auth interno
    return await productOS.runFullAudit(data.projectId, "system-os-admin");
  });

export const getOSStatus = createServerFn({ method: "GET" })
  .handler(async () => {
    return await productOS.verifyIntegrity();
  });

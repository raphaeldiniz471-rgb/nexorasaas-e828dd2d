import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { productOS } from "./product-os.server";

export const runProductOSAudit = createServerFn({ method: "POST" })
  .inputValidator((d: { projectId: string }) => z.object({ projectId: z.string() }).parse(d))
  .handler(async ({ data }) => {
    return await productOS.runFullAudit(data.projectId, "system-os-admin");
  });

export const getOSStatus = createServerFn({ method: "GET" })
  .handler(async () => {
    return await productOS.verifyIntegrity();
  });

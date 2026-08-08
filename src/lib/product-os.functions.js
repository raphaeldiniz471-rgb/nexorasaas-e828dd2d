import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { productOS } from "./product-os.server";
export const runProductOSAudit = createServerFn({ method: "POST" })
    .input(z.object({ projectId: z.string() }))
    .handler(async ({ data }) => {
    return await productOS.runFullAudit(data.projectId, "system-os-admin");
});
export const getOSStatus = createServerFn({ method: "GET" })
    .handler(async () => {
    return await productOS.verifyIntegrity();
});

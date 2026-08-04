import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * NEXORA — AI BUILDER FUNCTIONS (Soberania)
 */

export const startProjectPipeline = createServerFn({ method: "POST" })
  .inputValidator((d: any) => d)
  .handler(async () => {
    throw new Error("Pipeline de construção via IA externa desativado.");
  });

export const getProjectStatus = createServerFn({ method: "GET" })
  .inputValidator((d: any) => d)
  .handler(async () => ({ status: "blocked", logs: [] }));

export const checkDiscoveryStatus = createServerFn({ method: "GET" })
  .inputValidator((d: any) => d)
  .handler(async () => ({ complete: false }));

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * NEXORA — BRAIN INFERENCE (Soberania)
 */

export const getInference = createServerFn({ method: "GET" })
  .inputValidator((d: any) => d)
  .handler(async () => {
    throw new Error("Inferência via IA externa desativada.");
  });

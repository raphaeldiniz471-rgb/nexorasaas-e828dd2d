import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * Placeholder para Business Logic - Geração de imagem removida.
 */

export const syncEntityDefs = createServerFn({ method: "POST" })
  .inputValidator((d: any) => d)
  .handler(async () => ({ ok: true }));

export const listRecords = createServerFn({ method: "GET" })
  .inputValidator((d: any) => d)
  .handler(async () => ({ rows: [], total: 0 }));

export const saveRecord = createServerFn({ method: "POST" })
  .inputValidator((d: any) => d)
  .handler(async () => ({ id: "0" }));

export const deleteRecord = createServerFn({ method: "POST" })
  .inputValidator((d: any) => d)
  .handler(async () => ({ ok: true }));

export const computeKpis = createServerFn({ method: "GET" })
  .inputValidator((d: any) => d)
  .handler(async () => ({ kpis: [] }));

export const generateRecordImage = createServerFn({ method: "POST" })
  .inputValidator((d: any) => d)
  .handler(async () => {
    throw new Error("Geração de imagem de IA externa removida conforme política de soberania.");
  });

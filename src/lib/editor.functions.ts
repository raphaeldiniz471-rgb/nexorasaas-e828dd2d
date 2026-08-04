import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * NEXORA — EDITOR FUNCTIONS (DISABLED_EXTERNAL_AI)
 */

export const proposeEdit = createServerFn({ method: "POST" })
  .inputValidator((d: any) => d)
  .handler(async () => {
    throw new Error("Editor inteligente desabilitado: remoção de IAs externas em andamento.");
  });

export const confirmEdit = createServerFn({ method: "POST" })
  .inputValidator((d: any) => d)
  .handler(async () => ({ status: "denied" }));

export const discardEdit = createServerFn({ method: "POST" })
  .inputValidator((d: any) => d)
  .handler(async () => ({ ok: true }));

export const undoEdit = createServerFn({ method: "POST" })
  .inputValidator((d: any) => d)
  .handler(async () => ({ ok: false }));

export const listEditorHistory = createServerFn({ method: "GET" })
  .inputValidator((d: any) => d)
  .handler(async () => ({ snapshots: [], pending: [] }));

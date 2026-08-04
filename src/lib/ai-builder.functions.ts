import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Simulação de retorno de projeto para o builder
export const getProject = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().optional() }).parse(d))
  .handler(async ({ data }) => {
    if (!data.id) return null;
    return {
      id: data.id,
      name: "Novo Projeto",
      category: "site",
      status: "draft"
    };
  });

export const saveVisualEdit = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ projectId: z.string(), edit: z.any() }).parse(d))
  .handler(async () => {
    return { success: true };
  });

export const startProjectPipeline = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ prompt: z.string(), category: z.string().optional() }).parse(d))
  .handler(async ({ data }) => {
    // Pipeline nativo Nexora (stub resiliente)
    console.log("Iniciando pipeline nativo para:", data.prompt);
    return { 
      projectId: "new-project-id",
      status: "queued" 
    };
  });

export const getProjectStatus = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string() }).parse(d))
  .handler(async () => {
    return { status: "completed" };
  });

export const checkDiscoveryStatus = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string() }).parse(d))
  .handler(async () => {
    return { complete: true };
  });

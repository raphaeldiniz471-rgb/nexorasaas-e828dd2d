import { createFileRoute } from "@tanstack/react-router";

const spec = {
  openapi: "3.0.3",
  info: {
    title: "Nexora Creative API",
    version: "1.0.0",
    description: "API pública do Criador de Criativos Nexora. Autenticação via `Authorization: Bearer <API_KEY>` ou header `x-api-key`.",
  },
  servers: [{ url: "https://nexorasaas.lovable.app" }],
  security: [{ bearerAuth: [] }, { apiKeyHeader: [] }],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer" },
      apiKeyHeader: { type: "apiKey", in: "header", name: "x-api-key" },
    },
    schemas: {
      CreativeRequest: {
        type: "object",
        required: ["prompt"],
        properties: {
          prompt: { type: "string" },
          mode: { type: "string", enum: ["photo", "video"] },
          aspect: { type: "string", enum: ["1:1", "9:16", "16:9", "4:5"] },
          duration: { type: "integer", minimum: 5, maximum: 60 },
          frames: { type: "integer", minimum: 1, maximum: 6 },
          niche: { type: "string" }, platform: { type: "string" },
          objective: { type: "string" }, audience: { type: "string" },
          product: { type: "string" }, offer: { type: "string" },
          cta: { type: "string" }, style: { type: "string" },
          quality: { type: "string", enum: ["HD", "FullHD", "2K", "4K", "8K"] },
          voice: { type: "string", enum: ["alloy", "echo", "fable", "onyx", "nova", "shimmer"] },
        },
      },
    },
  },
  paths: {
    "/api/public/v1/creative": {
      post: {
        summary: "Gerar criativo (foto ou vídeo)",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CreativeRequest" } } } },
        responses: { "200": { description: "OK" }, "401": { description: "Chave inválida" }, "402": { description: "Sem créditos" }, "429": { description: "Rate limit" } },
      },
    },
    "/api/public/v1/account": {
      get: { summary: "Consulta plano, limites e créditos da chave", responses: { "200": { description: "OK" } } },
    },
  },
};

export const Route = createFileRoute("/api/public/v1/openapi")({
  server: {
    handlers: {
      GET: async () =>
        new Response(JSON.stringify(spec, null, 2), {
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
          },
        }),
    },
  },
});

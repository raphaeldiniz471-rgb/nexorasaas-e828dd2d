/**
 * Rota administrativa temporária: popula o banco de imagens (Pexels).
 * Protegida por token interno; deve ser removida após o harvest.
 */
import { createFileRoute } from "@tanstack/react-router";
import { harvestMediaBankBatch } from "@/lib/media-bank-harvest.server";


export const Route = createFileRoute("/api/public/media-bank-harvest")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const secret = request.headers.get("x-nexora-secret");
        if (!secret || !process.env.NEXORA_RENDER_SECRET || secret !== process.env.NEXORA_RENDER_SECRET) {
          return new Response("Unauthorized", { status: 401 });
        }
        const niches = (url.searchParams.get("niches") ?? "").split(",").filter(Boolean);
        const target = Number(url.searchParams.get("target") ?? "500");
        if (niches.length === 0 || niches.length > 6) {
          return new Response("niches inválidos", { status: 400 });
        }
        const report = await harvestMediaBankBatch(niches, target);
        return Response.json({ ok: true, report });
      },
    },
  },
});

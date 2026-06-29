import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/site-image")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const path = new URL(request.url).searchParams.get("path") ?? "";
        if (!/^[a-f0-9-]{36}\/[a-z0-9-]+\.(?:png|jpe?g|webp|gif)$/.test(path))
          return new Response("Imagem inválida", { status: 400 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Only serve images that are referenced in a published site spec.
        const { data: allowed } = await supabaseAdmin.rpc(
          "published_site_image_exists" as never,
          { _path: path } as never,
        );
        if (!allowed) {
          return new Response("Imagem não encontrada", { status: 404 });
        }
          return new Response("Imagem não encontrada", { status: 404 });
        }

        const { data, error } = await supabaseAdmin.storage.from("ai-site-images").download(path);
        if (error || !data) return new Response("Imagem não encontrada", { status: 404 });

        return new Response(data, {
          headers: {
            "Content-Type": data.type || "application/octet-stream",
            "Cache-Control": "public, max-age=31536000, immutable",
          },
        });
      },
    },
  },
});

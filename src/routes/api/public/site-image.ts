import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/site-image")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const path = new URL(request.url).searchParams.get("path") ?? "";
        if (!/^[a-f0-9-]{36}\/[a-z0-9-]+\.(?:png|jpe?g|webp|gif)$/.test(path))
          return new Response("Imagem inválida", { status: 400 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Serve imagens publicadas e também imagens já salvas em versões do builder
        // (preview autenticado usa esta rota antes da publicação).
        const { data: allowed } = await supabaseAdmin.rpc(
          "published_site_image_exists" as never,
          { _path: path } as never,
        );
        let versionAllowed = false;
        if (!allowed) {
          const encodedPath = encodeURIComponent(path);
          const { count } = await supabaseAdmin
            .from("ai_builder_versions")
            .select("id", { count: "exact", head: true })
            .or(`html.ilike.%${path}%,html.ilike.%${encodedPath}%`);
          versionAllowed = (count ?? 0) > 0;
        }
        if (!allowed && !versionAllowed) {
          return new Response("Imagem não encontrada", { status: 404 });
        }


        // Versão leve (WebP ~80KB, mesma nitidez em tela); se a otimização falhar, entrega o original.
        const bucket = supabaseAdmin.storage.from("ai-site-images");
        let { data, error } = await bucket.download(path, { transform: { width: 1024, quality: 82 } }).catch(() => ({ data: null, error: true as unknown as Error }));
        if (error || !data || data.size < 200) ({ data, error } = await bucket.download(path));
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

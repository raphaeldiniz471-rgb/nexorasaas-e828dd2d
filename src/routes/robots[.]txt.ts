import { createFileRoute } from "@tanstack/react-router";

/**
 * robots.txt NÃO é mecanismo de segurança (a proteção real é server-side),
 * mas impede indexação de áreas privadas, administrativas e de API.
 */
const BODY = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /admin
Disallow: /central
Disallow: /owner-core
Disallow: /ai-builder
Disallow: /auth
Disallow: /reset-password
Disallow: /saas.
Disallow: /sys.
Disallow: /install

Sitemap: https://mynexora.org/sitemap.xml
`;

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: async () =>
        new Response(BODY, {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        }),
    },
  },
});

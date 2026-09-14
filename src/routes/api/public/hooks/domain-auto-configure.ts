/**
 * Ciclo automático de configuração de domínios (DNS + SSL + vínculo ao site).
 * Chamado por agendador; termina sozinho o que ainda estava propagando.
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/domain-auto-configure")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apikey =
          request.headers.get("apikey") ??
          request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
        const expected = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"];
        if (!apikey || !expected || apikey !== expected) {
          return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });
        }

        const { reconcilePendingDomains } = await import("@/lib/domains/auto-provision.server");
        const results = await reconcilePendingDomains(25);
        return new Response(
          JSON.stringify(
            {
              ok: true,
              processed: results.length,
              active: results.filter((r) => r.status === "active").length,
              results: results.map((r) => ({ domain: r.domain, status: r.status, ssl: r.sslStatus, publicUrl: r.publicUrl })),
            },
            null,
            2,
          ),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});

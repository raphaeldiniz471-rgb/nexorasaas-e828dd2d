import { createFileRoute } from "@tanstack/react-router";
import { generateAcademyDemo } from "@/lib/nexora-engine-v2/academy-demo";

const description = "Aplicativo de musculação gerado pelo motor Nexora: exercícios, cargas, séries, descanso e histórico local.";

export const Route = createFileRoute("/demo/academia")({
  head: () => ({ meta: [
    { title: "Nexora Fit — Aplicativo de academia" },
    { name: "description", content: description },
    { property: "og:title", content: "Nexora Fit — Aplicativo de academia" },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  server: { handlers: { GET: async () => {
    const result = generateAcademyDemo();
    if (!result.ok) return new Response("Aplicativo indisponível", { status: 500 });
    // The demo intentionally has no account service; preserve the native execution unchanged.
    const meta = `<meta name="description" content="${description}"><meta property="og:title" content="Nexora Fit — Aplicativo de academia"><meta property="og:description" content="${description}"><meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image">`;
    return new Response(result.html.replace("</head>", `${meta}<style>#lg{display:none}</style></head>`), {
      headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex", "Cache-Control": "no-store" },
    });
  } } },
});
import { createFileRoute } from "@tanstack/react-router";
import { preparePublishedHtml } from "@/lib/published-site";
import { injectAppAuthMeta, publicApiOrigin } from "@/lib/app-auth";
import { publicErrorResponse } from "@/lib/public-site-errors";
import { nexoraSubdomainUrl, normalizeHostname, classifyHost } from "@/lib/public-site-routing";

export const Route = createFileRoute("/s/$slug")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: site } = await supabaseAdmin
          .from("published_sites")
          .select("spec,project_id,is_published,publication_status,primary_domain,thumbnail_url")
          .eq("slug", params.slug)
          .maybeSingle();
        if (!site) return publicErrorResponse("not-found");

        const status = String((site as { publication_status?: string }).publication_status ?? "published");
        if (site.is_published === false || status === "unpublished" || status === "draft")
          return publicErrorResponse("unpublished");

        // URL canônica: domínio personalizado quando ativo, senão subdomínio Nexora.
        const url = new URL(request.url);
        const hostParam = normalizeHostname(url.searchParams.get("host") ?? "");
        const primary = normalizeHostname((site as { primary_domain?: string | null }).primary_domain ?? "");
        const canonicalHost =
          primary ||
          (hostParam && classifyHost(hostParam).kind !== "app" ? hostParam : "") ||
          normalizeHostname(nexoraSubdomainUrl(params.slug));
        const canonicalOrigin = `https://${canonicalHost}`;

        const spec = site.spec as { kind?: string; html?: string };

        // SYSTEM-FIRST: usa o MESMO renderer React do builder (preview == publicado).
        if (spec.kind === "nexora-system" && site.project_id) {
          return Response.redirect(
            `${publicApiOrigin(request)}/sys/${site.project_id}?pub=${encodeURIComponent(params.slug)}`,
            302,
          );
        }

        if (spec.kind !== "ai-builder" || !spec.html) return publicErrorResponse("unpublished");
        let html = "";
        let modular = false;
        // Pacote React validado é publicado dentro de um frame isolado; o host mantém a sessão fora do frame.
        if (site.project_id && spec.html.includes(`data-compiler="nexora.visual.v1"`)) {
          try {
            const raw = /<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/.exec(spec.html)?.[1] ?? "";
            const data = JSON.parse(raw) as {
              brand?: string; sourcePrompt?: string; ir?: import("@/lib/nexora-engine-v2/ir/schema").UniversalIR; software?: Record<string, string>; semantic?: unknown; tokens?: { primary?: string; mode?: "dark" | "light" };
              ent?: import("@/lib/nexora-engine-v2/structure").Requirements["entities"];
              routes?: import("@/lib/nexora-engine-v2/structure").Requirements["routes"];
              dash?: import("@/lib/nexora-engine-v2/structure").Requirements["dash"];
              tables?: Record<string, string> | null;
            };
            const [{ softwarePublishedDocument }, { compileSoftwarePackage }, { semanticSchema }, { transform }, { buildProjectContract }, { compileGenerativeInterface }, { resolveArtDirection }] = await Promise.all([
              import("@/lib/nexora-engine-v2/universal/software-runtime"),
              import("@/lib/nexora-engine-v2/universal/software"),
              import("@/lib/nexora-engine-v2/saas/semantic-contract"),
              import("sucrase"),
              import("@/lib/nexora-engine-v2/universal/project-contract"),
              import("@/lib/nexora-engine-v2/universal/generative-compiler"),
              import("@/lib/nexora-engine-v2/universal/art-direction"),
            ]);
            const parsed = semanticSchema.safeParse(data.semantic);
            if (!parsed.success || !data.ent || !data.routes) throw new Error("Contrato modular inválido");
            const plan = { semantic: parsed.data, requirements: { entities: data.ent, routes: data.routes, dash: data.dash ?? [], ...(data.tables ? { tables: data.tables } : {}) } };
            const evidence = [
              ...(parsed.data.business?.requirements.map((r) => r.evidence) ?? []),
              ...parsed.data.screens.flatMap((screen) => screen.blocks.map((block) => block.evidence ?? block.text)),
            ].join("\n");
            const saved = data.software;
            const validSaved = !!saved && !!saved["manifest.json"] && !!saved["rules/check.js"] && !!saved["rules/bindings.json"]
              && Object.entries(saved).every(([file, source]) => typeof source === "string" && file.length <= 180 && !file.startsWith("/") && !file.split("/").includes(".."));
            const generativePaths = [
              "ui/AppShell.tsx", "ui/MainInterface.tsx", "ui/PublicShowcase.tsx",
              "ui/BentoDashboard.tsx", "ui/OperationsDrawer.tsx", "styles/generative.css",
            ] as const;
            const presentGenerativePaths = generativePaths.filter((file) => typeof saved?.[file] === "string");
            if (presentGenerativePaths.length > 0 && presentGenerativePaths.length !== generativePaths.length) {
              throw new Error("Pacote generativo publicado está incompleto");
            }
            const generative = data.sourcePrompt && data.ir
              ? compileGenerativeInterface(
                  buildProjectContract({ prompt: data.sourcePrompt, brand: data.brand, ir: data.ir }),
                  resolveArtDirection(buildProjectContract({ prompt: data.sourcePrompt, brand: data.brand, ir: data.ir })),
                )
              : presentGenerativePaths.length === generativePaths.length
                ? Object.fromEntries(generativePaths.map((file) => [file, saved![file]!])) as import("@/lib/nexora-engine-v2/universal/generative-compiler").GenerativeArtifacts
                : undefined;
            const compiled = compileSoftwarePackage(plan, evidence, String(data.brand ?? "Aplicativo"), undefined, generative);
            const savedMatchesContract = validSaved && Object.keys(saved!).length === Object.keys(compiled).length
              && Object.entries(compiled).every(([file, source]) => saved![file] === source);
            const files: Record<string, string> = savedMatchesContract ? saved! : compiled;
            const published = softwarePublishedDocument(
              files,
              (source, file) => transform(source, {
                transforms: file.endsWith(".tsx") ? ["typescript", "jsx", "imports"] : file.endsWith(".ts") ? ["typescript", "imports"] : ["imports"],
                jsxRuntime: "automatic", production: true, filePath: file,
              }).code,
              site.project_id,
              String(data.brand ?? "Aplicativo"),
              data.tokens,
            );
            if (!("errors" in published)) { html = published.html; modular = true; }
          } catch (error) {
            console.error("[modular-publish]", error instanceof Error ? error.message : "failed");
          }
        }
        if (!modular) {
          html = preparePublishedHtml(spec.html, params.slug, canonicalOrigin, site.thumbnail_url);
          if (site.project_id) html = injectAppAuthMeta(html, site.project_id, publicApiOrigin(request));
        }

        // Marca d'água da Nexora — removível apenas por projetos de contas Pro.
        let hideWatermark = false;
        if (site.project_id) {
          const { data: st } = await supabaseAdmin
            .from("project_settings")
            .select("preferences,user_id")
            .eq("project_id", site.project_id)
            .maybeSingle();
          const prefs = (st?.preferences ?? {}) as Record<string, unknown>;
          if (prefs.hide_nexora_watermark && st?.user_id) {
            const { data: prof } = await supabaseAdmin
              .from("profiles")
              .select("plan")
              .eq("id", st.user_id)
              .maybeSingle();
            const plan = String((prof as { plan?: string } | null)?.plan ?? "free").toLowerCase();
            hideWatermark = plan !== "free" && plan !== "trial";
          }
        }
        if (!hideWatermark) {
          const badge =
            '<a href="https://mynexora.org" target="_blank" rel="noopener" style="position:fixed;right:12px;bottom:12px;z-index:2147483000;display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:999px;background:rgba(9,9,11,.82);color:#fafafa;font:500 12px/1 system-ui,sans-serif;text-decoration:none;box-shadow:0 6px 18px rgba(0,0,0,.25)">Feito com Nexora</a>';
          html = html.includes("</body>") ? html.replace("</body>", `${badge}</body>`) : html + badge;
        }
        return new Response(html, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=86400",
            "Content-Security-Policy": modular
              ? "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src https: data: blob:; connect-src 'self'; frame-src 'self' about:; form-action 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'self'"
              : "default-src 'self' https: data: blob:; script-src 'unsafe-inline' https://cdn.tailwindcss.com https:; style-src 'unsafe-inline' https:; img-src 'self' https: data: blob:; font-src https: data:; connect-src 'self' https:; frame-src https:; base-uri 'none'; object-src 'none'; frame-ancestors 'self'",
            "Referrer-Policy": modular ? "no-referrer" : "strict-origin-when-cross-origin",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});

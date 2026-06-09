import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Nexora — Plataforma SaaS de Gestão, Finanças e IA" },
      { name: "description", content: "Nexora é o sistema operacional do seu negócio: gestão de projetos, finanças com IA, agendamentos, cursos e automação em uma plataforma premium." },
      { name: "author", content: "Nexora" },
      { property: "og:title", content: "Nexora — Plataforma SaaS para Negócios Digitais" },
      { property: "og:description", content: "Gestão completa de finanças, projetos, cursos e IA em um só lugar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Nexora — Plataforma SaaS para Negócios Digitais" },
      { name: "twitter:description", content: "Gestão completa de finanças, projetos, cursos e IA em um só lugar." },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function getSubdomainSlug(): string | null {
  if (typeof window === "undefined") return null;
  const host = window.location.hostname.toLowerCase();
  const parts = host.split(".");
  // nexora.app (2 parts) → apex, sem subdomínio
  if (host === "nexora.app" || host === "www.nexora.app") return null;
  if (parts.length >= 3 && parts.slice(-2).join(".") === "nexora.app") {
    const sub = parts.slice(0, -2).join(".");
    if (sub && sub !== "www" && sub !== "app") return sub;
  }
  return null;
}

function SubdomainSite({ slug }: { slug: string }) {
  const [state, setState] = (require("react") as typeof import("react")).useState<{ loading: boolean; spec: unknown | null }>({ loading: true, spec: null });
  const React = require("react") as typeof import("react");
  React.useEffect(() => {
    import("@/integrations/supabase/client").then(({ supabase }) => {
      supabase.from("published_sites").select("spec").eq("slug", slug).maybeSingle()
        .then(({ data }) => setState({ loading: false, spec: data?.spec ?? null }));
    });
  }, [slug]);
  if (state.loading) {
    return <div className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">Carregando…</div>;
  }
  if (!state.spec) {
    return (
      <div className="grid min-h-screen place-items-center bg-background text-foreground">
        <div className="text-center">
          <h1 className="text-2xl font-semibold">Site não encontrado</h1>
          <p className="mt-2 text-sm text-muted-foreground">Este endereço não corresponde a nenhum site publicado.</p>
        </div>
      </div>
    );
  }
  const { SitePreview } = require("@/components/SitePreview") as typeof import("@/components/SitePreview");
  return <SitePreview spec={state.spec as Parameters<typeof SitePreview>[0]["spec"]} showNexoraBadge />;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const slug = getSubdomainSlug();

  if (slug) {
    return (
      <QueryClientProvider client={queryClient}>
        <SubdomainSite slug={slug} />
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
    </QueryClientProvider>
  );
}

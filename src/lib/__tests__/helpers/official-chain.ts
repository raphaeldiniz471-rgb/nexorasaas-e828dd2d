import type { FrontendManifest } from "../../frontend-engine.server";

/**
 * Fixture de teste: FrontendManifest mínimo pertencente à cadeia oficial
 * (Documento Mestre → Product Reasoning → Business Runtime → Frontend Manifest).
 * Usado por testes que precisam de camada PRODUCT materializada sem
 * depender de páginas hardcoded (removidas da arquitetura).
 */
export function officialFrontendManifest(routes: string[]): FrontendManifest {
  return {
    navigation: {
      sidebar: {
        admin: routes.map((r) => ({
          label: r.replace(/^\/+/, "").replace(/[-/]/g, " ") || "Módulo",
          route: r.startsWith("/") ? r : `/${r}`,
          origin: r.replace(/^\/+/, ""),
        })),
      },
      topbar: { profileMenu: [] },
    },
    dashboards: [],
  } as unknown as FrontendManifest;
}

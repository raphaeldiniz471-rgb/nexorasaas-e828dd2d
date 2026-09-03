/**
 * NEXORA — CHECAGENS REAIS DOS MÓDULOS DE ENTREGA.
 *
 * Cobre os módulos que antes só existiam na animação de progresso:
 * Responsividade, SEO, Performance e Segurança. Cada checagem lê os
 * ARTEFATOS REAIS gerados (arquivos + SQL) — nada é declarado sem evidência.
 */

export type ModuleCheck = {
  id: "responsiveness" | "seo" | "performance" | "security";
  ok: boolean;
  notes: string[];
};

type File = { path: string; content: string };

const isPage = (f: File) => /\.(tsx|jsx)$/.test(f.path);

/** Responsividade: páginas precisam de breakpoints reais (sm:/md:/lg:) ou grid fluido. */
function checkResponsiveness(files: File[]): ModuleCheck {
  const pages = files.filter(isPage);
  if (!pages.length) return { id: "responsiveness", ok: false, notes: ["sem páginas geradas"] };
  // Projetos com CSS próprio: breakpoints reais vivem no stylesheet emitido.
  const cssResponsive = files.some((f) => /\.css$/.test(f.path) && /@media[^{]*\((min|max)-width/.test(f.content));
  if (cssResponsive) return { id: "responsiveness", ok: true, notes: [`${pages.length} página(s) com CSS responsivo real`] };
  const bad = pages.filter((f) => !/(sm:|md:|lg:|xl:|grid-cols-|flex-col)/.test(f.content));
  return {
    id: "responsiveness",
    ok: bad.length === 0,
    notes: bad.length ? [`sem breakpoints: ${bad.slice(0, 5).map((f) => f.path).join(", ")}`] : [`${pages.length} página(s) responsiva(s)`],
  };
}

/** SEO: título/descrição por rota por rota (head()) e um único H1 por página. */
function checkSeo(files: File[]): ModuleCheck {
  const routes = files.filter(
    (f) => (f.path.includes("/routes/") || f.path.includes("/pages/")) && isPage(f) && !f.path.includes("__root"),
  );
  if (!routes.length) return { id: "seo", ok: false, notes: ["sem rotas geradas"] };
  // Aplicativos SPA declaram título por página no PageSpec; sites usam head().
  const noHead = routes.filter((f) => !/head\s*:\s*\(/.test(f.content) && !/"title":\s*"[^"]+"/.test(f.content));
  const multiH1 = routes.filter((f) => (f.content.match(/<h1/g) ?? []).length > 1);
  const notes: string[] = [];
  if (noHead.length) notes.push(`sem head(): ${noHead.slice(0, 5).map((f) => f.path).join(", ")}`);
  if (multiH1.length) notes.push(`H1 duplicado: ${multiH1.slice(0, 5).map((f) => f.path).join(", ")}`);
  return { id: "seo", ok: notes.length === 0, notes: notes.length ? notes : [`${routes.length} rota(s) com metadados`] };
}

/** Performance: nenhum arquivo gigante e imagens com lazy loading. */
function checkPerformance(files: File[]): ModuleCheck {
  const heavy = files.filter((f) => f.content.length > 120_000);
  const eagerImgs = files.filter((f) => /<img\b/.test(f.content) && !/loading=["']lazy["']/.test(f.content));
  const notes: string[] = [];
  if (heavy.length) notes.push(`arquivo(s) acima de 120KB: ${heavy.map((f) => f.path).join(", ")}`);
  if (eagerImgs.length) notes.push(`imagens sem lazy: ${eagerImgs.slice(0, 5).map((f) => f.path).join(", ")}`);
  return { id: "performance", ok: notes.length === 0, notes: notes.length ? notes : [`${files.length} arquivo(s) dentro do orçamento`] };
}

/** Segurança: toda tabela do plano precisa de RLS habilitada, política e grants. */
type TablePlan = { table: string; rls?: { enabled?: boolean; using?: string }; grants?: string[] };

function checkSecurity(tables: TablePlan[]): ModuleCheck {
  if (!tables.length) return { id: "security", ok: true, notes: ["nenhuma tabela criada"] };
  const missing = tables.filter((t) => !t.rls?.enabled || !t.rls?.using || !(t.grants?.length));
  return {
    id: "security",
    ok: missing.length === 0,
    notes: missing.length
      ? [`sem RLS/policy/grant completos: ${missing.map((t) => t.table).join(", ")}`]
      : [`${tables.length} tabela(s) protegida(s)`],
  };
}

export function runApplicationModuleChecks(input: { files: File[]; tables?: TablePlan[] }): ModuleCheck[] {
  return [
    checkResponsiveness(input.files),
    checkSeo(input.files),
    checkPerformance(input.files),
    checkSecurity(input.tables ?? []),
  ];
}

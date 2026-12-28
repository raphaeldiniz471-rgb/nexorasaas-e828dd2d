/**
 * NEXORA — APPLICATION CONTEXT RULES (server-only).
 *
 * Transforma o contexto oficial de aplicativos (mem/knowledge/application-builder-context.md)
 * em regras VERIFICÁVEIS sobre a UI e o código emitido. Antes o contexto era só
 * memória: nenhuma regra bloqueava a entrega. Aqui cada regra é auditada.
 *
 * Regras auditadas:
 *  - aplicativo abre em tela funcional (nunca landing/boas-vindas não pedidas);
 *  - sem onboarding/tour decorativo não solicitado;
 *  - navegação principal enxuta (3 a 6 destinos);
 *  - autenticação objetiva (login/criar conta, sem telas extras de marketing);
 *  - toda tela funcional declara loading/empty/error/ready;
 *  - código emitido é responsivo e dá feedback visual em mutações.
 */

export type ContextRule = { id: string; ok: boolean; notes: string[] };
export type ContextRulesReport = { ok: boolean; rules: ContextRule[]; errors: string[] };

type ScreenLike = {
  route?: string;
  kind?: string;
  title?: string;
  role?: string;
  states?: string[];
};
type FileLike = { path: string; content: string };

const DECORATIVE = /(welcome|bem-vindo|boas-vindas|onboarding|tour|splash|intro)/i;
const AUTH_ROUTES = /^\/(login|signup|recover-password|reset-password|logout)$/;

export function auditApplicationContext(input: {
  screens: ScreenLike[];
  navigation?: Array<{ route?: string }>;
  files?: FileLike[];
  presentationRequested?: boolean;
}): ContextRulesReport {
  const screens = input.screens ?? [];
  const files = input.files ?? [];
  const rules: ContextRule[] = [];
  const add = (id: string, notes: string[]) => rules.push({ id, ok: notes.length === 0, notes: notes.slice(0, 8) });

  // 1. Raiz funcional.
  const root = screens.find((s) => s.route === "/");
  const rootNotes: string[] = [];
  if (!root) rootNotes.push("nenhuma tela na rota raiz (/)");
  else if (root.kind === "landing" && !input.presentationRequested) {
    rootNotes.push("rota raiz é landing sem o usuário ter pedido página de apresentação");
  }
  add("APP_ROOT_IS_FUNCTIONAL", rootNotes);

  // 2. Landing/decorativas não solicitadas.
  const unsolicited = input.presentationRequested
    ? []
    : screens
        .filter((s) => s.kind === "landing")
        .map((s) => `tela de apresentação não solicitada: ${s.route ?? s.title ?? "?"}`);
  add("APP_NO_UNSOLICITED_LANDING", unsolicited);

  // 3. Onboarding/tour decorativo.
  add(
    "APP_NO_DECORATIVE_SCREENS",
    screens
      .filter((s) => DECORATIVE.test(`${s.route ?? ""} ${s.title ?? ""}`))
      .map((s) => `tela decorativa: ${s.route ?? s.title}`),
  );

  // 4. Navegação principal de 3 a 6 destinos.
  const nav = (input.navigation ?? []).filter((n) => n?.route && !AUTH_ROUTES.test(n.route));
  const navNotes: string[] = [];
  if (nav.length < 3) navNotes.push(`navegação com ${nav.length} destino(s); mínimo 3`);
  if (nav.length > 6) navNotes.push(`navegação com ${nav.length} destinos; máximo 6`);
  add("APP_NAVIGATION_SCOPE", navNotes);

  // 5. Autenticação objetiva.
  const authScreens = screens.filter((s) => s.route && AUTH_ROUTES.test(s.route));
  const authNotes: string[] = [];
  if (!authScreens.some((s) => s.route === "/login")) authNotes.push("sem tela de login");
  if (!authScreens.some((s) => s.route === "/signup")) authNotes.push("sem tela de criação de conta");
  if (authScreens.length > 4) authNotes.push(`fluxo de auth inflado (${authScreens.length} telas)`);
  add("APP_AUTH_OBJECTIVE", authNotes);

  // 6. Estados obrigatórios nas telas funcionais.
  const required = ["loading", "empty", "error", "ready"];
  add(
    "APP_SCREEN_STATES",
    screens
      .filter((s) => s.route && !AUTH_ROUTES.test(s.route) && s.kind !== "landing")
      .filter((s) => required.some((r) => !(s.states ?? []).includes(r)))
      .map((s) => `${s.route}: estados incompletos (${(s.states ?? []).join(",") || "nenhum"})`),
  );

  // 7. Responsividade real no código emitido (Tailwind OU CSS com media query).
  if (files.length) {
    const client = files.filter((f) => f.path.startsWith("src/") && f.path.endsWith(".tsx"));
    const styles = files.filter((f) => /\.css$/.test(f.path));
    const responsive =
      client.some((f) => /\b(sm:|md:|lg:|grid-cols-|flex-col)/.test(f.content)) ||
      styles.some((f) => /@media/.test(f.content));
    add(
      "APP_RESPONSIVE_CODE",
      client.length && !responsive ? ["nenhum arquivo de tela com layout responsivo"] : [],
    );

    // 8. Feedback visual em mutações.
    const mutating = client.filter((f) => /(onSubmit|useMutation|await\s+(create|update|remove|delete))/i.test(f.content));
    const withFeedback = mutating.filter((f) =>
      /(toast|alert|set\w*Error|isPending|isLoading|aria-live|StateBanner|nx-error|saving|salvando)/i.test(f.content),
    );
    add(
      "APP_MUTATION_FEEDBACK",
      mutating.length && withFeedback.length === 0 ? ["mutações sem nenhum feedback visual ao usuário"] : [],
    );
  }


  const errors = rules.filter((r) => !r.ok).map((r) => `${r.id}: ${r.notes.join(" | ")}`);
  return { ok: errors.length === 0, rules, errors };
}

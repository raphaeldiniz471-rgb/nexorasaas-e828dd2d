/**
 * NEXORA — INTENÇÕES DE ALTO NÍVEL (Edit Engine V52).
 *
 * "deixa mais premium", "mais moderno", "melhore a conversão",
 * "arruma o celular", "deixa mais rápido" — objetivos, não propriedades.
 * Cada objetivo vira um conjunto determinístico de melhorias reais de
 * hierarquia, espaçamento, tipografia, contraste e responsividade.
 */

export type HighLevelGoal =
  | "premium"
  | "modern"
  | "conversion"
  | "mobile_fix"
  | "performance"
  | "cleanup";

const deburr = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const RULES: Array<[RegExp, HighLevelGoal]> = [
  [/\b(premium|sofistic\w*|luxo|luxuos\w*|elegante|refinad\w*|caro|alto padrao|empresa grande)\b/, "premium"],
  [/\b(modern\w*|mais atual|clean|minimalista|mais bonit\w*|estilos\w*)\b/, "modern"],
  [/\b(convers\w*|vender mais|vende mais|mais clientes|mais agendament\w*|persuasiv\w*)\b/, "conversion"],
  [/\b(arrum\w* o (celular|mobile)|corrig\w* o (celular|mobile)|celular (ta|esta) (ruim|quebrad\w*|estranho)|responsiv\w*|quebrad\w* no celular|desalinhad\w*)\b/, "mobile_fix"],
  [/\b(mais rapid\w*|velocidade|carregamento|otimiz\w* (as )?imagens|performance|mais leve)\b/, "performance"],
  [/\b(mais limp\w*|menos poluid\w*|remova? as animacoes|simplific\w*|mais respiro)\b/, "cleanup"],
];

export function detectHighLevelGoal(text: string): HighLevelGoal | null {
  const f = deburr(text);
  for (const [re, goal] of RULES) if (re.test(f)) return goal;
  return null;
}

export const GOAL_LABEL: Record<HighLevelGoal, string> = {
  premium: "Acabamento premium aplicado (hierarquia, respiro e tipografia mais nobres)",
  modern: "Visual modernizado (cantos, sombras e espaçamento contemporâneos)",
  conversion: "Ajustes de conversão aplicados (destaque de chamadas e leitura)",
  mobile_fix: "Experiência no celular corrigida (quebras, overflow e toque)",
  performance: "Carregamento otimizado (imagens sob demanda e menos peso visual)",
  cleanup: "Visual simplificado (menos ruído, mais respiro)",
};

/** CSS determinístico de cada objetivo — sem inventar conteúdo. */
export function goalCss(goal: HighLevelGoal): string {
  switch (goal) {
    case "premium":
      return [
        "section{padding-top:96px !important;padding-bottom:96px !important;}",
        "h1{letter-spacing:-.02em !important;line-height:1.05 !important;}",
        "h2{letter-spacing:-.015em !important;line-height:1.12 !important;}",
        "h1,h2,h3{font-weight:700 !important;}",
        "p{line-height:1.75 !important;}",
        "img{border-radius:18px !important;}",
        ".card,[class*=card]{border-radius:18px !important;box-shadow:0 18px 48px rgba(0,0,0,.14) !important;}",
        "button,.btn,a[class*=btn]{border-radius:999px !important;padding:14px 30px !important;letter-spacing:.02em !important;}",
      ].join("");
    case "modern":
      return [
        "section{padding-top:80px !important;padding-bottom:80px !important;}",
        "img,.card,[class*=card]{border-radius:16px !important;}",
        ".card,[class*=card]{box-shadow:0 10px 30px rgba(0,0,0,.10) !important;}",
        "button,.btn,a[class*=btn]{border-radius:12px !important;transition:transform .18s ease !important;}",
        "button:hover,.btn:hover,a[class*=btn]:hover{transform:translateY(-2px) !important;}",
        "h1,h2{line-height:1.1 !important;}",
      ].join("");
    case "conversion":
      return [
        "button,.btn,a[class*=btn]{font-weight:700 !important;padding:16px 32px !important;font-size:1.05em !important;box-shadow:0 12px 28px rgba(0,0,0,.18) !important;}",
        "h1{font-size:clamp(2rem,5.5vw,3.6rem) !important;line-height:1.06 !important;}",
        "h2{font-size:clamp(1.5rem,3.6vw,2.4rem) !important;}",
        "p{max-width:68ch !important;line-height:1.7 !important;}",
        "@media (max-width:640px){button,.btn,a[class*=btn]{width:100% !important;text-align:center !important;}}",
      ].join("");
    case "mobile_fix":
      return [
        "@media (max-width:640px){",
        "html,body{overflow-x:hidden !important;}",
        "img,video,iframe,table{max-width:100% !important;height:auto !important;}",
        "section{padding-left:18px !important;padding-right:18px !important;padding-top:48px !important;padding-bottom:48px !important;}",
        "h1{font-size:clamp(1.8rem,8vw,2.4rem) !important;line-height:1.15 !important;word-break:break-word !important;}",
        "h2{font-size:clamp(1.4rem,6.5vw,2rem) !important;}",
        "p,li{font-size:1rem !important;line-height:1.65 !important;}",
        "[class*=grid],[style*=grid-template-columns]{grid-template-columns:1fr !important;}",
        "[style*=display:flex],[class*=flex]{flex-wrap:wrap !important;}",
        "button,.btn,a[class*=btn]{min-height:48px !important;width:100% !important;}",
        "}",
      ].join("");
    case "performance":
      return [
        "img{content-visibility:auto !important;}",
        "*{animation-duration:.001s !important;}",
      ].join("");
    case "cleanup":
      return [
        "*{animation:none !important;transition:none !important;}",
        "section{padding-top:72px !important;padding-bottom:72px !important;}",
        ".card,[class*=card]{box-shadow:0 6px 18px rgba(0,0,0,.06) !important;}",
      ].join("");
  }
}

/** Melhorias em HTML (não-CSS) associadas ao objetivo. */
export function goalHtmlHints(goal: HighLevelGoal): { lazyImages: boolean } {
  return { lazyImages: goal === "performance" };
}

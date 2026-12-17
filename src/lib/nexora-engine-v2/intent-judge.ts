/** Juiz único de intenção (puro): tipo do app só com sinais combinados — palavra solta nunca decide. */
export type JudgedKind = "delivery" | "media" | "routine" | null;
const FOOD = /\b(card[aá]pio|lanchonete|hamburgueria|pizzaria|restaurante|a[cç]aiteria|marmitaria|sushi|doceria)\b/i;
const PERSONAL = /\b(dieta|nutri[cç][aã]o|nutricional|calorias|macros?|jejum|receitas?|biohacking|refei[cç][oõ]es\s+do\s+dia|roteiro)\b/i;
const COMMERCE = /R\$\s*\d|\b(taxa\s+de\s+entrega|frete|motoboy|entregador|sacola|carrinho|fazer\s+pedidos?)\b/i;
const PLAY = /\b(?:aplicativo|app|plataforma)\s+(?:de|para)\s+(?:streaming\s+de\s+|ouvir\s+|assistir\s+|tocar\s+)?(?:m[uú]sicas?|podcasts?|faixas|epis[oó]dios|filmes|r[aá]dio)\b|\b(ouvir|assistir)\s+(m[uú]sicas?|podcasts?|filmes|epis[oó]dios)\b|\b(spotify|netflix)\b|\b(faixas|epis[oó]dios)\s*:/i;
const ROUTINE = /\b(rotinas?|h[aá]bitos?|treinos?|exerc[ií]cios?|checklist|tarefas?|hidrata[cç][aã]o|di[aá]rio|medita[cç][aã]o|dieta|estudos?|reabilita[cç][aã]o|fisioterapia|sono|skincare)\b/i;

export function isDeliveryIntent(p: string): boolean {
  if (/\b(delivery|pedidos?\s+de\s+comida)\b/i.test(p)) return true;
  return FOOD.test(p) && COMMERCE.test(p) && !PERSONAL.test(p);
}
/** Mídia só com pedido de ouvir/assistir conteúdo — "player", "série", "videoaulas", "streaming" soltos não valem. */
export const isMediaIntent = (p: string): boolean => PLAY.test(p);
export const isRoutineAsk = (p: string): boolean => ROUTINE.test(p);
export function judgeIntent(p: string): JudgedKind {
  if (isMediaIntent(p)) return "media";
  if (isDeliveryIntent(p)) return "delivery";
  if (isRoutineAsk(p)) return "routine";
  return null;
}

/** "Aplicativo" que cita CRM/assinatura: o pedido inteiro decide. Sinais de operação de empresa (equipe, funil, permissões, cadastros declarados) pesam para sistema; sinais de uso próprio no celular pesam para aplicativo. Empate fica com sistema só quando CRM é citado. */
const SAAS_CTX = /\b(crm|equipes?|empresas?|funcion[aá]rios?|vendedores|colaboradores|multi-?(?:empresas?|usu[aá]rios?|tenant)|assinantes|sistema\s+de\s+gest[aã]o|plataforma|painel\s+administrativo|funil|pipeline|leads?|permiss[oõ]es|n[ií]veis\s+de\s+acesso)\b/gi;
const APP_CTX = /\b(celular|smartphone|mobile|pwa|pessoal|pessoais|para\s+mim|uso\s+pr[oó]prio|minha\s+rotina|meu\s+dia|abas?|notifica[cç][oõ]es|offline|h[aá]bitos?)\b/gi;
const signals = (p: string, re: RegExp): number => new Set([...p.matchAll(re)].map((m) => (m[0] ?? "").toLowerCase())).size;
export function appOrSystem(p: string): "app" | "system" {
  const declared = (p.match(/[A-Za-zÀ-ú][\wÀ-ú ]{2,40}\s*\([^()\n]*,[^()\n]*\)/g) ?? []).length >= 2 ? 2 : 0;
  return signals(p, APP_CTX) > signals(p, SAAS_CTX) + declared ? "app" : "system";
}

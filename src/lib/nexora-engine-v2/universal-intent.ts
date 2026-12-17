/**
 * Leitor único de intenção (puro): lê o pedido UMA vez e devolve todos os sinais e a faixa do motor.
 * O motor (`index.ts`) e o servidor do Criador consultam só este veredito — nenhum deles reclassifica por conta própria.
 * Os detectores continuam nos módulos de origem; aqui fica apenas a ordem de precedência.
 */
import { detectAppKind, type AppKind } from "./apps";
import { isSiteIntent, isFreeSite } from "./site/free";
import { isShowcaseSite } from "./site/showcase";
import { hasSovereignTabs } from "./prompt-tabs";
import { isAppIntent, isModularAppPrompt } from "./app-modular";
import { isChameleonPrompt } from "./chameleon";
import { isBookingPrompt } from "./booking";
import { isApplicationPrompt } from "./app-blueprint";

export type Lane = "site" | "booking" | "delivery" | "chameleon-tabs" | "tabs" | "modular" | "chameleon" | "screens" | AppKind;
export type Intent = {
  /** Molde dedicado (loja, SaaS, marketplace, mídia) ou null. */
  kind: AppKind | null;
  /** O pedido abre pedindo um site. */
  site: boolean;
  freeSite: boolean;
  showcaseSite: boolean;
  /** O pedido cita aplicativo/app (ou sistema com telas de uso). */
  app: boolean;
  /** Abas escritas pelo dono, como lidas no texto. */
  tabsDeclared: boolean;
  /** Abas do dono mandam (nunca dentro de um site). */
  tabs: boolean;
  chameleon: boolean;
  modular: boolean;
  /** Agenda lida pelo texto; a leitura da IA no servidor ainda pode confirmar ou negar. */
  booking: boolean;
  /** Aplicativo de delivery por planta; só vale se a planta trouxer itens. */
  delivery: boolean;
  /** App de telas montado do próprio texto. */
  screens: boolean;
  /** Faixa do Criador (inclui agenda e delivery, decididos antes do motor). */
  lane: Lane;
  /** Faixa do motor sozinho, sem a ficha do Arquiteto. */
  engineLane: Lane;
};

export function readIntent(prompt: string): Intent {
  const p = String(prompt ?? "");
  const kind = detectAppKind(p), site = isSiteIntent(p), freeSite = isFreeSite(p), showcaseSite = isShowcaseSite(p);
  const app = isAppIntent(p), tabsDeclared = hasSovereignTabs(p), chameleon = isChameleonPrompt(p), modular = isModularAppPrompt(p);
  const saas = kind === "saas", inSite = showcaseSite || freeSite;
  const tabs = !inSite && tabsDeclared;
  const booking = !inSite && !tabsDeclared && isBookingPrompt(p);
  const delivery = !saas && !tabsDeclared && isApplicationPrompt(p);
  const screens = !tabs && !kind && !modular && !booking && app;
  const engineLane: Lane = site ? "site"
    : !saas && app && tabsDeclared && !kind && chameleon ? "chameleon-tabs"
    : !saas && app && tabsDeclared ? "tabs"
    : !saas && modular ? "modular"
    : !kind && app && chameleon ? "chameleon"
    : !kind && app ? "screens"
    : kind ?? "site";
  const lane: Lane = booking && !saas ? "booking" : delivery ? "delivery" : engineLane;
  return { kind, site, freeSite, showcaseSite, app, tabsDeclared, tabs, chameleon, modular, booking, delivery, screens, lane, engineLane };
}

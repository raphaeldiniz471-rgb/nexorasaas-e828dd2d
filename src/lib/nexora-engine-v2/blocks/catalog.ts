/** Biblioteca de peças (puro): cada peça tem formas fechadas. A IA escolhe; o núcleo só monta o que existe aqui. */
export const BLOCKS = {
  hero: ["photo", "split", "text"],
  kpi: ["row", "grid"],
  chart: ["ring", "bars", "line"],
  cards: ["big", "side", "compact"],
  carousel: ["photo", "chip"],
  grid: ["photo", "tile"],
  timeline: ["day", "flat", "rich"],
  checklist: ["round", "square"],
  ledger: ["flat", "grouped"],
  workout: ["gif", "list"],
  tool: ["inline", "panel"],
  empty: ["soft"],
  form: ["sheet"],
  profile: ["card", "stats"],
  agenda: ["week", "list"],
  streak: ["week", "flame"],
  highlight: ["latest", "top"],
  shop: ["list"],
  hydro: ["bottle", "glass"],
  rings: ["triple", "single"],
  days: ["strip"],
  composite: ["macros", "budget", "stats"],
  split: ["tool-pair", "kpi-pair"],
  meter: ["arc", "ruler", "dial", "spark", "zen", "pill", "battery", "bento"],
} as const;
export type BlockType = keyof typeof BLOCKS;
export type Block = { type: BlockType; variant: string; source?: string; meter?: import("./synthesis").Meter; goals?: Goal[]; goal?: number };
/** Meta do card composto: rótulo, alvo positivo e unidade escritos (a primeira é a meta principal). */
export type Goal = { label: string; target: number; unit: string };
export type ScreenPlan = { tab: string; goal: string; blocks: Block[] };
export type AppPlan = { intent: string; answers: { pain: string; best: string; useful: string }; screens: ScreenPlan[] };
export const BLOCK_TYPES = Object.keys(BLOCKS) as BlockType[];
export const isBlock = (t: unknown): t is BlockType => typeof t === "string" && t in BLOCKS;
export const variantOf = (t: BlockType, v: unknown): string => ((BLOCKS[t] as readonly string[]).includes(String(v)) ? String(v) : BLOCKS[t][0]);

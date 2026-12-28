/**
 * NEXORA — CATÁLOGO UNIVERSAL DE COMANDOS (Edit Engine V53).
 *
 * Banco de possibilidades do editor: cada entrada reconhece uma família de
 * pedidos em linguagem natural e devolve as declarações CSS/operação
 * correspondentes. É consultado como última camada determinística, antes de
 * qualquer IA — assim o editor nunca responde "comando não suportado".
 */

import type { ChangeOpName } from "./change-engine.server";

export type CatalogHit = {
  op: ChangeOpName;
  /** declarações CSS quando a operação é visual */
  decls?: string;
  property?: string;
  new_value?: string;
  label: string;
};

type Entry = { re: RegExp; hit: (flat: string) => CatalogHit };

const style = (decls: string, label: string): CatalogHit => ({ op: "SET_STYLE", decls, label });

/** Ordem importa: o primeiro padrão que casar vence. */
export const COMMAND_CATALOG: Entry[] = [
  /* ---------- respiro, densidade e ritmo ---------- */
  { re: /\bmais respir\w*|mais ar\b|menos apertad\w*/, hit: () => style("padding:72px 24px !important;", "Mais respiro") },
  { re: /\bmais compact\w*|menos espac\w*|mais junt\w*/, hit: () => style("padding:28px 16px !important;", "Layout mais compacto") },
  { re: /\bmais espac\w* entre (os )?(cards|blocos|itens)/, hit: () => style("gap:28px !important;", "Mais espaço entre os itens") },

  /* ---------- bordas, molduras e superfícies ---------- */
  { re: /\bborda (fina|sutil)|contorno sutil/, hit: () => style("border:1px solid rgba(0,0,0,.08) !important;", "Bordas sutis") },
  { re: /\bsem borda|tira as bordas/, hit: () => style("border:0 !important;", "Bordas removidas") },
  { re: /\bfundo transparent\w*|sem fundo/, hit: () => style("background:transparent !important;", "Fundo transparente") },
  { re: /\bvidro|glass|desfoque no fundo/, hit: () => style("backdrop-filter:blur(12px) !important;background:rgba(255,255,255,.12) !important;", "Efeito de vidro") },

  /* ---------- imagens ---------- */
  { re: /\bimagens? (mais )?escur\w*|escurec\w* (a|as) (imagem|imagens|foto|fotos)/, hit: () => style("filter:brightness(.72) !important;", "Imagens mais escuras") },
  { re: /\bimagens? (mais )?clar\w*|clarea\w*/, hit: () => style("filter:brightness(1.15) !important;", "Imagens mais claras") },
  { re: /\bpreto e branco|tons de cinza|dessatur\w*/, hit: () => style("filter:grayscale(1) !important;", "Imagens em preto e branco") },
  { re: /\bimagens? redond\w*|foto redonda|circul\w*/, hit: () => style("border-radius:999px !important;overflow:hidden !important;", "Imagens arredondadas") },
  { re: /\bimagem (cortada|preenchendo|cobrindo)|object fit/, hit: () => style("object-fit:cover !important;width:100% !important;", "Imagens preenchendo o espaço") },

  /* ---------- comportamento e interação ---------- */
  { re: /\banimac\w*|transic\w* suave|suaviz\w* os efeitos/, hit: () => style("transition:all .25s ease !important;", "Transições suaves") },
  { re: /\bsem animac\w*|tira as animac\w*/, hit: () => style("animation:none !important;transition:none !important;", "Animações desligadas") },
  { re: /\bfix\w* o (menu|cabecalho|header) no topo|menu fixo/, hit: () => style("position:sticky !important;top:0 !important;z-index:50 !important;", "Menu fixo no topo") },

  /* ---------- layout e organização ---------- */
  { re: /\bem (duas|2) colunas/, hit: () => style("display:grid !important;grid-template-columns:repeat(2,minmax(0,1fr)) !important;gap:24px !important;", "Duas colunas") },
  { re: /\bem (tres|3) colunas/, hit: () => style("display:grid !important;grid-template-columns:repeat(3,minmax(0,1fr)) !important;gap:24px !important;", "Três colunas") },
  { re: /\buma coluna|empilh\w*|um embaixo do outro/, hit: () => style("display:grid !important;grid-template-columns:minmax(0,1fr) !important;gap:16px !important;", "Itens empilhados") },
  { re: /\blado a lado|na mesma linha/, hit: () => style("display:flex !important;flex-wrap:wrap !important;gap:16px !important;align-items:center !important;", "Itens lado a lado") },
  { re: /\bcentraliz\w* (tudo|o bloco|o conteudo)/, hit: () => style("margin-left:auto !important;margin-right:auto !important;text-align:center !important;", "Conteúdo centralizado") },

  /* ---------- botões ---------- */
  { re: /\bbotao (maior|maiores)|botoes maiores/, hit: () => style("padding:16px 28px !important;font-size:1.05em !important;", "Botões maiores") },
  { re: /\bbotao (menor|menores)|botoes menores/, hit: () => style("padding:10px 16px !important;font-size:.92em !important;", "Botões menores") },
  { re: /\bbotao (que ocupe|ocupando) (a )?(tela|largura)|botao full/, hit: () => style("display:block !important;width:100% !important;text-align:center !important;", "Botão ocupando a largura") },
  { re: /\bbotao (vazado|contorno|outline)/, hit: () => style("background:transparent !important;border:2px solid currentColor !important;", "Botão vazado") },

  /* ---------- textos ---------- */
  { re: /\btexto (mais )?legivel|melhora a leitura/, hit: () => style("line-height:1.7 !important;letter-spacing:.01em !important;", "Leitura mais confortável") },
  { re: /\btexto justificad\w*/, hit: () => style("text-align:justify !important;", "Texto justificado") },
  { re: /\bmais contraste/, hit: () => style("color:#0b0b0d !important;", "Mais contraste") },
  { re: /\btexto claro|letras brancas/, hit: () => style("color:#ffffff !important;", "Texto claro") },

  /* ---------- visibilidade no celular ---------- */
  { re: /\bsome no celular|esconde no celular/, hit: () => ({ op: "REMOVE_ELEMENT", label: "Oculto no celular", property: "display", new_value: "none" }) },
  { re: /\bmostra no celular|aparece no celular/, hit: () => ({ op: "SHOW_ELEMENT", label: "Visível no celular", property: "display", new_value: "revert" }) },
];

/** Procura um comando no catálogo. Devolve null quando nada casa. */
export function matchCatalog(flat: string): CatalogHit | null {
  for (const e of COMMAND_CATALOG) if (e.re.test(flat)) return e.hit(flat);
  return null;
}

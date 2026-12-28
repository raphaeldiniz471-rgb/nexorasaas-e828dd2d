/**
 * CONSULTOR EDITORIAL V2 (puro) — responde perguntas sobre a loja lendo o
 * estado real (`#nx-data`) e sugere próximos passos. Nunca inventa dados:
 * só fala do que está no projeto. Sem IA externa, sem custo.
 */
import type { V2Data } from "./index";

const flat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const num = (p: string | null | undefined) => Number(String(p ?? "").replace(/[^\d,]/g, "").replace(",", ".")) || 0;
const brl = (n: number) => "R$ " + n.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");

/** É pergunta (consulta) e não pedido de mudança? */
export function isQuestion(prompt: string): boolean {
  const t = flat(prompt).trim();
  if (/\b(mud\w*|troc\w*|alter\w*|coloc\w*|adicion\w*|remov\w*|exclu\w*|apag\w*|renomei\w*|deix\w*|pint\w*|cri\w*|integr\w*|ativ\w*|conect\w*|bot\w*)\b/.test(t) && !/\?$/.test(t)) return false;
  if (/(sk_live|sk_test|app_usr|\$aact)/i.test(prompt)) return false;
  return /\?\s*$/.test(t) || /^(qual|quais|quanto|quantos|quantas|como|onde|quando|por que|porque|o que|tem|existe|minha loja|meu|minha|me (fala|diz|mostra|explica)|lista|resumo)\b/.test(t);
}

/** Resumo legível do estado atual da loja. */
export function inspect(d: V2Data) {
  const prices = d.items.map((i) => num(i.price)).filter((n) => n > 0);
  return {
    brand: d.brand,
    kind: d.kind,
    count: d.items.length,
    min: prices.length ? Math.min(...prices) : 0,
    max: prices.length ? Math.max(...prices) : 0,
    noPhoto: d.items.filter((i) => !i.image).map((i) => i.name),
    noDesc: d.items.filter((i) => !i.description).length,
    hasOrders: !!d.cloud,
    pay: !!d.cloud?.pay,
    hero: !!d.visuals?.hero,
    logo: !!d.visuals?.logo,
    lead: d.lead ?? null,
  };
}

/** Responde a pergunta com base só nos dados reais. */
export function answer(d: V2Data, prompt: string): string {
  const t = flat(prompt);
  const s = inspect(d);
  const out: string[] = [];
  const list = () => d.items.map((i, k) => `${k + 1}. ${i.name}${i.price ? ` — ${i.price}` : ""}`).join("\n");
  if (/produto|item|itens|catalogo|vend|preco|valor|caro|barat/.test(t)) {
    out.push(`A loja "${s.brand}" tem ${s.count} produto(s):\n${list()}`);
    if (s.max) out.push(`Mais barato: ${brl(s.min)} · mais caro: ${brl(s.max)}.`);
  }
  if (/frete|entrega|cep|envio|correio/.test(t)) out.push("O frete é calculado pelo CEP do cliente (PAC e Sedex por estado), com PAC grátis em compras a partir de R$ 199,00.");
  if (/pag|pix|cartao|checkout|gateway|mercado ?pago|stripe|asaas|receb/.test(t)) out.push(s.pay ? "O pagamento online já está ativo: o cliente paga direto na plataforma que você conectou." : s.hasOrders ? "O pagamento online ainda não está conectado. Escreva \"quero integrar o pagamento\" para conectar Mercado Pago, Stripe ou Asaas." : "Esta versão foi criada sem pedidos online; gere a loja de novo para ativar pagamentos.");
  if (/cupom|desconto|promoc/.test(t)) out.push("Cupons são criados por você no painel do lojista; o desconto é recalculado no servidor na hora da compra.");
  if (/foto|imagem|banner|logo/.test(t)) out.push(`${s.noPhoto.length ? `Sem foto: ${s.noPhoto.join(", ")}.` : "Todos os produtos têm foto."} Banner ${s.hero ? "com foto" : "sem foto própria"}; logo ${s.logo ? "enviada" : "não enviada"}.`);
  if (/nome|marca|slogan|chama/.test(t)) out.push(`O nome da loja é "${s.brand}"${s.lead ? ` e o slogan é "${s.lead}"` : ""}.`);
  if (/pedido|venda|acesso|metric|dashboard|dono|painel/.test(t)) out.push("Pedidos, vendas e acessos reais aparecem no painel do lojista, liberado só para a conta dona da loja.");
  if (!out.length) out.push(`Resumo de "${s.brand}": ${s.count} produto(s)${s.max ? ` de ${brl(s.min)} a ${brl(s.max)}` : ""}, frete por CEP, pagamento online ${s.pay ? "ativo" : "não conectado"}.`);
  return out.join("\n\n");
}

/** Até 2 sugestões de próximo passo baseadas em lacunas reais. */
export function suggest(d: V2Data): string[] {
  const s = inspect(d);
  const tips: string[] = [];
  if (s.hasOrders && !s.pay) tips.push("conectar o pagamento online (escreva \"quero integrar o pagamento\")");
  if (s.noPhoto.length) tips.push(`enviar foto de "${s.noPhoto[0]}" (anexe e escreva "troque a foto do ${s.noPhoto[0]} por essa")`);
  if (!s.hero) tips.push("anexar uma foto para o banner (\"troque o banner por essa\")");
  if (!s.lead) tips.push("definir um slogan (\"slogan: ...\")");
  return tips.slice(0, 2);
}

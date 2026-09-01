/**
 * NEXORA — ACERVO CURADO POR NICHO.
 * Imagens próprias (CDN Lovable) usadas com prioridade sobre o Pexels.
 */
import b1 from "@/assets/barbearia/barbearia-1.jpg.asset.json";
import b2 from "@/assets/barbearia/barbearia-2.jpg.asset.json";
import b3 from "@/assets/barbearia/barbearia-3.jpg.asset.json";
import b4 from "@/assets/barbearia/barbearia-4.jpg.asset.json";
import b5 from "@/assets/barbearia/barbearia-5.jpg.asset.json";
import b6 from "@/assets/barbearia/barbearia-6.jpg.asset.json";
import b7 from "@/assets/barbearia/barbearia-7.jpg.asset.json";
import b8 from "@/assets/barbearia/barbearia-8.jpg.asset.json";
import b9 from "@/assets/barbearia/barbearia-9.jpg.asset.json";
import v1 from "@/assets/vendas/vendas-1.jpg.asset.json";
import v2 from "@/assets/vendas/vendas-2.jpg.asset.json";
import v3 from "@/assets/vendas/vendas-3.jpg.asset.json";
import v4 from "@/assets/vendas/vendas-4.jpg.asset.json";
import v5 from "@/assets/vendas/vendas-5.jpg.asset.json";
import v6 from "@/assets/vendas/vendas-6.jpg.asset.json";
import v7 from "@/assets/vendas/vendas-7.jpg.asset.json";
import v8 from "@/assets/vendas/vendas-8.jpg.asset.json";
import v9 from "@/assets/vendas/vendas-9.jpg.asset.json";
import c1 from "@/assets/culinaria/culinaria-1.jpg.asset.json";
import c2 from "@/assets/culinaria/culinaria-2.jpg.asset.json";
import c3 from "@/assets/culinaria/culinaria-3.jpg.asset.json";
import c5 from "@/assets/culinaria/culinaria-5.jpg.asset.json";
import c6 from "@/assets/culinaria/culinaria-6.jpg.asset.json";
import c7 from "@/assets/culinaria/culinaria-7.jpg.asset.json";
import c9 from "@/assets/culinaria/culinaria-9.jpg.asset.json";
import c10 from "@/assets/culinaria/culinaria-10.jpg.asset.json";
import c11 from "@/assets/culinaria/culinaria-11.jpg.asset.json";
import c12 from "@/assets/culinaria/culinaria-12.jpg.asset.json";
import p1 from "@/assets/petshop/petshop-1.jpg.asset.json";
import p2 from "@/assets/petshop/petshop-2.jpg.asset.json";
import p3 from "@/assets/petshop/petshop-3.jpg.asset.json";
import p4 from "@/assets/petshop/petshop-4.jpg.asset.json";
import p5 from "@/assets/petshop/petshop-5.jpg.asset.json";
import p6 from "@/assets/petshop/petshop-6.jpg.asset.json";
import p7 from "@/assets/petshop/petshop-7.jpg.asset.json";
import p8 from "@/assets/petshop/petshop-8.jpg.asset.json";
import p9 from "@/assets/petshop/petshop-9.jpg.asset.json";
import p10 from "@/assets/petshop/petshop-10.jpg.asset.json";

export type CuratedImage = {
  url: string;
  description: string;
  tags: string[];
};

export const CURATED_NICHE_IMAGES: Record<string, CuratedImage[]> = {
  barbearia: [
    { url: b1.url, description: "Corte masculino com máquina em detalhe", tags: ["corte", "maquina", "degrade"] },
    { url: b2.url, description: "Barbeiro aparando a barba com tesoura", tags: ["barba", "tesoura", "barbeiro"] },
    { url: b3.url, description: "Barba sendo preparada com pincel e espuma", tags: ["barba", "espuma", "ritual"] },
    { url: b4.url, description: "Toalha quente relaxante no cliente", tags: ["toalha", "relax", "spa"] },
    { url: b5.url, description: "Ferramentas clássicas de barbearia na bancada", tags: ["navalha", "pente", "produtos"] },
    { url: b6.url, description: "Resultado de degradê masculino perfeito", tags: ["degrade", "resultado", "cabelo"] },
    { url: b7.url, description: "Cadeira clássica no ambiente da barbearia", tags: ["ambiente", "cadeira", "interior"] },
    { url: b8.url, description: "Produto de finalização nas mãos do barbeiro", tags: ["produto", "pomada", "detalhe"] },
    { url: b9.url, description: "Barba finalizada na navalha", tags: ["navalha", "barba", "acabamento"] },
  ],
  vendas: [
    { url: v1.url, description: "Empreendedora gerenciando pedidos no notebook", tags: ["atendimento", "pedidos", "escritorio"] },
    { url: v2.url, description: "Encomenda entregue na porta do cliente", tags: ["entrega", "frete", "logistica"] },
    { url: v3.url, description: "Suporte por chat online no notebook", tags: ["suporte", "chat", "atendimento"] },
    { url: v4.url, description: "Checkout mobile finalizando a compra", tags: ["checkout", "mobile", "pagamento"] },
    { url: v5.url, description: "Vitrine de produtos artesanais bem apresentados", tags: ["produtos", "vitrine", "catalogo"] },
    { url: v6.url, description: "Estoque organizado no centro de distribuição", tags: ["estoque", "logistica", "armazem"] },
    { url: v7.url, description: "Embalagem cuidadosa dos pedidos", tags: ["embalagem", "pedido", "envio"] },
    { url: v8.url, description: "Cliente satisfeito com a sacola da loja", tags: ["cliente", "compra", "satisfacao"] },
    { url: v9.url, description: "Pagamento por cartão e celular", tags: ["pagamento", "cartao", "checkout"] },
  ],
  culinaria: [
    { url: c1.url, description: "Massa fresca sendo moldada à mão", tags: ["massa", "artesanal", "maos"] },
    { url: c2.url, description: "Chef cortando legumes frescos", tags: ["chef", "legumes", "preparo"] },
    { url: c3.url, description: "Prato finalizado com molho especial", tags: ["prato", "molho", "gourmet"] },
    { url: c5.url, description: "Ervas e especiarias selecionadas", tags: ["ervas", "temperos", "ingredientes"] },
    { url: c6.url, description: "Salteado na frigideira em fogo alto", tags: ["cocao", "frigideira", "fogo"] },
    { url: c7.url, description: "Pães e croissants saindo do forno", tags: ["padaria", "pao", "forno"] },
    { url: c9.url, description: "Finalização delicada da sobremesa", tags: ["sobremesa", "confeitaria", "detalhe"] },
    { url: c10.url, description: "Prato autoral emplatado com precisão", tags: ["emplatamento", "autoral", "gourmet"] },
    { url: c11.url, description: "Aula de culinária em família", tags: ["aula", "familia", "workshop"] },
    { url: c12.url, description: "Utensílios e ingredientes na bancada", tags: ["utensilios", "ingredientes", "bancada"] },
  ],
  petshop: [
    { url: p1.url, description: "Banho e tosa profissional em cachorro", tags: ["tosa", "grooming", "cachorro"] },
    { url: p2.url, description: "Produtos e alimentação para gatos", tags: ["gato", "racao", "produtos"] },
    { url: p3.url, description: "Brinquedos e coleiras na loja", tags: ["brinquedos", "coleiras", "acessorios"] },
    { url: p4.url, description: "Check-up veterinário do pet", tags: ["veterinario", "saude", "consulta"] },
    { url: p5.url, description: "Hora do banho com muita espuma", tags: ["banho", "espuma", "higiene"] },
    { url: p6.url, description: "Prateleiras de rações e acessórios", tags: ["loja", "racao", "prateleira"] },
    { url: p7.url, description: "Petiscos e atendimento carinhoso", tags: ["petiscos", "atendimento", "cliente"] },
    { url: p8.url, description: "Creche e hospedagem para pets", tags: ["creche", "hospedagem", "descanso"] },
    { url: p9.url, description: "Instrumentos de tosa organizados", tags: ["tesoura", "escova", "ferramentas"] },
    { url: p10.url, description: "Atendimento no balcão do petshop", tags: ["balcao", "atendimento", "loja"] },
  ],
};

const NICHE_ALIASES: Record<string, string> = {
  barbeiro: "barbearia",
  barber: "barbearia",
  barbershop: "barbearia",
  ecommerce: "vendas",
  "e-commerce": "vendas",
  loja: "vendas",
  varejo: "vendas",
  comercio: "vendas",
  marketplace: "vendas",
  dropshipping: "vendas",
  culinária: "culinaria",
  gastronomia: "culinaria",
  restaurante: "culinaria",
  chef: "culinaria",
  padaria: "culinaria",
  confeitaria: "culinaria",
  pizzaria: "culinaria",
  food: "culinaria",
  pet: "petshop",
  pets: "petshop",
  "pet shop": "petshop",
  "pet-shop": "petshop",
  veterinaria: "petshop",
  "veterinária": "petshop",
  banhoetosa: "petshop",
};

export function curatedImagesFor(niche: string): CuratedImage[] {
  const key = (niche || "").trim().toLowerCase();
  const canonical = CURATED_NICHE_IMAGES[key] ? key : NICHE_ALIASES[key];
  return (canonical && CURATED_NICHE_IMAGES[canonical]) || [];
}

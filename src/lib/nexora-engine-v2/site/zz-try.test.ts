import { it } from "vitest";
import { readFreeSite } from "./free";
import { runEngineV2 } from "../index";
import { writeFileSync, mkdirSync } from "node:fs";
export const P = `Crie um site para o Studio Aurora Arquitetura. Tema escuro com detalhes em dourado.
WhatsApp: (11) 98888-7777
E-mail: contato@aurora.com.br
Endereço: Rua das Palmeiras, 200, Jardins, São Paulo - SP

Hero:
Título: Casas que contam a sua história
Subtítulo: Projetos residenciais autorais do primeiro traço à entrega das chaves.

Sobre o estúdio (Foto 2):
Somos um estúdio de arquitetura fundado em 2012, com projetos entregues em cinco estados.
Cada casa nasce de longas conversas com quem vai morar nela.

Números:
- 12 anos de estúdio
- 180 casas entregues
- 5 estados atendidos

Como trabalhamos:
1. Escuta: entendemos a rotina da família
2. Estudo: três caminhos de implantação
3. Projeto: detalhamento completo
4. Obra: acompanhamento semanal

Serviços:
- Projeto residencial completo - R$ 18.000 - Do estudo ao executivo
- Consultoria de interiores - R$ 4.500
- Acompanhamento de obra - R$ 2.900 / mês

Diferenciais:
- Maquete 3D em todas as etapas
- Orçamento fechado antes da obra
- Equipe própria de engenharia
- Atendimento direto com os sócios

Depoimentos:
- "Entregaram antes do prazo e sem surpresa no orçamento." — Marina Lopes
- "A casa ficou exatamente como sonhamos." — Paulo e Ana

Galeria:
- Foto 1 - Casa Horizonte
- Foto 3 - Casa Pátio

Dúvidas:
- Vocês atendem fora de São Paulo? Sim, em todo o Sudeste.
- Quanto tempo leva um projeto? Em média quatro meses.

Botão "Agendar conversa".
Use animações suaves ao rolar.`;
it("x", () => {
  const s = readFreeSite(P);
  console.log(JSON.stringify(s?.sections.map((x) => [x.id, x.kind, x.photo, x.paras.length, x.cards.map((c) => [c.title, c.text, c.price, c.photo].join("|"))])));
  console.log(s?.title, "|", s?.lead, "|", s?.ctas, s?.dark, s?.heroPhoto);
  const r = runEngineV2({ prompt: P, userImages: ["https://example.test/1.jpg", "https://example.test/2.jpg", "https://example.test/3.jpg"] });
  console.log(r.ok, r.stages, r.ok ? r.html.length : r.reason);
  mkdirSync("/tmp/w", { recursive: true });
  if (r.ok) writeFileSync("/tmp/w/aurora.html", r.html);
});

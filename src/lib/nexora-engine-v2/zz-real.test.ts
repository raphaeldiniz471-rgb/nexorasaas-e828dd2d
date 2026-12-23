import { test } from "vitest";
import { writeFileSync } from "node:fs";
import { parseRequirements } from "./structure";
import { nativeSemanticPlan } from "./saas/semantic-contract";
import { withNativeBusiness } from "./saas/native-business";
import { requestCommercialCopyDetailed } from "./saas/presentation.server";
import { compileSemanticApp, auditCompiledApp } from "./saas/visual-compiler";
import { composeSaasDashboard } from "./universal/saas-compose.server";
import { pickAppBrandV2 } from "./index";
const prompt = `Crie o ApexRevenue: software SaaS de inteligência de receita B2B, gestão de assinaturas e fechamento de contratos para empresas de tecnologia.

Estética visual: Dark executivo premium moderno, fundo grafite profundo (#0a0e17), cartões com bordas sutis e translúcidas (#111827), destaques em azul royal (#2563eb) e verde esmeralda (#10b981).

Entidades e dados do sistema:
1. Cliente (nome_empresa, contato_responsavel, email, segmento, status)
2. Assinatura (cliente, plano, valor_mensal, data_inicio, status)
3. Fatura (cliente, valor, data_vencimento, data_pagamento, status)
4. Oportunidade (empresa, valor_estimado, probabilidade, data_previsao, status)

Painel Executivo (Dashboard):
- Indicadores mestres (com histórico de dias para exibir as curvas de tendência): Receita Recorrente Mensal (MRR), Total Faturado no Mês, Assinaturas Ativas e Ticket Médio.
- Gráfico principal: Evolução diária de faturamento e entradas dos últimos 30 dias.
- Gráfico de rosca: Distribuição de faturas por situação (Paga, Pendente, Atrasada).
- Linha do tempo de atividades recentes: Últimos pagamentos e contratos assinados com data, nome da empresa e etiqueta de status.

Página Pública de Vendas:
- Apresentação comercial de alta conversão focada em diretores de receita e CFOs.
- Planos:
  * Growth: R$ 190/mês para até 100 clientes ativos.
  * Scale: R$ 490/mês com automação de cobrança e relatórios avançados.
  * Enterprise: R$ 990/mês com equipe ilimitada, conciliação bancária e suporte prioritário.`;
test("real", async () => {
  const brand = pickAppBrandV2(prompt)![1];
  const base = nativeSemanticPlan(parseRequirements(prompt), prompt), plan = withNativeBusiness(base, prompt);
  const t0 = Date.now(), c = await requestCommercialCopyDetailed(brand, prompt, plan.requirements, plan.semantic.screens);
  console.log("COPY", Date.now() - t0, "ms skip=", c.skip, c.copy ? JSON.stringify({ h: c.copy.headline, l: c.copy.lead }) : "");
  const html = compileSemanticApp({ brand, prompt, plan, ...(c.copy ? { commercialCopy: c.copy } : {}), cover: "/api/public/site-image?path=x%2Fv2-visual-hero.png" })!;
  console.log("AUDIT0", auditCompiledApp(html, plan, prompt).length);
  writeFileSync("/tmp/apex/native.html", html);
  const t1 = Date.now(), r = await composeSaasDashboard(html, plan, prompt, "presentation");
  console.log("PAGE", Date.now() - t1, "ms", r.applied ? JSON.stringify({ parts: r.parts, skip: r.pageSkip }) : r.reason);
  if (r.applied) writeFileSync("/tmp/apex/page.html", r.html);
}, 120_000);

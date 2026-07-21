---
name: Sales Page Exclusive Identity
description: Regra permanente — cada landing SaaS nasce com identidade de marca própria, arquitetura variável, copy/imagem/design únicos e validação anti-similaridade
type: feature
---
Antes de gerar qualquer landing de SaaS, o cérebro cria uma IDENTIDADE EXCLUSIVA do projeto: posicionamento, personalidade, público, diferenciais, tom, formalidade, estilo, proposta de valor, arquétipo, paleta, tipografia, linguagem, atmosfera e direção criativa. Essa identidade guia branding, design, copy, imagens, cores, componentes e estrutura.

Semente determinística por projeto (mulberry32 + hash do prompt + id do projeto) garante que dois pedidos do mesmo nicho (academia, odonto, pet, restaurante, salão, CRM, etc.) nunca resultem em landings iguais — cada uma parece feita por uma agência diferente.

Sem estrutura fixa: pool de arquiteturas alternativas de landing (ordens diferentes de hero, benefícios, história, demo, comparação, estatísticas, features, depoimentos, integrações, planos, FAQ, CTA, garantias). O sistema alterna coerentemente conforme a estratégia da marca.

Copywriting sob medida por projeto — headlines, subheadlines, bullets, CTAs, prova social e microcopy escritos para a personalidade daquela marca. Tom herda da identidade (premium, corporativo, moderno, jovem, técnico, luxuoso, acolhedor, etc.). Proibido banco de frases reutilizadas.

Imagens variam entre projetos do mesmo nicho (iluminação, enquadramento, composição, cenário, estilo, atmosfera). Design (componentes, espaçamentos, grids, bordas, sombras, cards, botões, animações, ícones, divisores, fundos, efeitos, organização) adapta-se à identidade.

Validação de similaridade obrigatória antes de concluir: compara com últimas landings do mesmo nicho em estrutura, ordem, layout, textos, identidade, imagens, componentes, CTAs. Acima do limite → reconstrói (nova identidade + arquitetura + copy + imagens + design) até divergência clara, mantendo qualidade profissional.

Implementado como rule `sales_page_identity` em `SAAS_BRAIN_RULES` (`src/lib/saas-brain-directive.ts`), injetada via `SAAS_BRAIN_DIRECTIVE` no `saas-pipeline.server.ts`. Execução automática, sem confirmação do usuário, para todo SaaS novo.

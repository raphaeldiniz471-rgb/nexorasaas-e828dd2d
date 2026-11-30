# Bloco 2 — evidências e limites, 30/11/2026

## Implementado
- O compilador existente consome `screen.composition` antes da apresentação legada. O nome da topologia não seleciona um molde: a árvore de zonas define ordem, nesting, flow/grid/split, proporção e densidade.
- `screen-synthesis.ts` é puro; só callbacks nativos desenham conteúdo. Campos e entidades são resolvidos pelos nomes existentes sem alterar o contrato salvo. Encaixes de reparos antigos de uma coluna são alargados apenas nos identificadores reservados.
- Registros, métricas count/sum/average/min/max e razões, facetas combinadas por campo e tela, seleção/ficha e cadastro derivado compartilham o armazenamento e o runtime existentes. Média sem números e razão com denominador zero mostram ausência, não valores fictícios.
- Larguras mínimas legíveis limitam as colunas de dados sem trocar a hierarquia por molde de nicho. CSS só usa tokens da paleta existente; sem estilos/eventos inline nem scripts externos.
- Auditoria detecta telas, links e zonas ausentes e encaixes de métricas/facetas/ficha. Entrega não bloqueia mais por composição instalada, mas continua bloqueando vínculos, checklists, anexos e regras operacionais não executáveis.
- Contratos sem composição mantêm apresentação anterior. Não removidos os tipos de apresentação legados necessários a projetos salvos. Não foram adicionadas IA, dependências, migrações, contas permanentes ou versões de projeto.

## Validação
- **204 testes aprovados, 30 arquivos SaaS.** Regressões de cadastro, conta, edição, fila e isolamento existentes incluídas. Novos testes cobrem árvore/proporções, referências, reparos de largura, métricas reais, facetas isoladas, ficha após edição/exclusão e auditoria de zona removida.
- Compilação automática: última entrada `build OK`. Nenhum conflito TS/JS em `src/`.
- As **18 telas** do plano real da LocaMaq retido no Bloco 1 foram compiladas sem redesenho manual, navegadas e capturadas em **1440×1000 e 351×900**, sem erro de execução ou extravasamento lateral. Isso reusa a resposta aceita após reparos offline, não representa nova chamada da IA ou criação real da LocaMaq.
- Teste conectado usou HTML compilado isolado servido por interceptação do navegador, com autenticação e API de registros reais existentes do projeto clínico de validação. Não substituiu sua versão salva. A composição clínica desse teste foi entrada explícita de auditoria, não resposta da IA.
- Conta temporária criada pela tela. Dois atendimentos com valores 125,50 e 250,50 foram gravados; após recarga, contagem=2, soma=376, média=188. Filtro por etapa/ficha funcionaram. Edição para 225,50 resultou soma=476, média=238. Outro navegador entrou pela tela e leu os mesmos registros reais. Exclusão de ambos confirmada após recarga. Mobile sem extravasamento. Nenhum erro JavaScript.
- Primeiro teste clínico usou etapas incompatíveis com a tabela existente e foi recusado pelo servidor; a entrada de auditoria foi corrigida para Triagem/Em consulta/Concluído, sem relaxar validações do banco.
- Contas e registros criados nas tentativas de auditoria removidos por ID, email temporário e projeto exatos. Nenhum dado anterior foi apagado. Nenhuma publicação.

## Não aprovado como 100% perfeito
- **O resultado real LocaMaq ainda não se parece com as imagens conceituais anteriores.** Seu manifesto manda registros e ficha antes de indicadores/facetas e escolhe fluxos verticais simplificados. O sintetizador executa essa decisão; não inventa um cockpit diferente para disfarçar o problema do plano.
- A gramática atual tem cinco conteúdos: container, records, metrics, facets, inspector. Ela não descreve anatomias livres por registro, réguas de horímetro, gráficos paramétricos, ordenação temporal, quadro de status ou drawer como peças independentes. Não equivale a fabricação universal de qualquer SaaS nem ao fim absoluto da padronização.
- Registros compostos usam uma anatomia nativa de campos com seleção/ações; hierarquias variam pela árvore, mas esta etapa não certifica identidade visual autoral universal ou desempenho para volume ilimitado.
- Leitura/calibração do planejador precisa produzir um novo manifesto válido e mais expressivo para aprovação visual final. O ciclo autenticado pergunta→resposta do Bloco 1 e a criação completa no Criador não foram novamente testados.
- Vínculos, checklists, anexos seguros e alertas operacionais continuam explicitamente bloqueados; pertencem ao Bloco 3. Produção e atualização permanente do modelo não foram testadas/instaladas.

## Veredito
Síntese composicional instalada e fluxo de dados reais verificado; **aprovação visual final do Bloco 2 permanece aberta**, sem promessa de perfeição permanente ou certificação 100%.
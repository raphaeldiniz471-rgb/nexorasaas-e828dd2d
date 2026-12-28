# Motor Universal — Bloco 1: composição livre validada

## Entrega
- `universal/synthesis.ts`: contrato `nexora.synthesis.v1`, árvore plana por tela, estilos e estilos mobile por nó; referencias verificadas, 160 nós/tela, profundidade 12, tamanho 250 KB. A geometria é escolhida para cada pedido, não por molde de nicho. Paleta e navegação nativas continuam autoridade; rail inerte duplicado é removido sem tocar ações.
- `universal/synthesis.server.ts`: planejador/compositor por uma chamada SDK em stream completo (modelo escolhido pelo default vigente na implementação: `openai/gpt-6.1-sol`); saída JSON estrita e validação nativa. Sem timer de cancelamento, repetição de inferência ou execução de JS do modelo. `runSynthesizedUniversalEngine` é entrada opt-in de servidor, não endpoint público e não está no Criador.
- `universal/synthesis-data.ts`: mesma função pura usada no teste e no executor para contagens, somas/diferenças em centavos, razão de contagens, séries por data, agrupamentos de opções e atividade. Dados inválidos/overflow recusam cálculo, taxa sem base mostra traço.
- `universal/synthesis-runtime.ts`: DOM/SVG nativo para indicadores, área/linha, barras, rosca, funil por etapas reais e atividade; busca/período e CSV de indicadores. Sem `innerHTML`, `eval`, fetch ou scripts do modelo.
- `universal-compiler.ts`, `universal-engine.ts`, `universal/runtime.ts`: integração aditiva, sem alterar Criador, autenticação ou backend. Formulários/CRUD e gates continuam os mesmos; evento local atualiza indicadores. Telas privadas gated não recebem composição, fontes nem runtime.
- SDK atualizado e declarações geradas pela CLI; regras em `universal/AGENTS.md`. Cópia anterior em `/tmp/universal-block1-backup`; histórico Git conserva rollback.

## Verificações
- Baseline: 89 testes nos cinco arquivos Universal existentes.
- Suíte do motor após alterações: 189 arquivos, 1.263 testes aprovados; 36 testes novos de síntese/dados/segurança/falhas (incluindo 6 server tests).
- Logs de compilação: `build OK` após as alterações.
- Duas inferências reais autorizadas durante desenvolvimento: a primeira (57,860 s) foi recusada por ids visuais com hífen; contrato corrigido para separar ids visuais de chaves de dados. A segunda (57,310 s) foi aceita, 37 nós, fontes reais e avisos. Não houve replay automático. São duas gerações cobradas pelo Gateway; valor não foi verificado (consulta de logs não retornou linhas).
- Navegador no dev server com artefatos gerados interceptados somente no teste (não nova criação pelo Criador): vazio sem curvas fictícias; cadastro de venda R$ 1.234,50 na tela original; recarga e leitura no painel; KPI, SVG, rosca, funil e atividade; período/busca; download CSV com valor real; larguras 351/768/1280 sem overflow ou erro JS. Capturas inspecionadas, rail duplicado e quebra de dinheiro corrigidos sem nova inferência. Valores são registros locais explícitos de teste.

## Limites importantes
- Não é geração de qualquer função nem design ilimitado: tags/estilos são vocabulário seguro; operações e tipos de gráficos continuam executores implementados. A IA escolhe composição, não inventa execução.
- O leitor existente confundiu opções de Clientes com etapas de Vendas. A composição recusou inventar o filtro Ativo e exibiu indisponibilidade; não corrigimos o leitor neste bloco.
- Não houve comparação quantitativa de fidelidade à imagem nem teste de muitos prompts/nichos por IA. O acabamento observado não é equivalente ao dashboard de referência: shell/paleta/ícones e gráficos ainda têm limitações.
- Não há contas, isolamento ou dados na nuvem neste caminho; state é somente no aparelho. Sem serviços externos, confirmação de pagamento, agenda compartilhada ou edição por chat da síntese.
- Sem alteração/publicação de projetos existentes. Criador continua com motor comprovado. Virada e remoção dependem do bloco final com paridade, créditos, acesso e migração verificados.
- Sitesmith era em parte esqueleto no clone inspecionado; não prova pipeline completo. Nenhum código desses três repositórios foi incorporado. Inspiração arquitetural não constitui garantia de qualidade.

# Validação do leitor SaaS atualizado

## Resultado verificado
- Compatibilidade antiga retirada de `structure.ts` e isolada em `saas/legacy-entity-runtime.ts`; `apps.ts` e testes consumidores atualizados. Não foi código morto: apagar indiscriminadamente quebraria consumidores existentes.
- Leitura de entidades declaradas e listas numeradas/tópicos, negações de apresentação/planos, campos narrativos, anatomias e etapas explícitas conectada ao mesmo contrato e compilador.
- Sem opções declaradas, status explícito não ganha etapas inventadas. Léxico continua como fallback para pedidos sem campos; não é compreensão universal.
- Indicador monetário deriva de entidade com campo monetário real; ambiguidade entre entidades não escolhe arbitrariamente uma soma.
- Apresentação deriva do objetivo literal e mostra os campos/etapas dos módulos reais. Cadastro abre o modo de criação de conta existente. Sem preços/selos/equipe inventados nem implantação obrigatória em três passos.
- Negação e fidelidade de campos/etapas/anatomias/indicadores também verificadas na aceitação de planos semânticos.

## Etapas de teste
1. Compatibilidade: 13 testes passaram após corrigir o reconhecimento de cadastro de pacientes.
2. Regras específicas: 13 testes novos passaram, incluindo criação completa com marca explícita.
3. Contrato/apresentação/runtime: 124 testes passaram antes do teste real.
4. Suíte final: **147 arquivos, 620 testes passaram**; prévia com `build OK`, diff sem erros de whitespace.

## Criação real
- Projeto: **OmniClínica Leitor Atualizado**, `2d464204-b609-43b1-b0ca-3ffd67c70824`, preservado como rascunho.
- Criado pelo Criador autenticado; job `11d41a50-e75f-4924-9115-2015dc56c667` terminou com zero reparos/questões e `planner=native`.
- Três tabelas confirmadas na versão final: pacientes, prontuários, atendimentos.
- Pacientes master-detail, prontuários timeline, atendimentos Kanban com **Agendado / Em atendimento / Concluído**; painel soma atendimentos.
- Conta temporária criada pelo formulário real; atendimento de **R$125,50** salvo e avançado para **Em atendimento**; recarga leu a mesma etapa.
- Outro navegador fez login e leu **R$125,50**; prontuário de **2026-11-28** com narrativa persistiu após recarga.
- Apresentação 1440/351px: zero extravasamento lateral; nenhum erro JavaScript no fluxo.
- Captura detectou que uma opção entre aspas havia virado marca. Extrator corrigido/testado e rascunho recompilado pelo motor atualizado, preservando tabelas. Nome correto confirmado na versão salva em ambos os tamanhos.
- Conta e registros temporários removidos; rascunho preservado, não publicado.

## Limites honestos
- Testes cobrem a gramática declarada, não provam perfeição para linguagem natural arbitrária.
- O léxico e o script compatível ainda existem para consumidores anteriores; limpeza não equivale à exclusão completa desse suporte.
- A apresentação é derivada de metadados verdadeiros, não um redator comercial ilimitado nem uma maquete interativa completa.
- Campo monetário múltiplo na mesma entidade, somas condicionais e regras complexas precisam de contrato específico; não estão prometidos aqui.
- Plano externo não aceito neste teste: leitura nativa assumiu. Nenhuma alegação de nova resposta válida da IA.
- Sem publicação da Nexora ou regeneração dos projetos anteriores. Produção aguarda publicação explícita.
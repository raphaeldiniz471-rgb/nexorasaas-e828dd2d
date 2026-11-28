# Nova criação real — OmniClínica Validação

Data: 28/11/2026. Criado pela interface autenticada do Criador, na conta autorizada do solicitante, sem HTML manual nem respostas simuladas.

## Resultado
Criação, entrega final, tabelas e persistência funcionaram; fidelidade completa ao prompt **reprovada**. Não declarar as seis etapas perfeitas.

- Projeto: `f6931cd6-29bd-4974-a052-4729317855af`, nome **OmniClínica Validação**, rascunho preservado.
- Job: `3015a1da-c2ce-4c11-886c-32d1a3873584`, `step=done`, `repairs=0`, `issues=[]`, `compiler=native`, `delivered=true`.
- `planner=native`: nenhuma nova resposta semântica da IA foi aceita. O retorno nulo pode ser falha de chamada ou de validação; esta verificação não identifica a causa exata.
- Três tabelas reais confirmadas pela fila e incluídas na versão final.
- Conta temporária do aplicativo criada pela tela; cadastro → edição → recarga → login em outro navegador → leitura do nome editado → exclusão → estado vazio comprovados. Serviços de autenticação/cadastros responderam 200, sem mocks.
- Conta temporária e seus registros removidos com verificação por projeto, ID, nome e padrão de e-mail de teste; nenhum projeto antigo alterado.
- Computador 1440×1000 e celular 351×700: painel, prontuários e atendimentos sem extravasamento horizontal. Ficha real inspecionada em ambos. Nenhum erro JavaScript durante o fluxo concluído.
- Primeiro teste de edição interrompido por renderização assíncrona; repetição aguardando visibilidade e sincronização passou. Não foi aplicado patch no produto.

## Falhas reais de fidelidade
1. Pedido explícito de cronologia dos prontuários virou tabela; campos narrativos foram tipados como texto curto.
2. Status pedidos `Agendado`, `Em atendimento`, `Concluído` foram substituídos por `Ativo`, `Em andamento`, `Concluído`.
3. Apesar de pedir sem landing page/planos comerciais, foram geradas rotas públicas Apresentação e Planos; abertura mostra Apresentação, não entrada direta.
4. Painel pediu total monetário dos atendimentos, mas `dash=[]` na versão final e foram entregues contagens, atividade e distribuição de status, sem a soma solicitada.
5. Plano da IA não aceito; extrator nativo entregou o projeto, mas não preservou todos os detalhes acima.

## Limites
Não publicado. Não foram exercitados CSV, filtros, avanço de etapa ou cadastro de prontuários/atendimentos nesta rodada. Não comprova funções arbitrárias, agenda sem conflitos, compartilhamento de equipe nem perfeição universal. Nenhuma alteração funcional implementada neste pedido de validação.

## Evidências
Capturas feitas da versão final servida pela rota real de prévia (token privado não divulgado), não do HTML intermediário sem tabelas. Arquivos visuais e resumo disponibilizados em Files em `omniclinica-validacao-real/`.
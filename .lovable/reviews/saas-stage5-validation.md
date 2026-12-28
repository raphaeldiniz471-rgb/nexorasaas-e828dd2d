# Etapa 5 — ponte de banco e compatibilidade com edição

## Entregue
- App compilado servido recebe a identificação do projeto via `injectAppAuthMeta`, sem scripts extras.
- Contas reais reutilizam `/api/public/app-auth` e suas sessões assinadas; contas finais continuam separadas das contas Nexora.
- `/api/public/app-records` deriva o nome da tabela do projeto, verifica sua presença nas migrações aplicadas e verifica conta/projeto ativo antes de ler/gravar.
- Cada operação exige a sessão da conta do app/projeto; leitura, atualização e exclusão filtram pelo dono; criação força o dono. O cliente não escolhe dono/data de criação.
- O adaptador `nxStore` mantém as mesmas ações; cache/fila ficam separados por projeto e conta. Falha de rede mantém pendência visível e reenvia em série; falha ao guardar fila recusa a alteração.
- Saída apaga o cache voluntariamente (avisa sobre alterações pendentes); sessão expirada conserva a fila, mas esconde os registros.
- Edição no chat de nome/cor/tema aplica patches sobre HTML e #nx-data; preserva tabelas, chave estável, marcação API e ajustes não relacionados.
- Apps com telas privadas sem entrada declarada ganham entrada derivada. Prévia sem ponte se identifica como local.

## Provas
- 144 arquivos / 588 testes aprovados, rodados sem paralelismo entre arquivos. A primeira execução paralela teve um teste temporal preexistente de blocos acima de 10 ms; não foi alterado para passar.
- Compilação registrada como OK nos logs após alterações.
- Playwright com HTML gerado pelo compilador real, servido em uma página interceptada isolada no localhost; endpoints de contas e cadastros NÃO interceptados.
- Duas execuções completas: criar conta pelo formulário, criar registro, confirmar envio ao servidor, recarregar, login por senha em outro contexto (351×554), editar nele e reler no primeiro contexto, aplicar edição de marca pelo editor real e reler os dados preservados.
- Segunda conta real vê zero registros; tentativa de alterar registro de outra conta é recusada; exclusão por outra conta não remove a linha. Projeto diferente recebe 401 e tabela alheia recebe 404.
- Exclusão pelo dono confirmada no servidor, zero registros após reload, saída funcional. Sem erros de script e sem overflow de página em 351 px. Tabela continua com rolagem interna horizontal.
- Contas e registros temporários removidos após cada verificação, sem alterar versões/projetos existentes.

## Limites honestos
- O compilador não foi conectado ao Criador nesta etapa: é a Etapa 6. O teste isolou apenas a entrega HTML, mantendo servidor/banco reais.
- Não foi publicada nem testada em produção, nem realizada geração real por IA nesta etapa.
- A ponte exige tabelas existentes criadas pelo executor seguro; não cria tabelas na primeira visita, não migra silenciosamente dados antigos, não muda schema via chat.
- Escopo por conta individual, não um espaço compartilhado entre equipes; permissões de equipe exigiriam contrato próprio.
- Edição atualmente cobre nome/cor/tema; novos campos, relações e ações não são implementados por esse editor.
- Leitura limitada a 1.000 linhas por entidade (até 30 entidades por requisição); indicadores representam as linhas carregadas. Paginação completa em grandes bases é evolução pendente.
- Fila é durável no navegador, não oferece resolução de conflitos entre dois aparelhos/abas nem garantia de exatamente uma execução sob toda concorrência. Atualização e inserção são chamadas separadas; UUID único evita duplicação da linha, mas disputa de primeira criação pode retornar conflito.
- Validação relacional e de tipos continua no banco; regras de domínio adicionais, como conflitos de agenda ou totais oficiais, não são inferidas nem garantidas por CRUD genérico.

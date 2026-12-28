# Etapa 6 — integração do Criador

## Entregue
- `runEngineV2` entrega SaaS compilado; a fila existente aplica o contrato semântico ao mesmo compilador depois de confirmar as tabelas reais.
- Capa recebida do gerador existente ou anexo permanece no app e nas edições; capa ausente/inválida não recebe imagem falsa.
- SaaS não passa pelo Arquiteto, leitura genérica, agenda/delivery ou IA visual; os demais tipos mantêm seus caminhos.
- Shell/design da fila e revisão por screenshot não reescrevem SaaS compilados; auditoria nativa ocorre antes da entrega pela operação de versão existente.
- Contrato JSON da IA permanece sujeito à validação estrita; resposta inválida usa o leitor nativo, sem dados de demonstração.

## Verificação real
- Conta autorizada abriu o Criador e enviou um pedido de clínica com Pacientes e Agendamentos; fila retomada pela galeria e terminou em `done`, `planner=native`, `shell=native`, `design=native`, HTML compilado confirmado no banco.
- Capa nova do serviço de imagens concluída em aproximadamente 13 s e exibida na apresentação/entrada.
- Prévia real entregue (sem interceptar HTML ou APIs): cadastro de conta, primeiro paciente, confirmação na nuvem e leitura após recarregar.
- Outro contexto de navegador de 351×554 entrou com senha, leu a linha, editou e a alteração apareceu ao recarregar no primeiro aparelho; sem overflow da página.
- Editor real pelo chat renomeou para Aurora Verificada; chave, tabelas, capa e registro preservados e relidos pela prévia.
- Exclusão confirmou vazio após recarregar; logout funcional; nenhum erro de script.
- Conta e registro temporários removidos: zero contas finais e zero pacientes no projeto; rascunho de teste preservado na conta autorizada.
- 590 testes aprovados na primeira suíte completa; a suíte com o caso adicional teve uma falha temporal no teste da ponte (o teste regenerava a sessão um segundo depois). Correção mínima compara a sessão realmente enviada, sem alterar runtime; suíte final registrada nos logs. Compilação registrada como OK.

## Limites honestos
- Não publicado nem testado em produção.
- A chamada real com schema estruturado retornou 400. JSON simples corrigiu a recusa de transporte, mas o conteúdo da IA não passou: evidência pública inválida e entidade sem tela. Nenhuma entrega com plano real aceito da IA foi comprovada; o caminho de contrato válido está coberto pelos testes, e o Criador real foi validado com fallback nativo.
- Não há promessa de resultado visual perfeito ou regras clínicas: este estágio liga as peças previamente entregues. Limites da Etapa 5 continuam: contas individuais, até 1.000 linhas por entidade, sem colaboração de equipe, migrações por chat ou resolução de conflitos entre aparelhos.
- Fotos de capa geradas são ilustrativas, não fotografias comprovadas da empresa.
- A criação inicial já salva uma versão antes da fila; não foi reestruturada a cobrança, o agendador ou a política de publicação.
- Polling respeita a trava ativa da resposta contínua; a trava existente não é uma garantia transacional de execução exatamente uma vez.
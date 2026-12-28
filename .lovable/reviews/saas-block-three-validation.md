# Bloco 3 — runtime reativo, 30/11/2026

## Implementado e verificado
- O adaptador existente é a única autoridade das alterações no navegador; escritas locais bem-sucedidas atualizam registros, ficha e indicadores imediatamente, inclusive chamadas diretas a `nxStore`.
- Busca e filtro de etapa usam o escopo da tela quando disponível. Facetas e seleção existentes permanecem preservadas; duas telas da mesma entidade não compartilham busca.
- Edição parcial preserva campos não apresentados e a identidade/data da linha. Edição de linha já removida é recusada; formulário modal fechado não cria um segundo cadastro ao receber outro envio.
- Transições aceitam apenas índices inteiros de etapas adjacentes declaradas. Isso não implementa regras de domínio nem autorização por cargo.
- Respostas de leituras/escritas são protegidas por época da sessão; leituras antigas são descartadas após alterações locais ou troca de sessão. Retornos simultâneos de foco/conexão compartilham uma leitura. Não há novo agendador/polling permanente.
- Fila preserva a operação em curso à frente de edições/exclusões posteriores do mesmo registro. Falha permanente remove somente a operação recusada, relê dados e continua as demais. Resposta HTTP 200 sem `ok:true` não confirma a alteração. Chamadas têm cancelamento após 20 segundos; retentativas reaproveitam UUID/operação, não prometem exatamente uma execução.
- Saída ou troca de sessão limpa formulário privado e estado visual; resposta antiga não desconecta uma nova conta nem repõe cache privado.

## Evidências
- **218 testes em 30 arquivos passaram, sem rejeições não tratadas**. Os 14 testes adicionais cobrem concorrência de envio/edição/exclusão, leitura atrasada, troca de conta, saída durante envio, coalescimento, confirmação explícita, recarga offline, edição parcial, busca isolada e transição inválida.
- Compilação automática registrou `build OK`; nenhum framework, dependência ou motor paralelo adicionado.
- Conferência Playwright com HTML produzido pelo compilador real, entrada de auditoria explícita e tabelas clínicas existentes. Apenas a página HTML foi interceptada: contas e API de registros usaram serviços reais, sem simulação de respostas. Nenhuma versão de projeto foi regravada.
- Conta temporária criada pela tela; dois atendimentos de 125,50 e 250,50 persistiram após recarga: contagem 2, soma 376, média 188. Edição para 225,50: soma 476, média 238.
- Terceiro atendimento criado e editado sem rede; recarga offline preservou versão final de 150,00. Retorno de conexão enviou a fila: contagem 3, soma 626, média 208,67. Outro navegador entrou pela tela e leu os mesmos dados em 351×554.
- Busca não vazou para segunda tela; avanço Triagem→Em consulta atualizou o filtro e apareceu no outro aparelho após retorno de foco. Exclusão das três linhas confirmada após recarga nos dois contextos: 0, 0 e média ausente. Zero erros JavaScript; celular sem extravasamento horizontal.
- Capturas temporárias conferidas em `/tmp/browser/block-three/`; não são novas telas permanentes nem nova geração por IA. A duplicação do nome de aba nesse contrato é proposital para testar isolamento, não um novo menu entregue.
- Duas contas temporárias removidas por IDs/email/projeto exatos; conferência final retornou zero contas e zero registros de teste. Nenhuma publicação.

## Bloco 3 NÃO concluído integralmente
- Relações reais entre entidades, checklist vinculado, anexos seguros e alertas operacionais **continuam sem execução neste fluxo**, bloqueados por `planningHold`. A declaração dessas capacidades no contrato não prova implementação.
- Compartilhamento de dados entre equipes, conflitos entre aparelhos/abas e paginação além das 1.000 linhas carregadas não foram implementados. Métricas refletem registros carregados, não um agregado ilimitado do servidor.
- Perguntas→nova leitura do Bloco 1, calibração visual do plano LocaMaq e criação completa pelo Criador não foram novamente validadas. Resultado em produção depende de publicação, não realizada.
- Jogos e 3D ficam fora desta etapa conforme pedido. Não há evidência de superioridade universal sobre outras ferramentas, risco zero ou perfeição permanente; afirmações anteriores nesse sentido não são sustentadas pelos testes.

## Veredito
Runtime existente reforçado e fluxo conectado validado. **Não certificar o Bloco 3 como 100% concluído enquanto as capacidades operacionais acima permanecerem ausentes.**
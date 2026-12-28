# Bloco 1 — correções e limites comprovados

## Implementado em 30/11/2026
- Especificação de negócio versionada no contrato existente: requisitos com evidência literal e referências, relações many-to-one, itens de checklist, intenção de anexos e alertas com operandos tipados. Esses objetos não são execução, FK nem upload instalado.
- Todas as telas operacionais de contratos novos exigem composição. Contratos antigos continuam legíveis. Árvore, campos, tipos, opções, capacidades, evidências e referências são validados; normalização que alteraria campos/tipos não certifica a resposta.
- Cobertura exige representar as cláusulas do pedido inteiro. Isso detecta omissões de trechos, mas não prova compreensão semântica perfeita dentro de cada trecho.
- Planejador mantém GPT-5.4 mini, streaming, prazo de 25 segundos e zero repetição automática. Declarações precedem referências; entrada longa é recusada, não cortada silenciosamente.
- Reparos nativos auditáveis limitados a evidência literal/capitalização, zonas para dados já declarados, referências relacionais de campos existentes e telas form/detail explicitamente referenciadas a listas inequívocas. Não inventam entidade, campo, opção, limiar, fórmula ou destino arbitrário. Categorias ficam em planningRepairs.
- Perguntas pausam a fila sem consumir reparos. Respostas explícitas do dono retomam o mesmo job, verificando titularidade e versão concorrente. Interface mostra pendências e permite responder.
- Migração/entrega rechecadas por uma única trava. Capacidades não instaladas, inclusive nova composição ainda não consumida pelo sintetizador, não são entregues como prontas. Falha/saída da construção não dispara mensagem de sucesso.

## Evidência real
- Várias respostas reais do GPT-5.4 mini foram rejeitadas: referências divergentes, checklist incorreto, dados sem zona, conteúdo sem evidência e destinos form/detail ausentes. Ajustes de instrução isolados não resolveram consistentemente.
- A última resposta real, capturada integralmente apenas em arquivo temporário, foi **revalidada offline após o último reparo**, sem outra inferência ou cobrança. Foi aceita com quatro categorias de reparos: referenced_entity_screen, literal_copy_reference, missing_data_zone, relation_field_reference.
- Cinco entidades preservadas: Máquinas, Clientes, Contratos, Vistorias, Itens de vistoria; 18 telas após materialização dos destinos de formulário/ficha. Relações, checklist, intenção de fotos e comparação horímetro/revisão estão na especificação.
- Isso NÃO foi aceitação da resposta original intacta, nova execução do planejador após a última alteração ou criação de SaaS em produção.
- **188 testes passaram em 28 arquivos** do SaaS; compilação automática mostrou build OK após as últimas alterações de código.
- Nenhuma tabela nova, conta de aplicativo, versão de projeto ou publicação foi criada nesta validação. Não houve teste autenticado na interface do ciclo pergunta→resposta→nova leitura; esse fluxo tem implementação, mas ainda não evidência de ponta a ponta.

## Veredito
O Bloco 1 avançou substancialmente, mas **não está certificado 100% nem universalmente perfeito**. O modelo ainda demonstrou inconsistência real; a especificação aceita exigiu reparos nativos e o fluxo de perguntas precisa de conferência autenticada. Relações executáveis, upload seguro, checklists e alertas operacionais, consumo da composição e validação de produção pertencem aos próximos blocos. Nenhum processo de atualização permanente ou consulta automática ao mundo atual foi instalado; disponibilidade atual do modelo foi conferida, não sua onisciência.
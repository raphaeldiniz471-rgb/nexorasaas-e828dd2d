# Correção raiz de fidelidade do Site Builder

## Diagnóstico confirmado

- O fluxo real de WEBSITE entra em `pipelineRouter` e chama `chatBuilder`.
- Com a IA opcional desligada, a geração usa o motor nativo; melhorar somente o prompt do modelo não corrige esse caminho.
- O motor de especificação roda dentro do NGE, mas o HTML salvo pode ser substituído por outro fallback que não recebe a mesma especificação.
- O portão final pode reprovar e, ainda assim, a versão é criada e a resposta retorna sucesso.
- A prévia e a publicação aplicam heurísticas que removem seções, ocultam depoimentos além do quarto e limitam imagens editoriais.
- A composição converte `process/experience` em continuação de “Sobre”, contrariando solicitações explícitas.
- A versão BLACK CROWN persistida prova a perda: os 6 serviços sobreviveram, mas sumiram textos literais do hero/Sobre/CTA, 3 barbeiros, depoimentos, processo, mensagem do WhatsApp e parte dos horários.

## Implementação

1. Criar uma única especificação imutável imediatamente após a captura do prompt e compartilhá-la com planner, motor nativo, fallback, pós-processamento, persistência e preview.
2. Remover filtros destrutivos e ampliar a extração para seções, ordem, textos literais, serviços, preços, pessoas, etapas, depoimentos, horários, CTAs, mensagens, navegação, mídia e quantidades.
3. Fazer a arquitetura obrigatória nascer dessa especificação; jornada, nicho e design só poderão preencher decisões não definidas pelo usuário.
4. Corrigir a composição para manter `process/experience`, todos os itens, CTAs por item, textos e quantidades sem cortes.
5. Fazer o fallback consumir a mesma especificação, sem substituir uma geração completa por HTML reduzido.
6. Tornar sanitização e organização não destrutivas para seções e itens protegidos; remover tetos fixos de depoimentos e imagens quando o usuário pediu mais.
7. Substituir presença textual aproximada por rastreamento estrutural por requisito, com cardinalidade, ordem, atributos e localização no HTML.
8. Executar `GENERATE → VALIDATE → REPAIR → VALIDATE`; requisito obrigatório ainda ausente bloqueará criação de versão, conclusão e publicação.
9. Registrar diagnóstico seguro por etapa: recebido, extraído, planejado, composto, persistido e renderizado, sem gravar o prompt completo em logs.
10. Criar regressão completa BLACK CROWN no mesmo caminho do Site Builder e conferir o HTML persistido e o preview.

## Validação

- Testes unitários de extração, especificação, composição, reparo e validação estrutural.
- Teste integrado BLACK CROWN cobrindo todas as seções, 6 serviços, 3 barbeiros, 4 depoimentos, 4 etapas, horários, CTAs e mensagem do WhatsApp.
- Comparação de hashes/contagens entre HTML aprovado, persistido, recuperado e renderizado.
- Verificação visual do preview em desktop e celular.
- Testes seletivos, checagem de tipos e confirmação de build sem erros.

## Fora do escopo

- Não alterar autenticação, billing, créditos, usuários, isolamento de dados, domínios ou outros tipos de projeto além do necessário para impedir uma entrega WEBSITE inválida.
- Não criar um pipeline paralelo nem resolver a causa apenas adicionando instruções ao prompt.

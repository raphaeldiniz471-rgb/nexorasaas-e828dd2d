# Slides AI integrado ao Assistente Nexora

## Objetivo
Transformar pedidos de apresentação feitos no chat em apresentações reais, editáveis e exportáveis, sem criar uma ferramenta principal separada. O Assistente continua sendo a entrada e entrega o arquivo pronto na conversa.

## Implementação
1. **Roteamento interno**
   - Registrar criação e edição de apresentações no Capability Router.
   - Diferenciar slides de apostilas/PDFs; remover o fallback que hoje transforma slides em apostila.
   - Executar o roteamento antes da reserva de créditos.

2. **Presentation Engine**
   - Criar modelo próprio de apresentação: tema, formato, slides, layouts, elementos, notas e fontes.
   - Gerar roteiro, hierarquia visual e conteúdo a partir do pedido, contexto do chat, curso ou projeto.
   - Aplicar layouts variados e auditoria de legibilidade, contraste, excesso de texto, coerência e repetição.

3. **Imagens e rastreabilidade**
   - Reutilizar a pesquisa licenciada existente, mantendo URL de origem, autor e licença quando disponíveis.
   - Não afirmar licenciamento quando a fonte não fornecer essa informação.
   - Evitar repetição de imagens dentro da mesma apresentação.

4. **Persistência, segurança e créditos**
   - Adicionar tabelas de apresentações, versões, trabalhos, eventos e imagens, vinculadas ao usuário e Workspace.
   - Aplicar permissões reais no backend, RLS, histórico imutável e autosave.
   - Usar exclusivamente o Credit Engine central com reserva idempotente, confirmação e estorno em falha.

5. **Editor interno e modo apresentação**
   - Abrir a apresentação pelo link entregue no chat, sem adicionar aba principal.
   - Editor responsivo com lista de slides, canvas 16:9, propriedades, texto, imagens, ordem, duplicação e exclusão.
   - Edição por comando natural, versões, desfazer/refazer, notas do apresentador e modo tela cheia.

6. **Exportação e entrega**
   - Exportar PDF de slides, PPTX editável e imagens por slide.
   - Anexar o resultado no chat e oferecer abertura imediata no editor.
   - Reutilizar o sistema de arquivos do Assistente para entrega idempotente.

7. **Integrações e validação**
   - Integrar criação a partir de aulas, documentos, projetos e conversas sem duplicar os motores existentes.
   - Testar criação, edição, autosave, restauração, exportação, entrega no chat, RLS, créditos e recuperação de falha.
   - Validar editor e modo apresentação em desktop e celular.

## Limites de fidelidade
- Busca pelo Google só será usada quando houver configuração oficial disponível; sem ela, o sistema usa fontes licenciadas já suportadas e registra a origem real.
- Não serão exibidas imagens, licenças, exportações ou execuções simuladas.

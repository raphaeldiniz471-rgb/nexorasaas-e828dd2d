# Plano: Nexora Document Creation System

## Resultado
O usuário pede "Crie uma apostila completa sobre X" no Assistente (ou em uma nova área **Documentos**). A Nexora planeja, pesquisa, escreve por partes, ilustra, diagrama, revisa, corrige e entrega um PDF com várias páginas. Tudo fica salvo e pode ser editado depois por comandos como "adicione cinco exercícios neste capítulo".

## Antes de começar (bloqueio atual)
Hoje o espaço de trabalho atingiu o limite de gastos com IA. Sem aumentar esse limite, a geração real de texto não roda. O sistema será construído e testado com partes que não dependem de IA. A validação completa acontece quando o limite for liberado.

## Como vai funcionar

```text
Pedido -> Document Brain -> Planejamento (esqueleto) -> Pesquisa (fontes)
 -> Conteúdo por blocos (capítulo a capítulo) -> Pedagogia (nível)
 -> Imagens + Visuais + Mapas mentais + Exercícios
 -> Modelo do documento -> Planejador de páginas -> Layout + Design
 -> Renderização por página -> PDF -> Auditoria -> Correção só do que falhou
```

- **Uma execução por documento**, com etapas QUEUED, PLANNING, RESEARCHING, CREATING, VISUALIZING, LAYOUT, RENDERING, AUDITING, CORRECTING, COMPLETED e FAILED. O progresso real aparece na tela.
- **Retomada:** se uma etapa falhar, a execução continua da última etapa salva e não recomeça do zero.
- **Economia:** cada bloco guarda uma "impressão digital". Só é refeito o que mudou: capítulo, imagem ou página.
- **Versões:** cada edição cria v2, v3 etc. e reaproveita os blocos que não mudaram.
- **Sem invenção:** pesquisa com fontes registradas (conteúdo → informação → fonte). Imagens reais com origem e licença, vindas do banco de mídia e Openverse que já existem. Sem fonte, o sistema avisa em vez de inventar.

## Etapas de construção
1. **Banco de dados**: documentos, versões, capítulos/aulas/seções, blocos de conteúdo, assets com uso e origem, mapas mentais, visuais, exercícios/respostas, referências, páginas, execuções/etapas, auditorias/erros e arquivos finais. RLS por dono e workspace, e armazenamento privado para os PDFs.
2. **Motores** em `src/lib/documents/` (um módulo por motor, sob um orquestrador único). Reaproveitam o gerador atual de PDF com mapa mental, o contrato de pedido e o motor de IA do Assistente. Nada paralelo.
3. **Job Manager**: fila com claim, retry limitado, idempotência e execução em etapas curtas, para não esbarrar no tempo limite do servidor. Usa o runtime de automação já existente.
4. **Design System + Layout + Render + PDF**: tipografia, grid, margens, cabeçalho/rodapé e numeração. Tipos de página: capa, sumário, aula, texto+imagem, linha do tempo, mapa mental, tabela, comparação, exercícios, gabarito, referências e conclusão. Checagem de sobreposição, corte e páginas vazias ou lotadas.
5. **Quality + Auto-Correction**: auditoria de conteúdo, visual, documento e arquivo. Cada problema volta ao módulo responsável e só aquela parte é refeita, com no máximo 2 tentativas.
6. **Workspace do documento** (nova página `/documentos` e `/documentos/$id`): estrutura, capítulos, páginas em miniatura, imagens, mapas, exercícios, referências, versões, progresso e download. Campo de edição inteligente que localiza a parte certa e cria uma nova versão.
7. **Integração com o Assistente**: pedidos de apostila, guia ou livro abrem uma execução e mostram progresso e link para o workspace. Continua valendo o nível Médio ou acima e o débito de créditos pelo motor central.

## Validação
- Testes automáticos do planejador de páginas, do layout, do PDF, da auditoria, da retomada e da regeneração parcial.
- Com o limite de IA liberado: gerar "História do Brasil – ensino médio" e mais 2 temas, baixar os PDFs e conferir páginas, mapa clicável, imagens com fonte, exercícios e gabarito. Depois, editar um capítulo e confirmar que só ele foi refeito.

## Detalhes técnicos
- Modelo de IA: gateway atual do Assistente (`generateContent`), com geração por capítulo em JSON pequeno e validação por bloco.
- PDF: evolução de `mindmap-pdf.server.ts` para um renderizador por página compatível com Worker (sem bibliotecas nativas).
- Etapas executadas por server functions/rotas de worker em passos, com estado persistido após cada etapa.

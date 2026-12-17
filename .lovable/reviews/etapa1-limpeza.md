# Relatório da Etapa 1 — Nexora IA Builder

Data: 17/12/2026 (UTC). Somente Blocos 1 e 2; nada publicado e Etapa 2 não iniciada.

## Resultado e limites
O Criador agora chama o Motor V2 sem recorrer ao gerador antigo ou à geração genérica de HTML por IA externa. Reprovação retorna erro e solicita liberação da reserva de créditos. Quatro dos cinco arquivos antigos foram excluídos; o quinto foi preservado porque ainda tem uso indireto. Isso NÃO significa um compilador universal concluído: o Motor V2 ainda contém seus renderizadores específicos, e a unificação de edição/validação global pertence aos Blocos 3 e 4.

Preciso corrigir as garantias dadas na conversa: não é possível certificar “cada caractere”, “394 tabelas reais” ou “100% perfeito” por buscas de texto. O levantamento antigo contava referências literais `.from(...)`, inclusive buckets e arquivos fora do IA Builder, não tabelas comprovadas no banco. Git limpo não prova integridade; testes parciais não provam segurança global. Nenhuma dessas alegações é uma evidência deste relatório.

## Execução e testes por bloco
Comando: `bunx vitest run --maxWorkers=2`.

| Momento | Arquivos aprovados | Testes aprovados | Ignorados | Duração | Saída |
|---|---:|---:|---:|---:|---:|
| Antes do Bloco 1 | 371 | 2524 | 1 arquivo / 4 testes | 106,15 s | 0 |
| Depois do Bloco 1 / antes do Bloco 2 | 371 | 2524 | 1 arquivo / 4 testes | 93,52 s | 0 |
| Depois do Bloco 2 | 370 | 2517 | 1 arquivo / 4 testes | 94,50 s | 0 |

Nenhum teste concluído falhou. Uma primeira execução perdeu o ambiente antes de retornar; ela não foi usada como evidência. A execução inicial foi refeita e terminou com saída 0 antes de editar.

A diferença de 7 testes é explicada: retirados 10 testes exclusivos do gerador eliminado (4 + 3 + 3) e adicionadas 3 verificações de extinção/importações/ausência de fallback. Os demais testes de restrições visuais foram preservados. Testes ignorados já estavam assim antes; não foram usados como aprovações.

Verificações de tipos `oj typecheck -b --noEmit` concluíram com saída 0 após cada bloco. O log da plataforma registrou `build OK` após as mudanças de código. Estes testes cobrem lógica e contratos existentes, não equivalem a criação real autenticada, acessibilidade/SEO universais ou segurança certificada.

## Bloco 1
Arquivo modificado: `src/lib/ai-builder.functions.ts`.
- Removidas as chamadas a `buildSemanticSiteHtml`, `repairSiteStructure` e `runWithQualityGate`/`aiGateway.generate` para geração genérica de HTML.
- Removido o contexto do gerador substituto e seu pós-processamento/injeções na entrega do Criador.
- Toda geração que chega ao compilador chama o Motor V2, mesmo com a flag anterior desligada.
- Falha de qualquer tipo chama o estorno e encerra, sem substituir o pedido por página institucional antiga. O retorno específico de SaaS e sites continua existente.
- O código interno dos compiladores modernos, APIs transacionais, tabelas, publicação e editores não foi alterado.
- Permanecem auxiliares mortos e preparo legado dentro do grande arquivo; não foi feita uma reconstrução global.

## Bloco 2 — dependências e exclusões
A busca abrangeu fontes/importações e referências textuais no repositório, com verificação dos consumidores diretos. Uma busca não prova ausência absoluta de referência dinâmica construída em tempo de execução; por isso não houve remoção indiscriminada.

| Arquivo | Evidência de dependência antes da mudança | Decisão |
|---|---|---|
| `src/lib/site-orchestrator.server.ts` | Nenhum importador de código encontrado | Excluído |
| `src/lib/site-map-intelligence.server.ts` | Nenhum importador de código encontrado | Excluído |
| `src/lib/website-semantic-fallback.server.ts` | Criador e três testes; Criador desconectado no Bloco 1 | Excluído junto aos testes exclusivos |
| `src/lib/website-section-layouts.server.ts` | Gerador substituto e teste de layout | Excluído junto ao consumidor antigo |
| `src/lib/testimonials-generator.ts` | Gerador substituto e `ui-composer.server.ts` | PRESERVADO: `ui-composer` permanece usado por pipelines/validadores de sistemas |

Não seria correto apagar o quinto arquivo e apenas remover seus imports: há quatro chamadas a suas funções no `ui-composer`. Desativá-las exigiria decidir como tratar os consumidores antigos e seus testes. Não alterei esse caminho fora do escopo. O antigo gerador de depoimentos ainda existe nele e não está certificado como adequado.

Correção adicional da auditoria anterior: `injectBriefingTestimonials` no Criador lia depoimentos fornecidos no pedido; não era ele que importava o banco de depoimentos inventados. O gerador inventado estava nos outros consumidores acima.

## Registro completo de arquivos do projeto
### Modificados
- `src/lib/ai-builder.functions.ts` (Bloco 1).
- `src/lib/visual-intent/__tests__/visual-differentiation-v4.test.ts` (apenas bloco de testes do renderizador excluído e import).
- `AGENTS.md` (regra curta da autoridade do gerador).
- `roadmap.md` (resultado, limites e aprovação pendente).
### Removidos
- `src/lib/site-orchestrator.server.ts`.
- `src/lib/site-map-intelligence.server.ts`.
- `src/lib/website-semantic-fallback.server.ts`.
- `src/lib/website-section-layouts.server.ts`.
- `src/lib/__tests__/native-copy-fallback.test.ts`.
- `src/lib/__tests__/section-layout-director.test.ts`.
### Criado
- `src/lib/__tests__/legacy-site-extinction.test.ts`: impede reintrodução dos arquivos/imports antigos e verifica que o Criador não volta ao fallback.
### Anotações persistentes, fora do código
- Corrigida a memória de anti-repetição que afirmava que `testimonials-generator.ts` já havia sido removido.
- Registradas as garantias de migração pedidas pelo dono e seu índice.
- Cópias originais, logs, pacote e este relatório salvos em Files.

## Créditos — o que foi e não foi comprovado
Foi lida a função real `public.credit_release` no Lovable Cloud (somente SELECT da definição). Ela bloqueia a linha com `FOR UPDATE` e, para operações já `RELEASED` ou `CONSUMED`, responde como duplicada sem nova liberação. Isso é evidência de proteção contra duas liberações da mesma reserva e contra estornar uma operação consumida.

Nenhuma migração ou cobrança real foi feita. Não executei uma geração autenticada com falha, concorrência de duas mensagens, perda de resposta ou estorno real na carteira. Portanto NÃO garanto cobrança/estorno corretos em todos esses cenários.

Há limites adicionais na implementação existente: `releaseCredits` pode retornar `ok:false` sem lançar erro e o Criador não confere esse valor antes de dizer que estornou. A RPC evita restaurar grants vencidos, mas sua contagem de valor restaurado precisa de verificação controlada. Essas condições não foram corrigidas nem certificadas neste bloco; uma confirmação financeira completa depende de testes controlados e possíveis ajustes, não de promessas.

## Backup e rollback
Referência anterior: `43009567ddd7c47efcb1b5a416044506dc63a66a`.
Bloco 1 salvo separadamente: `0e1112327`.
Bloco 2 salvo: `5c1746094`.
O pacote contém originais de todos os arquivos de código modificados/removidos, roadmap e AGENTS, mais os três logs completos. Não contém dependências nem metadados `.git`.

Para retornar o código desta etapa, restaurar apenas os caminhos listados com `git restore --source=43009567d -- <caminhos>` ou usar as cópias do pacote; depois rodar novamente tipos e testes. Não usar reset global, não apagar dados. O backup foi guardado antes de mudar o código (AGENTS original também obtido do commit anterior). Não foi testado um rollback em produção; como nenhuma tabela/dado foi alterado, não existe migração de dados a desfazer nesta etapa.

## Pendências que impedem declarar perfeição
1. Quinto arquivo preservado por uso indireto; precisa de decisão sobre consumidores antigos.
2. Garantia financeira fim a fim e mensagens verdadeiras quando o estorno falha precisam de validação própria.
3. Criação real autenticada com falha não foi exercitada nesta rodada.
4. Blocos 3 e 4 ainda não iniciados: edição unificada, testes reais de funcionalidades, acessibilidade por teclado/semântica, SEO por tipo de projeto, segurança/isolamento e prévia versus publicado.
5. O Motor V2 não virou um compilador universal em quatro exclusões; permanecem módulos específicos e compatibilidade antiga.

A Etapa 2 fica parada até aprovação deste relatório. Os Blocos 1 e 2 têm evidências automatizadas; a Etapa 1 é uma entrega parcial/condicionada às pendências acima, não um selo de “100% perfeito”.

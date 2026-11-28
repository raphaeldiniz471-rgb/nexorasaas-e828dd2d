# Etapa 1 — contrato semântico

## Implementado
- Contrato `nexora.semantic.v1` com telas, caminhos, propósito, referências a cadastros/campos, blocos textuais com origem, ações e perguntas.
- Esquema limitado e estrito: rejeita chaves de código, referências inválidas, telas duplicadas, dados de cadastros em telas públicas, métricas incompatíveis e conteúdo público sem evidência literal do pedido original.
- Entidades e campos explícitos usam o leitor existente de `structure.ts`; campos declarados não podem desaparecer na resposta da IA.
- Uma chamada do planejador existente, com o mesmo modelo e prazo, sem repetição automática; erro mantém a leitura nativa. O contrato vai à fila existente e ao `#nx-data`.
- Sem novo executor, tabela, permissões ou alteração de layout. Ações do contrato são intenções, não implementação de regras de negócio.

## Verificação
40 testes aprovados em oito arquivos: contrato, planejador com transmissão simulada, fila plan→screens, persistência no HTML, fallback, guardião, campos declarados e CRUD existente. O sinal de compilação mais recente confirmou `build OK`.

## Limites
- Nenhum contrato real da IA foi obtido nesta validação. A primeira chamada recebeu HTTP 400; uma chamada diagnóstica posterior com o mesmo esquema recebeu HTTP 402/payment_required. Não foram feitas novas inferências após esse bloqueio. A causa específica do primeiro 400 permanece não comprovada.
- Os testes da transmissão e da fila usam resposta controlada; não são prova de execução em produção ou de criação autenticada de um projeto real.
- O planejador atual continua usando Gemini; não foi trocado por Claude.
- O novo contrato ainda não desenha suas telas. A integração desta etapa é preparação para o compilador nativo da etapa 2; o visual legado, as etapas de desenho por IA e os dados de demonstração existentes não foram removidos.
- O esquema geral admite as três intenções futuras, mas este fluxo integrado é exclusivamente SaaS; sites/aplicativos não foram migrados nesta etapa.
- Não há garantia de acabamento alto para qualquer nicho: isso exige as demais etapas e avaliação real de fluxos, segurança e telas.
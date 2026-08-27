---
name: Demo Content Mode
description: Prompt simples sem fatos reais gera site preenchido com dados fictícios de exemplo em vez de seções removidas.
type: feature
---
Quando o prompt é simples (<= 25 palavras, sem serviços/diferenciais listados) e o usuário não forneceu nenhum fato verificável (telefone, e-mail, preço, número, depoimento), ativa-se `demoContent` em `SemanticContext` (`isDemoContentMode` em `src/lib/prompt-intelligence/semantic-interpreter.ts`).

Efeitos:
- Todas as seções passam a `render`/`adapt` (inclusive preços, depoimentos, localização, equipe, cases).
- A diretiva instrui o gerador a preencher com dados fictícios realistas, sinalizados como conteúdo de demonstração no rodapé; proibido lorem ipsum/placeholder/"em breve".
- `auditUnknownFacts` retorna vazio (`ledger.demoMode`) e o auditor converte `INVENTED_*`/`UNKNOWN_FACT*` em `DEMO_CONTENT_*` com severidade LOW → não dispara SAFE_FALLBACK.
- Toast no AI Builder: "Preenchemos o site com dados fictícios de exemplo. Envie seus dados reais para substituí-los."

Exceção: se o usuário proíbe invenção (constraint forbid: fake-reviews/pricing/invent) ou envia qualquer fato real, o modo demo desliga e o bloqueio de fatos sem origem volta integralmente.

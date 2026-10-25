---
name: Zero dependência Lovable
description: Proibições absolutas de uso de IA/infra Lovable em runtime
type: constraint
---
PROIBIDO em runtime de produção:
- LOVABLE_API_KEY / ai.gateway.lovable.dev
- createLovableAiGatewayProvider, lovable AI image gen, embeddings Lovable
- AI Actions, AI Builder, agentes Lovable, lovable/agents/*
- Qualquer chamada que consuma créditos Lovable

OBRIGATÓRIO:
- Gateway próprio Nexora roteando OpenAI / Anthropic via chaves da Nexora (OPENAI_API_KEY, ANTHROPIC_API_KEY). PROIBIDO Google/Gemini.
- Geração de imagens via provider externo (OpenAI Images / Replicate / Stability)
- Banco/auth/hosting podem permanecer enquanto desacoplados; substituíveis

**Why:** usuário exige independência total — se Lovable sumir, Nexora continua.

EXCEÇÃO autorizada pelo usuário (out/2026): a Planta Baixa de aplicativos usa o Lovable AI Gateway (LOVABLE_API_KEY), cobrando créditos do workspace.

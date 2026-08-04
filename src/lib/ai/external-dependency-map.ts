/**
 * NEXORA — MAPEAMENTO DE DEPENDÊNCIAS DE IA EXTERNA (AUDITORIA FORENSE)
 * Data: 2026-08-04
 * 
 * OBJETIVO: Este documento lista todas as dependências funcionais de IA externa
 * mapeadas antes da remoção, conforme instrução de implementação definitiva.
 */

export const EXTERNAL_AI_DEPENDENCIES = {
  sdks: [
    "ai (AI SDK Core)",
    "@ai-sdk/openai",
    "@ai-sdk/anthropic",
    "@ai-sdk/openai-compatible",
    "@ai-sdk/react"
  ],
  providers: [
    "OpenAI (GPT-4o, GPT-4o-mini, gpt-image-1)",
    "Anthropic (Claude 3.5 Sonnet, Claude 3.5 Haiku)"
  ],
  gateways: [
    "src/lib/ai/gateway.server.ts (Roteador Central)",
    "src/lib/ai-gateway.server.ts (Legacy/Blocked Proxy)"
  ],
  orchestration: [
    "src/lib/ai-orchestrator.server.ts (Análise de complexidade e recomendação de modelos)",
    "src/lib/nexora-core.server.ts (Ponto de entrada único para geração de objetos)",
    "src/lib/brain-inference-engine.server.ts (Orquestrador de cérebros especialistas)"
  ],
  features_impacted: [
    {
      feature: "Geração de Projetos SaaS (Application Builder)",
      files: ["src/lib/system-spec.server.ts", "src/lib/system-blueprint.server.ts"],
      reason: "Depende de IA complexa para interpretar prompts e modelar arquitetura/banco."
    },
    {
      feature: "Geração de Criativos e Anúncios",
      files: ["src/lib/creatives-ai.functions.ts"],
      reason: "Usa IA para copywriting e roteirização de vídeos."
    },
    {
      feature: "Geração de Vídeos (Spec)",
      files: ["src/lib/video-engine.functions.ts"],
      reason: "Usa IA para decidir cenas, transições e animações Remotion."
    },
    {
      feature: "Assistente de Insights e Chatbot",
      files: ["src/lib/assistant.functions.ts", "src/lib/chatbot-brain.functions.ts", "src/routes/api/assistant-chat.ts"],
      reason: "Processamento de linguagem natural e análise de dados da conta."
    },
    {
      feature: "Apoio ao Suporte",
      files: ["src/lib/nx-ai-support.functions.ts"],
      reason: "Respostas automáticas baseadas em base de conhecimento."
    },
    {
      feature: "Quality Brain (Validação Semântica)",
      files: ["src/lib/quality-brain.server.ts", "src/lib/quality-gate.server.ts"],
      reason: "IA avalia a qualidade do output de outras IAs."
    },
    {
      feature: "Banco de Referências Visuais",
      files: ["src/lib/visual-reference-bank.server.ts"],
      reason: "Usa IA de visão para analisar e catalogar referências visuais."
    },
    {
      feature: "Geração de Nomes de Marca",
      files: ["src/lib/site-brand-engine.server.ts"],
      reason: "Cria nomes comerciais criativos por nicho."
    },
    {
      feature: "Geração de Imagens de Registro",
      files: ["src/lib/business-logic.functions.ts"],
      reason: "Chama DALL-E (via OpenAI) diretamente para imagens de produtos/entidades."
    }
  ],
  env_vars: [
    "OPENAI_API_KEY",
    "ANTHROPIC_API_KEY",
    "LOVABLE_API_KEY"
  ]
};

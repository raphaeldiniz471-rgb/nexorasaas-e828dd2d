import { Hammer, Palette, Contact, MessageSquare, Bot, BookOpen, Plug, BarChart3, Database, Lock } from "lucide-react";

export type SubBrain = {
  id: string;
  name: string;
  icon: typeof Hammer;
  objective: string;
  responsibilities: string[];
  flows: string[];
  services: string[];
  apis: string[];
  ai: string[];
  modules: string[];
};

export const SUB_BRAINS: SubBrain[] = [
  {
    id: "projects", name: "Criador de Projetos", icon: Hammer,
    objective: "Gerar sites, páginas de venda e sistemas a partir de prompt do usuário.",
    responsibilities: ["Interpretar intenção", "Gerar SystemSpec", "Renderizar UI", "Publicar site"],
    flows: ["Prompt → IntentionParser → EntityBuilder → StateEngine → SystemSpec → Render"],
    services: ["ai_builder_projects", "ai_builder_versions", "system_specs", "published_sites"],
    apis: ["OpenAI", "Gemini", "Anthropic", "Lovable AI Gateway"],
    ai: ["GPT-4/5", "Gemini 2.5", "Claude Sonnet"],
    modules: ["site-generator", "system-spec", "site-brain", "ui-composer"],
  },
  {
    id: "creatives", name: "Criador de Criativos", icon: Palette,
    objective: "Produzir imagens, criativos, artes visuais e vídeos sob demanda.",
    responsibilities: [
      "Gerar imagens",
      "Refinar prompts",
      "Persistir jobs",
      "Video Generation Engine (roteiro, cenas, timeline, animações, transições, legendas, CTA, renderização via create-video)",
    ],
    flows: [
      "Job pending → claim → gerar → persistir → notificar",
      "Prompt vídeo → roteiro → cenas → timeline → Remotion spec → render (create-video)",
    ],
    services: ["nexora_creative_jobs", "nexora_creative_references", "site-media"],
    apis: ["OpenAI Images", "Gemini Image", "Lovable AI", "Remotion / create-video"],
    ai: ["gpt-image", "gemini-image", "nano-banana", "video-engine"],
    modules: ["render-queue", "render-pipeline", "creatives-ai", "video-engine"],
  },
  {
    id: "crm", name: "CRM", icon: Contact,
    objective: "Gerir clientes, projetos, atividades e pagamentos.",
    responsibilities: ["Registrar clientes", "Kanban de projetos", "Timeline de atividades"],
    flows: ["Cliente → Projeto → Pagamento → Atividade → Agendamento"],
    services: ["crm_clients", "crm_projects", "crm_payments", "crm_activities"],
    apis: ["WhatsApp", "Mercado Pago", "Stripe"],
    ai: ["Assistente Nexora"],
    modules: ["crm", "agenda-ai", "finance-ai"],
  },
  {
    id: "messages", name: "Mensagens", icon: MessageSquare,
    objective: "Fluxo unificado de comunicação com clientes e suporte interno.",
    responsibilities: ["Conversas nx", "Templates WhatsApp", "Notificações"],
    flows: ["Mensagem → nx_conversations → nx_messages → notificação"],
    services: ["nx_conversations", "nx_messages", "wa_message_log", "wa_queue"],
    apis: ["WhatsApp Cloud API", "Meta"],
    ai: ["nx-ai-support"],
    modules: ["whatsapp", "assistant-chat"],
  },
  {
    id: "chatbot", name: "Chatbot", icon: Bot,
    objective: "Automatizar respostas e triagem via IA conversacional.",
    responsibilities: ["Interpretar mensagem", "Gerar resposta", "Escalar humano"],
    flows: ["User → LLM → resposta → registro"],
    services: ["wa_config", "wa_templates", "ai_gateway_calls"],
    apis: ["OpenAI", "Gemini", "WhatsApp"],
    ai: ["GPT-4o-mini", "Gemini Flash"],
    modules: ["whatsapp/provider", "assistant.functions"],
  },
  {
    id: "templates", name: "Templates", icon: BookOpen,
    objective: "Biblioteca de blueprints reutilizáveis (site, mensagem, criativo).",
    responsibilities: ["Armazenar modelos", "Sugerir por nicho", "Versionar"],
    flows: ["Selecionar template → adaptar → aplicar"],
    services: ["nexora_design_components", "wa_templates", "design_references"],
    apis: ["—"],
    ai: ["Design ingest"],
    modules: ["design-library", "niche-library"],
  },
  {
    id: "apis", name: "APIs", icon: Plug,
    objective: "Orquestrar integrações externas com o ecossistema.",
    responsibilities: ["Gerenciar credenciais", "OAuth", "Logs de conector"],
    flows: ["Conectar → autorizar → chamar → logar"],
    services: ["ads_connections", "user_api_keys", "connector_logs", "bank_connections"],
    apis: ["Google Ads", "Meta Ads", "Pluggy", "Mercado Pago"],
    ai: ["—"],
    modules: ["connectors", "ads-oauth", "pluggy"],
  },
  {
    id: "analytics", name: "Analytics", icon: BarChart3,
    objective: "Métricas, saúde e evolução da plataforma.",
    responsibilities: ["Coletar eventos", "Consolidar KPIs", "Relatórios"],
    flows: ["Evento → agregação → dashboard"],
    services: ["ai_gateway_calls", "audit_logs", "nexora_health_modules"],
    apis: ["Semrush"],
    ai: ["—"],
    modules: ["site-analytics", "owner-panel"],
  },
  {
    id: "database", name: "Banco de Dados", icon: Database,
    objective: "Camada de dados: Supabase, RLS, realtime, migrações.",
    responsibilities: ["Persistência", "Segurança RLS", "Backups"],
    flows: ["Migration → RLS → policies → realtime"],
    services: ["Supabase Postgres", "Storage", "Realtime"],
    apis: ["Supabase"],
    ai: ["—"],
    modules: ["supabase-admin", "system-records"],
  },
  {
    id: "security", name: "Segurança", icon: Lock,
    objective: "Proteger dados, sessões e ações críticas.",
    responsibilities: ["RLS", "Rate limit", "Auditoria", "Roles"],
    flows: ["Evento → security_events → audit_logs"],
    services: ["security_events", "audit_logs", "user_roles", "user_suspensions"],
    apis: ["—"],
    ai: ["—"],
    modules: ["verified-auth", "owner_rate_limits"],
  },
];

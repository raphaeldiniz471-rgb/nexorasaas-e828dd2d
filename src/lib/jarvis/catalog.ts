// Catálogo único das integrações do JARVIS (puro, seguro no navegador). Só campos aplicáveis a cada serviço.
export type JField = { key: string; label: string; secret?: boolean; placeholder?: string; options?: string[] };
export type JAuth = "api_key" | "oauth" | "service_account" | "internal" | "env" | "future";
export type JIntegration = {
  id: string; name: string; category: string; purpose: string; auth: JAuth;
  fields: JField[]; scopes?: string[]; envSecret?: string; testLabel: string;
};

export const J_CATEGORIES = [
  "Inteligência artificial", "Voz e áudio", "Banco de dados e infraestrutura", "Google Workspace",
  "Pesquisa e informações externas", "Mapas e deslocamentos", "Notificações", "Microsoft 365",
  "Comunicação empresarial", "Integrações próprias da Nexora", "Agente local de computador",
] as const;

const KEY: JField = { key: "api_key", label: "API Key", secret: true };
const GOOGLE_OAUTH: JField[] = [
  { key: "client_id", label: "Client ID", placeholder: "xxxx.apps.googleusercontent.com" },
  { key: "client_secret", label: "Client Secret", secret: true },
];

export const J_INTEGRATIONS: JIntegration[] = [
  { id: "openai", name: "OpenAI API", category: "Inteligência artificial", auth: "env", envSecret: "OPENAI_API_KEY", purpose: "Raciocínio, respostas, planejamento e seleção de ferramentas.", fields: [{ key: "model", label: "Modelo", options: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini"] }], testLabel: "Gera uma resposta curta" },
  { id: "openai_tts", name: "OpenAI Text-to-Speech", category: "Voz e áudio", auth: "env", envSecret: "OPENAI_API_KEY", purpose: "Transforma as respostas do JARVIS em voz.", fields: [{ key: "model", label: "Modelo", options: ["gpt-4o-mini-tts", "tts-1"] }, { key: "voice", label: "Voz", options: ["alloy", "echo", "fable", "onyx", "nova", "shimmer"] }], testLabel: "Gera um áudio de teste" },
  { id: "openai_stt", name: "OpenAI Speech-to-Text", category: "Voz e áudio", auth: "env", envSecret: "OPENAI_API_KEY", purpose: "Reconhece comandos falados (mp3, wav, webm, m4a).", fields: [{ key: "model", label: "Modelo", options: ["whisper-1", "gpt-4o-mini-transcribe"] }], testLabel: "Gera um áudio e transcreve" },
  { id: "backend", name: "Banco de dados Nexora", category: "Banco de dados e infraestrutura", auth: "internal", purpose: "Memória, histórico, preferências, tarefas e auditoria.", fields: [], testLabel: "Leitura autorizada no banco" },
  { id: "google_calendar", name: "Google Calendar", category: "Google Workspace", auth: "oauth", purpose: "Agenda, eventos, conflitos e briefings.", fields: GOOGLE_OAUTH, scopes: ["https://www.googleapis.com/auth/calendar.readonly", "https://www.googleapis.com/auth/calendar.events"], testLabel: "Valida o cliente OAuth no Google" },
  { id: "gmail", name: "Gmail", category: "Google Workspace", auth: "oauth", purpose: "Ler, classificar, resumir e rascunhar e-mails.", fields: GOOGLE_OAUTH, scopes: ["https://www.googleapis.com/auth/gmail.readonly", "https://www.googleapis.com/auth/gmail.compose"], testLabel: "Valida o cliente OAuth no Google" },
  { id: "google_drive", name: "Google Drive", category: "Google Workspace", auth: "oauth", purpose: "Pesquisar e consultar arquivos autorizados.", fields: GOOGLE_OAUTH, scopes: ["https://www.googleapis.com/auth/drive.readonly"], testLabel: "Valida o cliente OAuth no Google" },
  { id: "google_docs", name: "Google Docs", category: "Google Workspace", auth: "oauth", purpose: "Criar e consultar documentos autorizados.", fields: GOOGLE_OAUTH, scopes: ["https://www.googleapis.com/auth/documents"], testLabel: "Valida o cliente OAuth no Google" },
  { id: "brave", name: "Brave Search", category: "Pesquisa e informações externas", auth: "api_key", envSecret: "BRAVE_API_KEY", purpose: "Pesquisa na web e recuperação de fontes atuais.", fields: [KEY], testLabel: "Executa uma pesquisa simples" },
  { id: "openweather", name: "OpenWeather", category: "Pesquisa e informações externas", auth: "api_key", envSecret: "OPENWEATHER_API_KEY", purpose: "Clima e previsões para briefings.", fields: [KEY, { key: "units", label: "Unidades", options: ["metric", "imperial"] }, { key: "city", label: "Cidade padrão", placeholder: "São Paulo,BR" }], testLabel: "Consulta o clima da cidade padrão" },
  { id: "google_routes", name: "Google Maps Routes", category: "Mapas e deslocamentos", auth: "api_key", envSecret: "GOOGLE_ROUTES_API_KEY", purpose: "Rotas, distâncias e tempo de deslocamento.", fields: [KEY], testLabel: "Calcula uma rota de teste" },
  { id: "fcm", name: "Firebase Cloud Messaging", category: "Notificações", auth: "service_account", purpose: "Notificações push, lembretes e alertas.", fields: [{ key: "project_id", label: "ID do projeto Firebase" }, { key: "service_account", label: "Conta de serviço (JSON)", secret: true }], testLabel: "Valida a credencial no Google" },
  { id: "ms_graph", name: "Microsoft Graph", category: "Microsoft 365", auth: "oauth", purpose: "Outlook, calendário e arquivos Microsoft 365.", fields: [{ key: "tenant_id", label: "Tenant ID", placeholder: "common" }, { key: "client_id", label: "Client ID" }, { key: "client_secret", label: "Client Secret", secret: true }], scopes: ["User.Read", "Mail.Read", "Calendars.Read", "Files.Read"], testLabel: "Valida o app na Microsoft" },
  { id: "slack", name: "Slack", category: "Comunicação empresarial", auth: "api_key", purpose: "Resumos de canais e notificações à equipe.", fields: [{ key: "bot_token", label: "Bot Token", secret: true, placeholder: "xoxb-..." }], scopes: ["channels:read", "channels:history", "chat:write"], testLabel: "Verifica o bot (auth.test)" },
  { id: "nexora_api", name: "APIs da Nexora", category: "Integrações próprias da Nexora", auth: "internal", purpose: "Projetos, publicação e créditos da sua conta.", fields: [], testLabel: "Consulta seus projetos (somente leitura)" },
  { id: "local_agent", name: "Agente local", category: "Agente local de computador", auth: "future", purpose: "Integração futura — nenhum agente local está ativo.", fields: [], testLabel: "Indisponível" },
];

export const J_STATUS: Record<string, { label: string; tone: "muted" | "warn" | "ok" | "err" }> = {
  not_configured: { label: "Não configurada", tone: "muted" },
  pending_auth: { label: "Aguardando autorização", tone: "warn" },
  configured: { label: "Configurada", tone: "warn" },
  testing: { label: "Testando conexão", tone: "warn" },
  connected: { label: "Conectada", tone: "ok" },
  auth_error: { label: "Erro de autenticação", tone: "err" },
  permission_denied: { label: "Permissão insuficiente", tone: "err" },
  unavailable: { label: "Serviço indisponível", tone: "err" },
  disconnected: { label: "Desconectada", tone: "muted" },
};

export const findJ = (id: string) => J_INTEGRATIONS.find((i) => i.id === id);
export const maskSecret = (v: string) => (v.length <= 8 ? "••••" : `${v.slice(0, 3)}••••${v.slice(-4)}`);
export const statusFromHttp = (code: number) =>
  code === 401 ? "auth_error" : code === 403 ? "permission_denied" : code >= 500 || code === 429 ? "unavailable" : "auth_error";

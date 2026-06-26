export type Plan = "free" | "pro";
export type FieldDef = { key: string; label: string; secret?: boolean; placeholder?: string };
export type Connector = {
  id: string;
  name: string;
  category: string;
  plan: Plan;
  fields: FieldDef[];
  docs?: string;
};

const K = (key: string, label: string, secret = false, placeholder?: string): FieldDef => ({ key, label, secret, placeholder });
const APIKEY: FieldDef[] = [K("api_key", "API Key", true)];

export const CATEGORIES = [
  "Banco de Dados", "Autenticação", "Hospedagem", "Formulários",
  "Comunicação", "IA", "Analytics", "Pagamentos", "Cloud", "Armazenamento",
  "Automação", "Marketing", "CMS", "Git", "APIs", "Mapas", "SMS", "OCR",
] as const;

export const CONNECTORS: Connector[] = [
  // ===== FREE =====
  { id: "supabase", name: "Supabase", category: "Banco de Dados", plan: "free", fields: [K("url","Project URL"), K("anon_key","Anon Key", true)] },
  { id: "firebase", name: "Firebase", category: "Banco de Dados", plan: "free", fields: [K("config","Config JSON", true)] },
  { id: "sqlite", name: "SQLite (interno)", category: "Banco de Dados", plan: "free", fields: [K("db_name","Nome do banco", false, "Ex: app.db")] },

  { id: "google_login", name: "Google Login", category: "Autenticação", plan: "free", fields: [K("client_id","Client ID"), K("client_secret","Client Secret", true)] },
  { id: "github_login", name: "GitHub Login", category: "Autenticação", plan: "free", fields: [K("client_id","Client ID"), K("client_secret","Client Secret", true)] },
  { id: "microsoft_login", name: "Microsoft Login", category: "Autenticação", plan: "free", fields: [K("client_id","Client ID"), K("client_secret","Client Secret", true)] },
  { id: "email_pass", name: "E-mail e Senha", category: "Autenticação", plan: "free", fields: [K("enabled","Ativar (true/false)")] },

  { id: "deploy_nexora", name: "Deploy Nexora", category: "Hospedagem", plan: "free", fields: [K("project","Nome do projeto")] },
  { id: "custom_domain", name: "Domínio Personalizado", category: "Hospedagem", plan: "free", fields: [K("domain","Domínio (ex: site.com)")] },

  { id: "webhook", name: "Webhooks", category: "Formulários", plan: "free", fields: [K("url","URL do Webhook")] },
  { id: "smtp", name: "E-mail SMTP", category: "Formulários", plan: "free", fields: [K("host","Host"), K("port","Porta"), K("user","Usuário"), K("pass","Senha", true)] },
  { id: "google_sheets", name: "Google Sheets", category: "Formulários", plan: "free", fields: [K("sheet_id","Sheet ID"), K("api_key","API Key", true)] },

  { id: "whatsapp", name: "WhatsApp", category: "Comunicação", plan: "free", fields: [K("number","Número (com DDI)"), K("message","Mensagem padrão")] },
  { id: "telegram", name: "Telegram", category: "Comunicação", plan: "free", fields: [K("bot_token","Bot Token", true), K("chat_id","Chat ID")] },
  { id: "discord", name: "Discord", category: "Comunicação", plan: "free", fields: [K("webhook_url","Webhook URL", true)] },

  { id: "openai", name: "OpenAI", category: "IA", plan: "free", fields: APIKEY },
  { id: "gemini", name: "Gemini", category: "IA", plan: "free", fields: APIKEY },

  { id: "ga", name: "Google Analytics", category: "Analytics", plan: "free", fields: [K("measurement_id","Measurement ID")] },
  { id: "gsc", name: "Google Search Console", category: "Analytics", plan: "free", fields: [K("property_url","Property URL")] },
  { id: "meta_pixel", name: "Meta Pixel", category: "Analytics", plan: "free", fields: [K("pixel_id","Pixel ID")] },

  // ===== PRO =====
  { id: "postgres", name: "PostgreSQL", category: "Banco de Dados", plan: "pro", fields: [K("connection_string","Connection String", true)] },
  { id: "mysql", name: "MySQL", category: "Banco de Dados", plan: "pro", fields: [K("connection_string","Connection String", true)] },
  { id: "mongodb", name: "MongoDB", category: "Banco de Dados", plan: "pro", fields: [K("uri","URI", true)] },
  { id: "neon", name: "Neon", category: "Banco de Dados", plan: "pro", fields: [K("connection_string","Connection String", true)] },
  { id: "planetscale", name: "PlanetScale", category: "Banco de Dados", plan: "pro", fields: [K("connection_string","Connection String", true)] },
  { id: "turso", name: "Turso", category: "Banco de Dados", plan: "pro", fields: [K("url","URL"), K("auth_token","Auth Token", true)] },

  { id: "clerk", name: "Clerk", category: "Autenticação", plan: "pro", fields: [K("publishable_key","Publishable Key"), K("secret_key","Secret Key", true)] },
  { id: "auth0", name: "Auth0", category: "Autenticação", plan: "pro", fields: [K("domain","Domain"), K("client_id","Client ID"), K("client_secret","Client Secret", true)] },
  { id: "supabase_auth", name: "Supabase Auth", category: "Autenticação", plan: "pro", fields: [K("url","URL"), K("anon_key","Anon Key", true)] },
  { id: "firebase_auth", name: "Firebase Auth", category: "Autenticação", plan: "pro", fields: [K("config","Config JSON", true)] },
  { id: "authjs", name: "Auth.js", category: "Autenticação", plan: "pro", fields: [K("secret","Secret", true)] },

  { id: "stripe", name: "Stripe", category: "Pagamentos", plan: "pro", fields: [K("publishable_key","Publishable Key"), K("secret_key","Secret Key", true)] },
  { id: "mercadopago", name: "Mercado Pago", category: "Pagamentos", plan: "pro", fields: [K("public_key","Public Key"), K("access_token","Access Token", true)] },
  { id: "kiwify", name: "Kiwify", category: "Pagamentos", plan: "pro", fields: [K("api_key","API Key", true)] },
  { id: "hotmart", name: "Hotmart", category: "Pagamentos", plan: "pro", fields: [K("client_id","Client ID"), K("client_secret","Client Secret", true)] },
  { id: "eduzz", name: "Eduzz", category: "Pagamentos", plan: "pro", fields: APIKEY },
  { id: "asaas", name: "Asaas", category: "Pagamentos", plan: "pro", fields: APIKEY },
  { id: "paypal", name: "PayPal", category: "Pagamentos", plan: "pro", fields: [K("client_id","Client ID"), K("client_secret","Client Secret", true)] },
  { id: "pagseguro", name: "PagSeguro", category: "Pagamentos", plan: "pro", fields: [K("token","Token", true)] },

  { id: "aws", name: "AWS", category: "Cloud", plan: "pro", fields: [K("access_key","Access Key"), K("secret_key","Secret Key", true), K("region","Region")] },
  { id: "gcp", name: "Google Cloud", category: "Cloud", plan: "pro", fields: [K("service_account","Service Account JSON", true)] },
  { id: "azure", name: "Azure", category: "Cloud", plan: "pro", fields: [K("tenant_id","Tenant ID"), K("client_id","Client ID"), K("client_secret","Client Secret", true)] },
  { id: "cloudflare", name: "Cloudflare", category: "Cloud", plan: "pro", fields: [K("api_token","API Token", true)] },
  { id: "vercel", name: "Vercel", category: "Cloud", plan: "pro", fields: [K("token","Token", true)] },
  { id: "netlify", name: "Netlify", category: "Cloud", plan: "pro", fields: [K("token","Token", true)] },
  { id: "railway", name: "Railway", category: "Cloud", plan: "pro", fields: [K("token","Token", true)] },
  { id: "render", name: "Render", category: "Cloud", plan: "pro", fields: [K("api_key","API Key", true)] },

  { id: "cloudinary", name: "Cloudinary", category: "Armazenamento", plan: "pro", fields: [K("cloud_name","Cloud Name"), K("api_key","API Key"), K("api_secret","API Secret", true)] },
  { id: "s3", name: "AWS S3", category: "Armazenamento", plan: "pro", fields: [K("bucket","Bucket"), K("access_key","Access Key"), K("secret_key","Secret Key", true), K("region","Region")] },
  { id: "gcs", name: "Google Cloud Storage", category: "Armazenamento", plan: "pro", fields: [K("bucket","Bucket"), K("service_account","Service Account JSON", true)] },
  { id: "supabase_storage", name: "Supabase Storage", category: "Armazenamento", plan: "pro", fields: [K("url","URL"), K("service_role","Service Role", true)] },

  { id: "anthropic", name: "Anthropic Claude", category: "IA", plan: "pro", fields: APIKEY },
  { id: "grok", name: "Grok", category: "IA", plan: "pro", fields: APIKEY },
  { id: "deepseek", name: "DeepSeek", category: "IA", plan: "pro", fields: APIKEY },
  { id: "mistral", name: "Mistral AI", category: "IA", plan: "pro", fields: APIKEY },
  { id: "openrouter", name: "OpenRouter", category: "IA", plan: "pro", fields: APIKEY },
  { id: "replicate", name: "Replicate", category: "IA", plan: "pro", fields: APIKEY },
  { id: "elevenlabs", name: "ElevenLabs", category: "IA", plan: "pro", fields: APIKEY },
  { id: "stability", name: "Stability AI", category: "IA", plan: "pro", fields: APIKEY },

  { id: "twilio", name: "Twilio", category: "Comunicação", plan: "pro", fields: [K("account_sid","Account SID"), K("auth_token","Auth Token", true)] },
  { id: "whatsapp_business", name: "WhatsApp Business API", category: "Comunicação", plan: "pro", fields: [K("phone_id","Phone ID"), K("token","Token", true)] },
  { id: "sendgrid", name: "SendGrid", category: "Comunicação", plan: "pro", fields: APIKEY },
  { id: "mailgun", name: "Mailgun", category: "Comunicação", plan: "pro", fields: [K("domain","Domain"), K("api_key","API Key", true)] },
  { id: "resend", name: "Resend", category: "Comunicação", plan: "pro", fields: APIKEY },
  { id: "onesignal", name: "OneSignal", category: "Comunicação", plan: "pro", fields: [K("app_id","App ID"), K("api_key","API Key", true)] },
  { id: "fcm", name: "Firebase Cloud Messaging", category: "Comunicação", plan: "pro", fields: [K("server_key","Server Key", true)] },

  { id: "n8n", name: "n8n", category: "Automação", plan: "pro", fields: [K("webhook_url","Webhook URL")] },
  { id: "zapier", name: "Zapier", category: "Automação", plan: "pro", fields: [K("webhook_url","Webhook URL")] },
  { id: "make", name: "Make", category: "Automação", plan: "pro", fields: [K("webhook_url","Webhook URL")] },
  { id: "pipedream", name: "Pipedream", category: "Automação", plan: "pro", fields: [K("webhook_url","Webhook URL")] },

  { id: "posthog", name: "PostHog", category: "Analytics", plan: "pro", fields: [K("project_key","Project API Key", true), K("host","Host", false, "https://app.posthog.com")] },
  { id: "mixpanel", name: "Mixpanel", category: "Analytics", plan: "pro", fields: [K("token","Token", true)] },
  { id: "hotjar", name: "Hotjar", category: "Analytics", plan: "pro", fields: [K("site_id","Site ID")] },
  { id: "clarity", name: "Microsoft Clarity", category: "Analytics", plan: "pro", fields: [K("project_id","Project ID")] },
  { id: "plausible", name: "Plausible", category: "Analytics", plan: "pro", fields: [K("domain","Domain")] },

  { id: "google_ads", name: "Google Ads", category: "Marketing", plan: "pro", fields: [K("customer_id","Customer ID")] },
  { id: "meta_ads", name: "Meta Ads", category: "Marketing", plan: "pro", fields: [K("access_token","Access Token", true)] },
  { id: "tiktok_pixel", name: "TikTok Pixel", category: "Marketing", plan: "pro", fields: [K("pixel_id","Pixel ID")] },
  { id: "linkedin_tag", name: "LinkedIn Insight Tag", category: "Marketing", plan: "pro", fields: [K("partner_id","Partner ID")] },
  { id: "pinterest_tag", name: "Pinterest Tag", category: "Marketing", plan: "pro", fields: [K("tag_id","Tag ID")] },

  { id: "wordpress", name: "WordPress", category: "CMS", plan: "pro", fields: [K("url","URL"), K("user","Usuário"), K("app_pass","App Password", true)] },
  { id: "notion", name: "Notion", category: "CMS", plan: "pro", fields: [K("token","Integration Token", true)] },
  { id: "sanity", name: "Sanity", category: "CMS", plan: "pro", fields: [K("project_id","Project ID"), K("token","Token", true)] },
  { id: "contentful", name: "Contentful", category: "CMS", plan: "pro", fields: [K("space_id","Space ID"), K("token","Access Token", true)] },
  { id: "strapi", name: "Strapi", category: "CMS", plan: "pro", fields: [K("url","URL"), K("token","API Token", true)] },

  { id: "github", name: "GitHub", category: "Git", plan: "pro", fields: [K("token","Personal Access Token", true)] },
  { id: "gitlab", name: "GitLab", category: "Git", plan: "pro", fields: [K("token","Token", true)] },
  { id: "bitbucket", name: "Bitbucket", category: "Git", plan: "pro", fields: [K("user","Usuário"), K("app_pass","App Password", true)] },

  { id: "rest_api", name: "REST API", category: "APIs", plan: "pro", fields: [K("base_url","Base URL"), K("auth_header","Authorization", true)] },
  { id: "graphql", name: "GraphQL", category: "APIs", plan: "pro", fields: [K("endpoint","Endpoint"), K("auth_header","Authorization", true)] },
  { id: "websocket", name: "WebSocket", category: "APIs", plan: "pro", fields: [K("url","URL")] },
  { id: "mcp", name: "MCP Servers", category: "APIs", plan: "pro", fields: [K("url","URL")] },

  { id: "gmaps", name: "Google Maps", category: "Mapas", plan: "pro", fields: APIKEY },
  { id: "mapbox", name: "Mapbox", category: "Mapas", plan: "pro", fields: [K("access_token","Access Token", true)] },

  { id: "vonage", name: "Vonage", category: "SMS", plan: "pro", fields: [K("api_key","API Key"), K("api_secret","API Secret", true)] },
  { id: "twilio_sms", name: "Twilio SMS/Voz", category: "SMS", plan: "pro", fields: [K("account_sid","Account SID"), K("auth_token","Auth Token", true)] },

  { id: "gvision", name: "Google Vision", category: "OCR", plan: "pro", fields: [K("api_key","API Key", true)] },
  { id: "ocrspace", name: "OCR.space", category: "OCR", plan: "pro", fields: APIKEY },

  { id: "pagarme_pix", name: "Pagar.me PIX", category: "Pagamentos", plan: "pro", fields: [K("api_key","API Key", true)] },
];

export const findConnector = (id: string) => CONNECTORS.find(c => c.id === id);

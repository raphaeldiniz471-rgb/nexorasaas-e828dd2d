export type Plan = "free" | "pro";
export type FieldDef = { key: string; label: string; secret?: boolean; placeholder?: string };
export type Connector = {
  id: string;
  name: string;
  category: Category;
  plan: Plan;
  fields: FieldDef[];
  docs?: string;
  description?: string;
};

const K = (key: string, label: string, secret = false, placeholder?: string): FieldDef => ({ key, label, secret, placeholder });
const APIKEY: FieldDef[] = [K("api_key", "API Key", true)];

export const CATEGORIES = [
  "Banco de Dados",
  "Autenticação",
  "IA",
  "Pagamentos",
  "Analytics",
  "Deploy",
  "Comunicação",
  "Automação",
  "Domínios",
] as const;
export type Category = typeof CATEGORIES[number];

export const CONNECTORS: Connector[] = [
  // ========== Banco de Dados ==========
  { id: "supabase", name: "Supabase", category: "Banco de Dados", plan: "free", description: "Banco Postgres gerenciado + Auth + Storage.", fields: [K("url","Project URL"), K("anon_key","Anon Key", true)] },
  { id: "firebase", name: "Firebase", category: "Banco de Dados", plan: "free", description: "Realtime DB e Firestore do Google.", fields: [K("config","Config JSON", true)] },
  { id: "postgresql", name: "PostgreSQL", category: "Banco de Dados", plan: "pro", description: "Conecte seu Postgres via connection string.", fields: [K("connection_string","Connection String", true)] },
  { id: "mysql", name: "MySQL", category: "Banco de Dados", plan: "pro", description: "Conecte um banco MySQL externo.", fields: [K("connection_string","Connection String", true)] },
  { id: "mongodb", name: "MongoDB", category: "Banco de Dados", plan: "pro", description: "Banco NoSQL via URI.", fields: [K("uri","URI", true)] },

  // ========== Autenticação ==========
  { id: "google_login", name: "Google", category: "Autenticação", plan: "free", description: "Login social com conta Google.", fields: [K("client_id","Client ID"), K("client_secret","Client Secret", true)] },
  { id: "github_login", name: "GitHub", category: "Autenticação", plan: "free", description: "OAuth GitHub para devs.", fields: [K("client_id","Client ID"), K("client_secret","Client Secret", true)] },
  { id: "microsoft_login", name: "Microsoft", category: "Autenticação", plan: "free", description: "Azure AD / contas Microsoft.", fields: [K("client_id","Client ID"), K("client_secret","Client Secret", true)] },
  { id: "clerk", name: "Clerk", category: "Autenticação", plan: "pro", description: "Auth completa com UI pronta.", fields: [K("publishable_key","Publishable Key"), K("secret_key","Secret Key", true)] },
  { id: "auth0", name: "Auth0", category: "Autenticação", plan: "pro", description: "Plataforma enterprise de identidade.", fields: [K("domain","Domain"), K("client_id","Client ID"), K("client_secret","Client Secret", true)] },

  // ========== IA ==========
  { id: "openai", name: "OpenAI", category: "IA", plan: "free", description: "GPT, embeddings e DALL·E.", fields: APIKEY },
  { id: "gemini", name: "Gemini", category: "IA", plan: "free", description: "Modelos multimodais do Google.", fields: APIKEY },
  { id: "anthropic", name: "Claude", category: "IA", plan: "pro", description: "Claude da Anthropic.", fields: APIKEY },
  { id: "grok", name: "Grok", category: "IA", plan: "pro", description: "Modelo da xAI.", fields: APIKEY },
  { id: "deepseek", name: "DeepSeek", category: "IA", plan: "pro", description: "Reasoning e código.", fields: APIKEY },

  // ========== Pagamentos ==========
  { id: "stripe", name: "Stripe", category: "Pagamentos", plan: "free", description: "Cartões, assinaturas e checkout.", fields: [K("publishable_key","Publishable Key"), K("secret_key","Secret Key", true)] },
  { id: "mercadopago", name: "Mercado Pago", category: "Pagamentos", plan: "free", description: "PIX, cartões e boleto no Brasil.", fields: [K("public_key","Public Key"), K("access_token","Access Token", true)] },
  { id: "asaas", name: "Asaas", category: "Pagamentos", plan: "pro", description: "Cobranças e assinaturas BR.", fields: APIKEY },
  { id: "paypal", name: "PayPal", category: "Pagamentos", plan: "pro", description: "Pagamentos internacionais.", fields: [K("client_id","Client ID"), K("client_secret","Client Secret", true)] },
  { id: "kiwify", name: "Kiwify", category: "Pagamentos", plan: "pro", description: "Infoprodutos e cursos.", fields: APIKEY },
  { id: "hotmart", name: "Hotmart", category: "Pagamentos", plan: "pro", description: "Marketplace de produtos digitais.", fields: [K("client_id","Client ID"), K("client_secret","Client Secret", true)] },

  // ========== Analytics ==========
  { id: "ga", name: "Google Analytics", category: "Analytics", plan: "free", description: "GA4 com Measurement ID.", fields: [K("measurement_id","Measurement ID")] },
  { id: "meta_pixel", name: "Meta Pixel", category: "Analytics", plan: "free", description: "Pixel de rastreio Facebook/Instagram.", fields: [K("pixel_id","Pixel ID")] },
  { id: "gsc", name: "Google Search Console", category: "Analytics", plan: "free", description: "SEO e indexação.", fields: [K("property_url","Property URL")] },
  { id: "clarity", name: "Microsoft Clarity", category: "Analytics", plan: "pro", description: "Heatmaps e session replay.", fields: [K("project_id","Project ID")] },

  // ========== Deploy ==========
  { id: "vercel", name: "Vercel", category: "Deploy", plan: "free", description: "Deploy global edge.", fields: [K("token","Token", true)] },
  { id: "netlify", name: "Netlify", category: "Deploy", plan: "free", description: "Sites estáticos + functions.", fields: [K("token","Token", true)] },
  { id: "cloudflare", name: "Cloudflare", category: "Deploy", plan: "pro", description: "Workers, Pages e CDN.", fields: [K("api_token","API Token", true)] },

  // ========== Comunicação ==========
  { id: "whatsapp", name: "WhatsApp", category: "Comunicação", plan: "free", description: "Link wa.me com mensagem.", fields: [K("number","Número (com DDI)"), K("message","Mensagem padrão")] },
  { id: "telegram", name: "Telegram", category: "Comunicação", plan: "free", description: "Bot e notificações.", fields: [K("bot_token","Bot Token", true), K("chat_id","Chat ID")] },
  { id: "discord", name: "Discord", category: "Comunicação", plan: "free", description: "Webhook para servidor.", fields: [K("webhook_url","Webhook URL", true)] },
  { id: "sendgrid", name: "SendGrid", category: "Comunicação", plan: "pro", description: "E-mails transacionais.", fields: APIKEY },

  // ========== Automação ==========
  { id: "n8n", name: "n8n", category: "Automação", plan: "free", description: "Workflows open-source.", fields: [K("webhook_url","Webhook URL")] },
  { id: "zapier", name: "Zapier", category: "Automação", plan: "pro", description: "Conecta milhares de apps.", fields: [K("webhook_url","Webhook URL")] },
  { id: "make", name: "Make", category: "Automação", plan: "pro", description: "Cenários visuais (ex-Integromat).", fields: [K("webhook_url","Webhook URL")] },

  // ========== Domínios ==========
  { id: "cloudflare_dns", name: "Cloudflare DNS", category: "Domínios", plan: "free", description: "Gerencie zonas DNS via API.", fields: [K("api_token","API Token", true), K("zone_id","Zone ID")] },
  { id: "registrobr", name: "Registro.br", category: "Domínios", plan: "pro", description: "Domínios .com.br.", fields: [K("user","Usuário"), K("token","Token", true)] },
  { id: "godaddy", name: "GoDaddy", category: "Domínios", plan: "pro", description: "Domínios internacionais.", fields: [K("api_key","API Key"), K("api_secret","API Secret", true)] },
  { id: "namecheap", name: "Namecheap", category: "Domínios", plan: "pro", description: "Domínios e DNS.", fields: [K("api_user","API User"), K("api_key","API Key", true)] },
];

export const findConnector = (id: string) => CONNECTORS.find(c => c.id === id);

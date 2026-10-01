/**
 * Dicionário nativo de UI da Nexora (pt-BR → en-US / es-ES).
 * Determinístico e instantâneo: não depende de IA nem de rede.
 * Chaves são o texto exato em português exibido na interface.
 */

import { APP_EN, APP_ES } from "./i18n-app-dictionary";
import { HEAD_EN, HEAD_ES } from "./i18n-headings-dictionary";
import { GEN_EN, GEN_ES } from "./i18n-generated-dictionary";
import { MISS_EN, MISS_ES } from "./i18n-missing-dictionary";

type Dict = Record<string, string>;

const EN: Dict = {
  // Navegação / ações globais
  "Plataforma": "Platform",
  "Recursos": "Features",
  "Soluções": "Solutions",
  "Preços": "Pricing",
  "Empresa": "Company",
  "Docs": "Docs",
  "Entrar": "Sign in",
  "Sair": "Sign out",
  "Começar grátis": "Start free",
  "Começar agora": "Get started",
  "Ver como funciona": "See how it works",
  "Idioma": "Language",
  "Tema": "Theme",
  "Configurações": "Settings",
  "Salvar": "Save",
  "Cancelar": "Cancel",
  "Voltar": "Back",
  "Continuar": "Continue",
  "Enviar": "Send",
  "Carregando...": "Loading...",
  "Painel": "Dashboard",
  "Projetos": "Projects",
  "Novo projeto": "New project",
  "Finanças": "Finance",
  "Conta": "Account",
  "Perfil": "Profile",

  // Hero
  "Transforme suas ideias em": "Turn your ideas into",
  "soluções que trabalham por você.": "solutions that work for you.",
  "A Nexora reúne criação, organização, automação e ferramentas inteligentes em um só lugar — para você tirar uma ideia do papel, simplificar sua rotina e fazer mais, sem precisar dominar tecnologia.":
    "Nexora brings creation, organization, automation and smart tools together in one place — so you can get an idea off the ground, simplify your routine and do more, without mastering technology.",
  "Começar gratuitamente": "Start for free",
  "Comece grátis. Crie sua conta em poucos segundos.": "Start free. Create your account in seconds.",
  "Sem programação": "No coding",
  "Arquitetura inteligente": "Intelligent architecture",
  "Publicação automática": "Automatic publishing",
  "Escalável e seguro": "Scalable and secure",

  // Como funciona
  "Como funciona": "How it works",
  "Você descreve": "You describe",
  "sua ideia e objetivos": "your idea and goals",
  "A Nexora entende": "Nexora understands",
  "regras e processos": "rules and processes",
  "Arquitetura criada": "Architecture created",
  "automaticamente": "automatically",
  "Sistema construído": "System built",
  "com runtime real": "with a real runtime",
  "Deploy e publicação": "Deploy and publishing",
  "aplicação online": "application online",

  // Módulos
  "Tudo que sua empresa precisa. Sem trocar de plataforma.":
    "Everything your company needs. Without switching platforms.",
  "Financeiro": "Finance",
  "Fluxo de caixa, contas, conciliação, cobranças e relatórios.":
    "Cash flow, accounts, reconciliation, billing and reports.",
  "Gestão de Projetos": "Project Management",
  "Status, entregas, prazos, arquivos e solicitações em um só lugar.":
    "Status, deliveries, deadlines, files and requests in one place.",
  "Relatórios": "Reports",
  "Indicadores estratégicos com dados em tempo real.": "Strategic indicators with real-time data.",
  "CRM": "CRM",
  "Leads, clientes, oportunidades e funil de vendas.":
    "Leads, customers, opportunities and sales pipeline.",
  "Agenda & Reservas": "Scheduling & Bookings",
  "Agendamentos, lembretes e integração com calendários.":
    "Appointments, reminders and calendar integration.",

  // FAQ
  "Perguntas frequentes": "Frequently asked questions",
  "A Nexora é um gerador de sites?": "Is Nexora a website generator?",
  "Não. É uma plataforma de infraestrutura que modela regras, banco de dados, APIs, autenticação e publica uma aplicação empresarial em produção.":
    "No. It is an infrastructure platform that models rules, database, APIs and authentication, and publishes an enterprise application in production.",
  "Preciso saber programar?": "Do I need to know how to code?",
  "Não. Você descreve o negócio e a plataforma constrói a arquitetura, o banco e o runtime — com código real por trás.":
    "No. You describe the business and the platform builds the architecture, the database and the runtime — with real code behind it.",
  "Os dados ficam isolados?": "Is the data isolated?",
  "Sim. Cada aplicação roda com isolamento multi-tenant, políticas de acesso por perfil e separação entre ambientes.":
    "Yes. Each application runs with multi-tenant isolation, role-based access policies and environment separation.",
  "Posso publicar em domínio próprio?": "Can I publish on my own domain?",
  "Sim. Cada release ativa é roteada por domínio, com SSL e rollback controlado.":
    "Yes. Each active release is routed by domain, with SSL and controlled rollback.",
  "Consigo evoluir depois da publicação?": "Can I evolve it after publishing?",
  "Sim. Novas regras geram uma nova release versionada, com migração segura e possibilidade de retorno.":
    "Yes. New rules generate a new versioned release, with safe migration and the option to roll back.",

  // Contato / rodapé
  "Fale com um especialista": "Talk to a specialist",
  "Conte o que sua empresa precisa operar. Respondemos em minutos.":
    "Tell us what your company needs to run. We reply within minutes.",
  "Quero conhecer a Nexora": "I want to know Nexora",
  "Agendar Avaliação": "Book an assessment",
  "A infraestrutura para criar softwares inteligentes.":
    "The infrastructure to build intelligent software.",
  "Nexora. Todos os direitos reservados.": "Nexora. All rights reserved.",
  "Política de Privacidade": "Privacy Policy",
  "Termos de Uso": "Terms of Service",

  "Seu e-mail": "Your email",
  "WhatsApp (opcional)": "WhatsApp (optional)",
  "Seu nome": "Your name",
  "Sua mensagem": "Your message",
  "Buscar": "Search",
  // Autenticação
  "Entrar na sua conta": "Sign in to your account",
  "Criar conta": "Create account",
  "Recuperar senha": "Recover password",
  "Bem-vindo de volta à Nexora.": "Welcome back to Nexora.",
  "Comece sua jornada de gestão e crescimento com a Nexora.":
    "Start your management and growth journey with Nexora.",
  "Informe seu e-mail e enviaremos um link para redefinir sua senha.":
    "Enter your email and we'll send you a link to reset your password.",
  "Continuar com Google": "Continue with Google",
  "ou com email": "or with email",
  "Nome completo": "Full name",
  "Email": "Email",
  "Senha": "Password",
  "Nova senha": "New password",
  "Confirmar senha": "Confirm password",
  "Esqueci minha senha": "Forgot my password",
  "Mínimo 6 caracteres": "At least 6 characters",
  "Ocultar senha": "Hide password",
  "Mostrar senha": "Show password",
  "Enviar link": "Send link",
  "Reenviar e-mail de confirmação": "Resend confirmation email",
  "Não recebeu?": "Didn't receive it?",
  "seu e-mail": "your email",
  "Voltar para entrar": "Back to sign in",
  "Não tem conta?": "Don't have an account?",
  "Já tem conta?": "Already have an account?",
  "Redefinir senha": "Reset password",
  "Escolha uma nova senha para acessar sua conta.":
    "Choose a new password to access your account.",
  "Sua senha foi atualizada. Redirecionando para o painel…":
    "Your password has been updated. Redirecting to the dashboard…",
  "Validando link de redefinição…": "Validating reset link…",
  "Solicitar novo link": "Request a new link",
  "Este link de redefinição expirou ou já foi usado. Solicite um novo.":
    "This reset link has expired or was already used. Request a new one.",
  "Salvar nova senha": "Save new password",
};


const ES: Dict = {
  "Plataforma": "Plataforma",
  "Recursos": "Funciones",
  "Soluções": "Soluciones",
  "Preços": "Precios",
  "Empresa": "Empresa",
  "Docs": "Docs",
  "Entrar": "Iniciar sesión",
  "Sair": "Cerrar sesión",
  "Começar grátis": "Empezar gratis",
  "Começar agora": "Empezar ahora",
  "Ver como funciona": "Ver cómo funciona",
  "Idioma": "Idioma",
  "Tema": "Tema",
  "Configurações": "Configuración",
  "Salvar": "Guardar",
  "Cancelar": "Cancelar",
  "Voltar": "Volver",
  "Continuar": "Continuar",
  "Enviar": "Enviar",
  "Carregando...": "Cargando...",
  "Painel": "Panel",
  "Projetos": "Proyectos",
  "Novo projeto": "Nuevo proyecto",
  "Finanças": "Finanzas",
  "Conta": "Cuenta",
  "Perfil": "Perfil",

  "Transforme suas ideias em": "Transforma tus ideas en",
  "soluções que trabalham por você.": "soluciones que trabajan para ti.",
  "A Nexora reúne criação, organização, automação e ferramentas inteligentes em um só lugar — para você tirar uma ideia do papel, simplificar sua rotina e fazer mais, sem precisar dominar tecnologia.":
    "Nexora reúne creación, organización, automatización y herramientas inteligentes en un solo lugar — para que puedas llevar una idea a la práctica, simplificar tu rutina y hacer más, sin dominar tecnología.",
  "Começar gratuitamente": "Empezar gratis",
  "Comece grátis. Crie sua conta em poucos segundos.": "Empieza gratis. Crea tu cuenta en segundos.",
  "Sem programação": "Sin programación",
  "Arquitetura inteligente": "Arquitectura inteligente",
  "Publicação automática": "Publicación automática",
  "Escalável e seguro": "Escalable y seguro",

  "Como funciona": "Cómo funciona",
  "Você descreve": "Tú describes",
  "sua ideia e objetivos": "tu idea y objetivos",
  "A Nexora entende": "Nexora entiende",
  "regras e processos": "reglas y procesos",
  "Arquitetura criada": "Arquitectura creada",
  "automaticamente": "automáticamente",
  "Sistema construído": "Sistema construido",
  "com runtime real": "con runtime real",
  "Deploy e publicação": "Despliegue y publicación",
  "aplicação online": "aplicación en línea",

  "Tudo que sua empresa precisa. Sem trocar de plataforma.":
    "Todo lo que tu empresa necesita. Sin cambiar de plataforma.",
  "Financeiro": "Finanzas",
  "Fluxo de caixa, contas, conciliação, cobranças e relatórios.":
    "Flujo de caja, cuentas, conciliación, cobros e informes.",
  "Gestão de Projetos": "Gestión de Proyectos",
  "Status, entregas, prazos, arquivos e solicitações em um só lugar.":
    "Estado, entregas, plazos, archivos y solicitudes en un solo lugar.",
  "Relatórios": "Informes",
  "Indicadores estratégicos com dados em tempo real.":
    "Indicadores estratégicos con datos en tiempo real.",
  "CRM": "CRM",
  "Leads, clientes, oportunidades e funil de vendas.":
    "Leads, clientes, oportunidades y embudo de ventas.",
  "Agenda & Reservas": "Agenda y Reservas",
  "Agendamentos, lembretes e integração com calendários.":
    "Citas, recordatorios e integración con calendarios.",

  "Perguntas frequentes": "Preguntas frecuentes",
  "A Nexora é um gerador de sites?": "¿Nexora es un generador de sitios web?",
  "Não. É uma plataforma de infraestrutura que modela regras, banco de dados, APIs, autenticação e publica uma aplicação empresarial em produção.":
    "No. Es una plataforma de infraestructura que modela reglas, base de datos, APIs y autenticación, y publica una aplicación empresarial en producción.",
  "Preciso saber programar?": "¿Necesito saber programar?",
  "Não. Você descreve o negócio e a plataforma constrói a arquitetura, o banco e o runtime — com código real por trás.":
    "No. Describes tu negocio y la plataforma construye la arquitectura, la base de datos y el runtime — con código real detrás.",
  "Os dados ficam isolados?": "¿Los datos quedan aislados?",
  "Sim. Cada aplicação roda com isolamento multi-tenant, políticas de acesso por perfil e separação entre ambientes.":
    "Sí. Cada aplicación funciona con aislamiento multi-tenant, políticas de acceso por perfil y separación entre entornos.",
  "Posso publicar em domínio próprio?": "¿Puedo publicar en mi propio dominio?",
  "Sim. Cada release ativa é roteada por domínio, com SSL e rollback controlado.":
    "Sí. Cada release activa se enruta por dominio, con SSL y rollback controlado.",
  "Consigo evoluir depois da publicação?": "¿Puedo evolucionarlo después de publicar?",
  "Sim. Novas regras geram uma nova release versionada, com migração segura e possibilidade de retorno.":
    "Sí. Las nuevas reglas generan una nueva release versionada, con migración segura y posibilidad de retorno.",

  "Fale com um especialista": "Habla con un especialista",
  "Conte o que sua empresa precisa operar. Respondemos em minutos.":
    "Cuéntanos qué necesita operar tu empresa. Respondemos en minutos.",
  "Quero conhecer a Nexora": "Quiero conocer Nexora",
  "Agendar Avaliação": "Agendar evaluación",
  "A infraestrutura para criar softwares inteligentes.":
    "La infraestructura para crear software inteligente.",
  "Nexora. Todos os direitos reservados.": "Nexora. Todos los derechos reservados.",
  "Política de Privacidade": "Política de Privacidad",
  "Termos de Uso": "Términos de Uso",

  "Seu e-mail": "Tu correo",
  "WhatsApp (opcional)": "WhatsApp (opcional)",
  "Seu nome": "Tu nombre",
  "Sua mensagem": "Tu mensaje",
  "Buscar": "Buscar",
  // Autenticación
  "Entrar na sua conta": "Entra en tu cuenta",
  "Criar conta": "Crear cuenta",
  "Recuperar senha": "Recuperar contraseña",
  "Bem-vindo de volta à Nexora.": "Bienvenido de nuevo a Nexora.",
  "Comece sua jornada de gestão e crescimento com a Nexora.":
    "Comienza tu camino de gestión y crecimiento con Nexora.",
  "Informe seu e-mail e enviaremos um link para redefinir sua senha.":
    "Introduce tu correo y te enviaremos un enlace para restablecer tu contraseña.",
  "Continuar com Google": "Continuar con Google",
  "ou com email": "o con correo",
  "Nome completo": "Nombre completo",
  "Email": "Correo",
  "Senha": "Contraseña",
  "Nova senha": "Nueva contraseña",
  "Confirmar senha": "Confirmar contraseña",
  "Esqueci minha senha": "Olvidé mi contraseña",
  "Mínimo 6 caracteres": "Mínimo 6 caracteres",
  "Ocultar senha": "Ocultar contraseña",
  "Mostrar senha": "Mostrar contraseña",
  "Enviar link": "Enviar enlace",
  "Reenviar e-mail de confirmação": "Reenviar correo de confirmación",
  "Não recebeu?": "¿No lo recibiste?",
  "seu e-mail": "tu correo",
  "Voltar para entrar": "Volver a iniciar sesión",
  "Não tem conta?": "¿No tienes cuenta?",
  "Já tem conta?": "¿Ya tienes cuenta?",
  "Redefinir senha": "Restablecer contraseña",
  "Escolha uma nova senha para acessar sua conta.":
    "Elige una nueva contraseña para acceder a tu cuenta.",
  "Sua senha foi atualizada. Redirecionando para o painel…":
    "Tu contraseña fue actualizada. Redirigiendo al panel…",
  "Validando link de redefinição…": "Validando enlace de restablecimiento…",
  "Solicitar novo link": "Solicitar un nuevo enlace",
  "Este link de redefinição expirou ou já foi usado. Solicite um novo.":
    "Este enlace expiró o ya fue usado. Solicita uno nuevo.",
  "Salvar nova senha": "Guardar nueva contraseña",
};

const DICTS: Record<string, Dict> = {
  "en-US": { ...GEN_EN, ...HEAD_EN, ...APP_EN, ...MISS_EN, ...EN },
  "es-ES": { ...GEN_ES, ...HEAD_ES, ...APP_ES, ...MISS_ES, ...ES },
};

/** Dicionário estático para o idioma alvo (vazio para pt-BR). */
export function staticDictionary(lang: string): Dict {
  const legacy = lang === "en" ? "en-US" : lang === "es" ? "es-ES" : lang;
  return DICTS[legacy] ?? {};
}

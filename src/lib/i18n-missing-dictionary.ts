/**
 * Complemento de tradução: termos que ainda apareciam em português
 * dentro das abas internas (AI Builder, Criativos, Assistente, Pagamentos,
 * Agendamentos, Cursos, Finanças).
 * pt-BR → en-US / es-ES. Determinístico, sem rede.
 */

type Dict = Record<string, string>;

export const MISS_EN: Dict = {
  // Ações e navegação
  "Novo": "New",
  "Sincronizar": "Sync",
  "Visualizar": "Preview",
  "Ver preview": "See preview",
  "Selecionar arquivo": "Select file",
  "Gerar criativos": "Generate creatives",
  "Fazer avaliação": "Perform evaluation",
  "Projeto atual": "Current project",
  "Hoje": "Today",
  "Status": "Status",
  "Calendário": "Calendar",
  "Módulos": "Modules",
  "Projetos & Templates": "Projects & Templates",
  "Liberado": "Unlocked",
  "Bloqueado": "Locked",
  "Bem-vindo": "Welcome",
  "Progresso": "Progress",
  "Projetos": "Projects",

  // AI Builder
  "Olá, Raphael!": "Hi, Raphael!",
  "Construtor Inteligente da Nexora — descreva o que você quer criar.":
    "Nexora Intelligent Builder — describe what you want to create.",
  "Descreva seu projeto, negócio ou ideia...":
    "Describe your project, business, or idea...",
  "O arquiteto Nexora mantém o contexto e evolui o projeto sem apagar o que já funciona.":
    "The Nexora architect keeps context and evolves the project without erasing what already works.",

  // Criativos
  "Imagem": "Image",
  "Vídeo": "Video",
  "Copy": "Copy",
  "Descreva o criativo": "Describe the creative",
  "Descreva o vídeo/reel": "Describe the video/reel",
  "Nicho": "Niche",
  "Plataforma": "Platform",
  "Plataformas": "Platforms",
  "Público-alvo": "Target audience",
  "Oferta": "Offer",
  "Produto / Oferta": "Product / Offer",
  "Tom (opcional)": "Tone (optional)",
  "Variações": "Variations",
  "Estilo visual": "Visual style",
  "Formato": "Format",
  "Qualidade": "Quality",
  "Duração": "Duration",
  "15 segundos": "15 seconds",
  "30 segundos": "30 seconds",
  "60 segundos": "60 seconds",
  "urgente, premium...": "urgent, premium...",
  "cinematic, minimal, vibrant...": "cinematic, minimal, vibrant...",
  "Ex: infoproduto, e-commerce": "Ex: infoproduct, e-commerce",
  "Ex: infoproduto, e-commerce...": "Ex: infoproduct, e-commerce...",
  "Ex: mulheres 25-40": "Ex: women 25-40",
  "Ex: mulheres 25-40, empreendedoras": "Ex: women 25-40, entrepreneurs",
  "Ex: Curso 12x R$97": "Ex: Course 12x $97",
  "Ex: Comece hoje": "Ex: Start today",
  "Ex: Quero começar hoje": "Ex: I want to start today",

  // Assistente
  "Modo Copiloto Proativo": "Proactive Copilot Mode",
  "A IA envia recomendações automaticamente enquanto você trabalha.":
    "AI automatically sends recommendations while you work.",
  "Analisando seu negócio...": "Analyzing your business...",
  "Converse com a Nexora": "Chat with Nexora",
  "Pergunte qualquer coisa para a Nexora": "Ask Nexora anything",
  "Analiso seus projetos, agenda, finanças e páginas em tempo real.":
    "I analyze your projects, schedule, finances and pages in real time.",
  "Quais tarefas tenho hoje?": "What tasks do I have today?",
  "Como está meu faturamento?": "How is my revenue?",
  "Conteúdo direto ao ponto, escrito para iniciantes. Leia, aplique, evolua.":
    "Straight-to-the-point content, written for beginners. Read, apply, evolve.",

  // Pagamentos
  "Total recebido": "Total received",
  "Vendas realizadas": "Sales completed",
  "Assinaturas ativas": "Active subscriptions",
  "Gateways conectados": "Connected gateways",
  "Taxa de conversão": "Conversion rate",

  // Finanças
  "Central Financeira": "Financial Hub",
  "Uso mensal": "Monthly usage",
  "Conta Dono": "Owner account",
  "Ilimitado": "Unlimited",
  "Arraste seu extrato aqui": "Drag your statement here",
  "PDF com texto, OFX, CSV, TSV ou TXT. PDFs digitalizados (imagem) ainda não são suportados — OCR indisponível.":
    "Text-based PDF, OFX, CSV, TSV or TXT. Scanned (image) PDFs are not supported yet — OCR unavailable.",

  // Criador de projeto / Studio
  "Nexora Studio": "Nexora Studio",
  "Projetos, histórico e atalhos do workspace.": "Projects, history and workspace shortcuts.",
  "Criar Novo Site": "Create New Site",
  "Criação": "Creation",
  "Construtor": "Builder",
  "Gerenciamento": "Management",
  "Configurações": "Settings",
  "Estilos": "Styles",
  "Mídia": "Media",
  "Páginas": "Pages",
  "Editor do Site": "Site Editor",
  "Conectores": "Connectors",
  "Hub de Conectores": "Connectors Hub",
  "Selecione ou crie um site para gerenciar conectores deste projeto.":
    "Select or create a site to manage this project's connectors.",
  "Voltar ao chat do projeto": "Back to project chat",
  "‹ Voltar ao chat do projeto": "‹ Back to project chat",
  "Voltar ao chat": "Back to chat",
  "Olá,": "Hello,",
  "tudo bem": "there",
  "Construtor Inteligente da Nexora — descreva seu projeto abaixo.":
    "Nexora Intelligent Builder — describe your project below.",
  "Nexora Construtor": "Nexora Builder",
  "Projeto": "Project",
  "Funcionalidades implementadas": "Implemented features",
  "Integrações preparadas": "Prepared integrations",
  "Saúde do Site": "Site Health",
  "Mídia Inteligente": "Smart Media",
  "Uma engine proprietária da Nexora para criar imagens, vídeos, reels, stories, anúncios e copy de marketing em segundos — com identidade, qualidade e performance nível SaaS mundial.":
    "A proprietary Nexora engine to create images, videos, reels, stories, ads and marketing copy in seconds — with identity, quality and world-class SaaS performance.",
  "Olá": "Hello",
  "Sua central de gestão Nexora.": "Your Nexora management hub.",
  "Projetos ativos": "Active projects",
  "Ver todos": "View all",
  "Dica da IA Nexora": "Nexora AI tip",
  "Conecte sua conta bancária em Finanças → Conexões para sincronizar saldos automaticamente.":
    "Connect your bank account in Finance → Connections to sync balances automatically.",
  "Conectar": "Connect",
  "Conectado": "Connected",
  "Configurar": "Configure",
  "Conectar Domínio": "Connect Domain",
  "Conectar domínio próprio": "Connect your own domain",
};

export const MISS_ES: Dict = {
  "Novo": "Nuevo",
  "Sincronizar": "Sincronizar",
  "Visualizar": "Vista previa",
  "Ver preview": "Ver vista previa",
  "Selecionar arquivo": "Seleccionar archivo",
  "Gerar criativos": "Generar creativos",
  "Fazer avaliação": "Realizar evaluación",
  "Projeto atual": "Proyecto actual",
  "Hoje": "Hoy",
  "Status": "Estado",
  "Calendário": "Calendario",
  "Módulos": "Módulos",
  "Projetos & Templates": "Proyectos y plantillas",
  "Liberado": "Desbloqueado",
  "Bloqueado": "Bloqueado",
  "Bem-vindo": "Bienvenido",
  "Progresso": "Progreso",
  "Projetos": "Proyectos",

  "Olá, Raphael!": "¡Hola, Raphael!",
  "Construtor Inteligente da Nexora — descreva o que você quer criar.":
    "Constructor Inteligente de Nexora — describe lo que quieres crear.",
  "Descreva seu projeto, negócio ou ideia...":
    "Describe tu proyecto, negocio o idea...",
  "O arquiteto Nexora mantém o contexto e evolui o projeto sem apagar o que já funciona.":
    "El arquitecto Nexora mantiene el contexto y evoluciona el proyecto sin borrar lo que ya funciona.",

  "Imagem": "Imagen",
  "Vídeo": "Vídeo",
  "Copy": "Copy",
  "Descreva o criativo": "Describe el creativo",
  "Descreva o vídeo/reel": "Describe el vídeo/reel",
  "Nicho": "Nicho",
  "Plataforma": "Plataforma",
  "Plataformas": "Plataformas",
  "Público-alvo": "Público objetivo",
  "Oferta": "Oferta",
  "Produto / Oferta": "Producto / Oferta",
  "Tom (opcional)": "Tono (opcional)",
  "Variações": "Variaciones",
  "Estilo visual": "Estilo visual",
  "Formato": "Formato",
  "Qualidade": "Calidad",
  "Duração": "Duración",
  "15 segundos": "15 segundos",
  "30 segundos": "30 segundos",
  "60 segundos": "60 segundos",
  "urgente, premium...": "urgente, premium...",
  "cinematic, minimal, vibrant...": "cinematográfico, minimal, vibrante...",
  "Ex: infoproduto, e-commerce": "Ej: infoproducto, e-commerce",
  "Ex: infoproduto, e-commerce...": "Ej: infoproducto, e-commerce...",
  "Ex: mulheres 25-40": "Ej: mujeres 25-40",
  "Ex: mulheres 25-40, empreendedoras": "Ej: mujeres 25-40, emprendedoras",
  "Ex: Curso 12x R$97": "Ej: Curso 12x $97",
  "Ex: Comece hoje": "Ej: Empieza hoy",
  "Ex: Quero começar hoje": "Ej: Quiero empezar hoy",

  "Modo Copiloto Proativo": "Modo Copiloto Proactivo",
  "A IA envia recomendações automaticamente enquanto você trabalha.":
    "La IA envía recomendaciones automáticamente mientras trabajas.",
  "Analisando seu negócio...": "Analizando tu negocio...",
  "Converse com a Nexora": "Habla con Nexora",
  "Pergunte qualquer coisa para a Nexora": "Pregunta lo que quieras a Nexora",
  "Analiso seus projetos, agenda, finanças e páginas em tempo real.":
    "Analizo tus proyectos, agenda, finanzas y páginas en tiempo real.",
  "Quais tarefas tenho hoje?": "¿Qué tareas tengo hoy?",
  "Como está meu faturamento?": "¿Cómo va mi facturación?",
  "Conteúdo direto ao ponto, escrito para iniciantes. Leia, aplique, evolua.":
    "Contenido directo al grano, escrito para principiantes. Lee, aplica, evoluciona.",

  "Total recebido": "Total recibido",
  "Vendas realizadas": "Ventas realizadas",
  "Assinaturas ativas": "Suscripciones activas",
  "Gateways conectados": "Pasarelas conectadas",
  "Taxa de conversão": "Tasa de conversión",

  "Central Financeira": "Centro Financiero",
  "Uso mensal": "Uso mensual",
  "Conta Dono": "Cuenta propietario",
  "Ilimitado": "Ilimitado",
  "Arraste seu extrato aqui": "Arrastra tu extracto aquí",
  "PDF com texto, OFX, CSV, TSV ou TXT. PDFs digitalizados (imagem) ainda não são suportados — OCR indisponível.":
    "PDF con texto, OFX, CSV, TSV o TXT. Los PDF escaneados (imagen) aún no son compatibles — OCR no disponible.",

  // Criador de projeto / Studio
  "Nexora Studio": "Nexora Studio",
  "Projetos, histórico e atalhos do workspace.": "Proyectos, historial y atajos del workspace.",
  "Criar Novo Site": "Crear Nuevo Sitio",
  "Criação": "Creación",
  "Construtor": "Constructor",
  "Gerenciamento": "Gestión",
  "Configurações": "Configuración",
  "Estilos": "Estilos",
  "Mídia": "Medios",
  "Páginas": "Páginas",
  "Editor do Site": "Editor del Sitio",
  "Conectores": "Conectores",
  "Hub de Conectores": "Hub de Conectores",
  "Selecione ou crie um site para gerenciar conectores deste projeto.":
    "Selecciona o crea un sitio para gestionar los conectores de este proyecto.",
  "Voltar ao chat do projeto": "Volver al chat del proyecto",
  "‹ Voltar ao chat do projeto": "‹ Volver al chat del proyecto",
  "Voltar ao chat": "Volver al chat",
  "Olá,": "Hola,",
  "tudo bem": "qué tal",
  "Construtor Inteligente da Nexora — descreva seu projeto abaixo.":
    "Constructor Inteligente de Nexora — describe tu proyecto abajo.",
  "Nexora Construtor": "Nexora Constructor",
  "Projeto": "Proyecto",
  "Funcionalidades implementadas": "Funcionalidades implementadas",
  "Integrações preparadas": "Integraciones preparadas",
  "Saúde do Site": "Salud del Sitio",
  "Mídia Inteligente": "Medios Inteligentes",
  "Uma engine proprietária da Nexora para criar imagens, vídeos, reels, stories, anúncios e copy de marketing em segundos — com identidade, qualidade e performance nível SaaS mundial.":
    "Un motor propio de Nexora para crear imágenes, videos, reels, stories, anuncios y copy de marketing en segundos — con identidad, calidad y rendimiento de SaaS mundial.",
  "Olá": "Hola",
  "Sua central de gestão Nexora.": "Tu central de gestión Nexora.",
  "Projetos ativos": "Proyectos activos",
  "Ver todos": "Ver todos",
  "Dica da IA Nexora": "Consejo de la IA Nexora",
  "Conecte sua conta bancária em Finanças → Conexões para sincronizar saldos automaticamente.":
    "Conecta tu cuenta bancaria en Finanzas → Conexiones para sincronizar saldos automáticamente.",
  "Conectar": "Conectar",
  "Conectado": "Conectado",
  "Configurar": "Configurar",
  "Conectar Domínio": "Conectar Dominio",
  "Conectar domínio próprio": "Conectar dominio propio",
};

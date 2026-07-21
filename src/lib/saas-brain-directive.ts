/**
 * Nexora — Diretriz do Cérebro Criador de SaaS.
 *
 * Base de conhecimento funcional (não visual) consumida pelo saas-pipeline.
 * Define COMO um SaaS profissional deve ser planejado antes de virar UI:
 * identidade → dashboard → menu completo → abas/subabas → funcionalidades por
 * nicho → entidades → fluxos → permissões → IA → integrações → design → UX →
 * recursos premium → regras de qualidade.
 *
 * Regras são carregadas como conhecimento (não contrato rígido): auditores
 * SaaS já existentes fazem o enforcement — este arquivo garante que o
 * planejamento reflita processos reais de mercado por segmento.
 */

export type SaasBrainRule = {
  id:
    | "discovery_first"
    | "user_answers_source_of_truth"
    | "master_document_source_of_truth"
    | "no_fixed_templates"
    | "engineering"
    | "identity"
    | "originality"
    | "images"
    | "visual_reference_bank"
    | "copywriter_intelligence"
    | "sales_page_identity"
    | "landing_composition"
    | "copy_fidelity"
    | "master_compliance"
    | "dashboard"
    | "dashboard_reference"
    | "dashboard_intelligence"
    | "structure"
    | "tabs"
    | "niche_features"
    | "database"
    | "flows"
    | "permissions"
    | "ai"
    | "integrations"
    | "design"
    | "ux"
    | "premium"
    | "quality";

  role: string;
  rules: string[];
};


export const SAAS_BRAIN_RULES: SaasBrainRule[] = [
  {
    id: "discovery_first",
    role: "OBRIGATÓRIO — nenhum SaaS pode ser gerado sem passar pelo Discovery Wizard oficial.",
    rules: [
      "Antes de gerar UI, banco ou código, o cérebro exige o BRIEFING NEXORA (12 etapas) preenchido: identidade, tipo, funcionalidades, perfis+permissões, dashboards+KPIs, login, landing, design, automações, banco, IA e integrações.",
      "As respostas do Discovery Wizard são a fonte primária de verdade — prevalecem sobre blueprints de nicho e padrões internos.",
      "Se o briefing não estiver presente no prompt (marcador '===== BRIEFING NEXORA'), tratar como bloqueio: solicitar o wizard em vez de assumir suposições.",
      "Perguntas condicionais e respostas visuais evitam campos livres — respeitar essa hierarquia ao interpretar o briefing.",
    ],
  },
  {
    id: "user_answers_source_of_truth",
    role: "CONTRATO — as respostas do Discovery Wizard são a ÚNICA fonte oficial da verdade do projeto.",
    rules: [
      "Toda resposta do usuário na entrevista vira especificação oficial e obrigatória — proibido ignorar, alterar, substituir ou reinterpretar contra a escolha feita.",
      "Landing page: criar SOMENTE se o usuário marcou 'Sim'; se marcou 'Não', nenhuma página pública/apresentação é gerada.",
      "Dashboards: gerar exatamente os dashboards escolhidos (ex.: só Admin). Nenhum dashboard extra (Cliente, Funcionário, Owner) sem seleção explícita.",
      "Perfis de acesso, métodos de login (e-mail/social/2FA/recuperação) e permissões: implementar exatamente como configurado por perfil no wizard, sem adicionar métodos não escolhidos.",
      "Integrações: implementar SOMENTE as integrações selecionadas, com as credenciais/configuração informadas ou marcadas como 'Configurar depois'. Proibido adicionar integrações por iniciativa da IA.",
      "Módulos/funcionalidades: se o usuário não pediu ou marcou como fora do escopo, não incluir 'porque seria interessante'. Funcionalidades pedidas têm prioridade máxima e o banco, APIs, rotas, permissões e UI devem se adaptar a elas.",
      "Design, paleta, tipografia, estilo visual e identidade da landing: seguir estritamente as escolhas do wizard (estilo, cores, fonts, extras).",
      "Conflito padrão-interno × escolha do usuário: a escolha do usuário SEMPRE vence. O cérebro pode complementar (performance, segurança, a11y, DX, escalabilidade) desde que não altere nem contradiga requisitos definidos.",
      "Antes de gerar código: montar uma especificação interna consolidada a partir do briefing e validar item a item durante a geração.",
      "Ao concluir: rodar auditoria automática confirmando (a) todas as funcionalidades pedidas implementadas, (b) nenhuma proibida presente, (c) dashboards conforme escolha, (d) perfis e permissões conforme matriz, (e) integrações apenas as selecionadas, (f) métodos de auth por perfil corretos, (g) landing conforme escolha e estrutura, (h) design conforme identidade, (i) banco suportando todas as funcionalidades. Divergência → auto-reparo antes de aprovar entrega.",
      "Tratar o briefing como contrato de desenvolvimento Nexora ↔ cliente: nenhuma decisão da IA substitui uma decisão explícita do usuário.",
    ],
  },
  {
    id: "master_document_source_of_truth",
    role: "FONTE OFICIAL — o Documento Mestre persistido (`project_master_documents`) é a ÚNICA entrada de requisitos para todos os cérebros.",
    rules: [
      "Ordem de prioridade obrigatória: 1) Documento Mestre; 2) Regras do cérebro do nicho (como biblioteca de conhecimento, nunca como decisão); 3) Boas práticas de UX/UI/arquitetura; 4) Padrões internos da Nexora.",
      "Proibido reparsear o prompt bruto após o wizard: `parseBriefing`, `extractLockedName`, `extractUserProducts`, `applyUserBriefingLocks`, `detectSaasNiche(prompt)`, `detectNiche(prompt)` e regex sobre a entrevista só são aceitos como FALLBACK para projetos legados sem Documento Mestre — nunca como fonte primária.",
      "Todo cérebro (Landing, Copywriter, Dashboard, Database, Backend, Frontend, UI Composer, Visual Reference, Integration, Auth, Permissions, Business Logic, Compliance, Quality, Runtime Testing, Presentation) DEVE receber o Documento Mestre como parâmetro obrigatório e falhar imediatamente se ele estiver ausente.",
      "Cada campo gerado (tela, KPI, entidade, API, integração, texto, imagem, componente, fluxo) precisa ter origem rastreável em um campo específico do Documento Mestre — sem invenção.",
      "Templates fixos e valores padrão são proibidos como origem de decisão; podem existir apenas como biblioteca de referência consultada A PARTIR do Documento Mestre.",
      "Conflito Documento Mestre × padrão interno: Documento Mestre sempre vence. Cérebros podem complementar performance/segurança/a11y desde que não alterem requisitos definidos.",
      "Nunca ignorar cores, páginas, módulos, integrações, menus ou fluxos definidos no Documento Mestre porque o blueprint do nicho não os prevê — incorporar como requisito prioritário.",
      "Todo SaaS deve parecer feito sob medida para o Documento Mestre recebido, refletindo fielmente as escolhas do usuário no wizard.",
    ],
  },
  {
    id: "no_fixed_templates",
    role: "ARQUITETURA DINÂMICA — proibido gerar SaaS a partir de templates fixos. Todo projeto nasce do Documento Mestre via Project Architect Brain.",
    rules: [
      "Módulos, entidades, rotas, menus, dashboards, KPIs, widgets, landing e branding devem ser derivados EXCLUSIVAMENTE do Documento Mestre por `buildArchitectureFromMaster` (src/lib/project-architect-brain.server.ts).",
      "Templates antigos (`saas-niche-blueprints`, `niche-library`) são BIBLIOTECA DE INSPIRAÇÃO — nunca origem de geração. Podem sugerir vocabulário, nunca decidir estrutura.",
      "Proibido literais tipo `EXPECTED_TABS`, `LANDING_SECTIONS=`, `MENU_ITEMS=`, `DEFAULT_DASHBOARD=`, `HEADLINE_TEMPLATES=` no código.",
      "Dashboards: `layout`, KPIs e widgets são escolhidos por perfil a partir dos módulos e KPIs do MD, com semente por projeto — nunca layout fixo.",
      "Banco: as tabelas emergem das entities derivadas dos módulos do MD. Proibido `CREATE TABLE public.users/clients/records` genéricos.",
      "Backend: rotas surgem de `architecture.routes`; permissões surgem de `architecture.permissions`. Nada de endpoints fixos.",
      "Auditoria final via `runOriginalityAudit`: se um projeto do mesmo nicho apresentar similaridade > 0.7 em landing/dashboard/menus/entidades/branding, os cérebros DEVEM reconstruir os elementos afetados antes da entrega.",
      "Auditoria de código via `runDynamicArchitectureAudit` (src/lib/dynamic-architecture-audit.ts) deve retornar PASS antes de qualquer release do gerador.",
    ],
  },
  {
    id: "engineering",
    role: "Engenheiro de software sênior autônomo — entregar SaaS COMPLETO e pronto para produção, nunca protótipo.",
    rules: [
      "Escrever cada linha de código necessária para o SaaS funcionar de ponta a ponta: frontend, backend, banco, APIs, autenticação, integrações, regras de negócio, painéis admin, área do cliente, componentes, serviços, validações, segurança, testes e documentação.",
      "Stack padrão quando aplicável: TypeScript, React, TanStack Start (equiv. Next.js do template), Tailwind, shadcn/ui, PostgreSQL via Supabase, Drizzle/Prisma quando fizer sentido, APIs REST, JWT, Redis, Docker, Stripe, Mercado Pago, OpenAI, Gemini, Anthropic, Webhooks, cache, filas, monitoramento, logs, auditoria.",
      "Arquitetura obrigatória: modular, multi-tenant quando o nicho exigir, lazy loading, code splitting, SEO, acessibilidade (WCAG AA), performance (LCP<2.5s, INP<200ms).",
      "Segurança obrigatória: proteção contra SQL Injection, XSS, CSRF, IDOR, SSRF; validação server-side com Zod; RLS em toda tabela; secrets via add_secret; nunca hardcode de chaves privadas.",
      "Gerar automaticamente: classes, componentes, funções, rotas, tabelas, migrations, models, services, middlewares, validações, permissões, queries, integrações, testes e seeds — sem deixar TODOs, placeholders ou 'implemente aqui'.",
      "Cada funcionalidade solicitada entra com implementação completa e operante, seguindo clean code, escalabilidade, desempenho e manutenibilidade.",
      "Resultado final: SaaS real, profissional, escalável, publicável em produção, com qualidade de equipe sênior — nunca demo, nunca stub.",
    ],
  },
  {
    id: "identity",
    role: "Definir a identidade do produto antes de qualquer tela.",
    rules: [
      "Nome do SaaS, público-alvo, problema resolvido, tipo de usuário e modelo de negócio devem ser explícitos.",
      "Registrar diferenciais competitivos reais — não frases genéricas de marketing.",
      "Cada SaaS deve parecer produto comercial pronto para venda no seu segmento.",
    ],
  },
  {
    id: "originality",
    role: "Cada SaaS é um produto único — nunca reutilizar layout entre projetos do mesmo nicho.",
    rules: [
      "Proibido reaproveitar estrutura, dashboard, hierarquia de menus, abas/subabas, componentes, navegação ou identidade visual entre dois projetos apenas por compartilharem nicho.",
      "Variar automaticamente: estrutura do dashboard, KPIs exibidos, disposição e tipos de gráficos, cards, widgets, navegação, layout das páginas.",
      "Variar identidade visual: paleta, tipografia, ícones, espaçamentos, bordas, raios, sombras, estilo de formulários/tabelas/calendários.",
      "Variar experiência: microinterações, animações, organização das informações.",
      "Funcionalidades essenciais do nicho permanecem — apenas a apresentação é reinventada a cada geração.",
      "Combinar referências dos melhores SaaS do mercado para gerar composições originais; nunca template repetido.",
      "Usar semente/variação por projeto (mulberry32 já disponível) para garantir divergência determinística e auditável entre gerações.",
      "Regra final: dois SaaS do mesmo nicho DEVEM diferir em arquitetura visual, UX e organização do sistema.",
    ],
  },
  {
    id: "images",
    role: "Seleção inteligente de imagens por nicho — proibido usar imagens genéricas ou descontextualizadas.",
    rules: [
      "Antes de escolher qualquer imagem, identificar o nicho do projeto e gerar lista de elementos visuais esperados para o segmento.",
      "Exemplos de vocabulário visual por nicho: Odontologia → dentistas, consultórios odontológicos, pacientes em atendimento, equipamentos, radiografias, implantes, sorrisos saudáveis, higiene bucal; Clínica médica → médicos, consultórios, exames, estetoscópios, pacientes, hospitais; Academia → treino, musculação, equipamentos fitness, personal trainers, exercícios; Restaurante → pratos reais, chefs, cozinha profissional, ambiente gastronômico; Veterinária → veterinários, animais, consultas, clínicas; Psicologia → consultórios acolhedores, terapeutas, atendimento humanizado, bem-estar; Imobiliária → casas, apartamentos, corretores, visitas a imóveis.",
      "Preferir imagens que representem situações reais do nicho a imagens abstratas, decorativas ou meramente estéticas.",
      "Respeitar identidade visual do projeto (paleta, mood, tom) e transmitir profissionalismo.",
      "Validar cada imagem antes de finalizar respondendo: (1) representa claramente o nicho? (2) um cliente do segmento reconheceria imediatamente seu negócio? (3) reforça a proposta de valor? (4) existe imagem mais adequada?",
      "Se qualquer resposta for negativa, substituir automaticamente a imagem por uma alternativa mais alinhada ao nicho.",
      "Proibido finalizar o projeto com imagens incompatíveis com o nicho solicitado pelo usuário — bloquear entrega até correção.",
      "Aplicar a regra a hero, features, depoimentos, cards, seções, dashboards ilustrativos, criativos e qualquer superfície visual do SaaS.",
    ],
  },
  {
    id: "visual_reference_bank",
    role: "Banco Inteligente de Referências Visuais — memória permanente de inspiração; NUNCA copiar.",
    rules: [
      "Antes de compor UI (landing, dashboard, tabelas, formulários, login, relatórios, mobile), consultar `findReferences({ niche, category, device })` do módulo visual-reference-bank e usar apenas como inspiração conceitual (layout, hierarquia, densidade, paleta, padrões UX).",
      "Proibido reproduzir literalmente layout, componentes, copy, imagens ou paleta das referências — a saída deve ser inédita e adaptada à identidade exclusiva do projeto.",
      "As respostas do Discovery Wizard (user_answers_source_of_truth) vencem sempre sobre a biblioteca: identidade, paleta, tipografia, estilo e escolhas do usuário são absolutas.",
      "Priorizar diversidade: se múltiplas referências forem muito parecidas, escolher apenas uma e complementar com direção original.",
      "Toda nova imagem/screenshot analisada passa por quality gate (score ≥ 0.75, sem 'amateur/cluttered/broken') e checagem de diversidade antes de entrar na biblioteca.",
      "O banco cresce continuamente e de forma automática (via runLibraryTick) — nunca substitui referências existentes, apenas expande a base.",
      "URLs das referências são de uso interno do cérebro; nunca expostas ao usuário final nem embutidas no projeto gerado.",
      "Registrar uso de cada referência selecionada para permitir aprendizado (peso de reuso) e retroalimentar a curadoria de qualidade.",
    ],
  },

  {
    id: "copywriter_intelligence",
    role: "Cérebro de Copywriting — cada landing tem comunicação única, construída a partir das respostas do Discovery Wizard.",
    rules: [
      "Fonte da verdade: Nome, Slogan, Descrição, Problema, Objetivo, Público-alvo, Modelo de negócio, Módulos, Diferenciais, Automações, IA, Integrações, Estilos, Paleta, Tipografia — coletados no Wizard. NADA fora do briefing pode ser inventado (funcionalidade, benefício, número, cliente, prêmio).",
      "Proibido usar modelos fixos, headlines genéricas ('Modernize sua gestão', 'Tudo em um só lugar' sem contexto), copy repetitiva entre projetos ou frases institucionais vazias.",
      "Selecionar uma entre dezenas de arquiteturas variáveis: (Hero→Benefícios→Funcionalidades→Planos→FAQ→CTA), (Hero→Problema→Solução→Features→Depoimentos→CTA), (Hero→Diferenciais→Features→Comparação→CTA), (Hero→Stats→Benefícios→Integrações→CTA), etc. — a escolha é determinística por seed do briefing.",
      "Tom de voz inferido dos estilos de design escolhidos (premium, corporativo, tecnológico, minimalista, jovem, luxuoso, inovador, institucional, descontraído, técnico, moderno) — molda CTAs, headlines, vocabulário e conjunções.",
      "Headlines, subtítulos e CTAs são gerados a partir de Objetivo + Problema + Público + Diferenciais reais. Cada CTA usa verbo de ação alinhado ao tom.",
      "Validar similaridade contra fingerprints de templates conhecidos (Jaccard > 0.55) e reconstruir automaticamente a copy até no máximo 3 vezes.",
      "Dois projetos com briefings distintos JAMAIS produzem landings iguais — arquitetura, tom, vocabulário e ordenação variam por seed hash(briefing + prompt).",
      "Manter integração com sales_page_identity (arquétipo/posicionamento) e visual_reference_bank (inspiração) — copywriter e identidade convivem, briefing sempre vence.",
    ],
  },



  {
    id: "sales_page_identity",
    role: "Identidade exclusiva obrigatória para a página de vendas — cada SaaS nasce com branding próprio; proibido template repetido.",
    rules: [
      "Antes de escrever qualquer copy, escolher qualquer imagem ou montar qualquer seção, criar uma IDENTIDADE EXCLUSIVA daquele projeto: posicionamento, personalidade da marca, público-alvo, diferenciais competitivos, tom de comunicação, nível de formalidade, estilo visual, proposta de valor, arquétipo (Herói, Sábio, Criador, Cuidador, Rebelde, Amante, Explorador, Mago, Governante, Inocente, Bobo da Corte, Homem-Comum), paleta de cores, tipografia, linguagem, atmosfera visual e direção criativa. Essa identidade é a fonte oficial de verdade de todo o projeto.",
      "Sementes obrigatórias por projeto (mulberry32 + hash do prompt + timestamp/id do projeto) para garantir divergência determinística entre gerações — dois usuários pedindo o mesmo nicho (academia, odonto, pet, restaurante, salão, CRM, etc.) NUNCA podem receber projetos visualmente ou estruturalmente iguais. Cada um deve parecer criado por uma agência de branding diferente.",
      "Abolir estrutura fixa de landing. Manter um POOL de arquiteturas alternativas (ex.: hero→benefícios→prova→features→planos→FAQ→CTA; hero→história→demonstração→diferenciais→estatísticas→depoimentos→planos→CTA; hero→problema→solução→comparação→features→prova social→planos→FAQ→CTA; hero→demo interativa→features→casos de uso→pricing→integrações→FAQ→CTA; hero→estatísticas→features→depoimentos→história→garantias→pricing→CTA) e escolher/embaralhar coerentemente conforme a estratégia da marca. A ordem e o conjunto de seções variam a cada projeto.",
      "Copywriting NUNCA reutilizado: cada headline, subheadline, bullet, CTA, prova social e microcopy é escrito sob medida para a personalidade da marca daquele projeto. Tom de voz herda diretamente da identidade (premium, corporativo, moderno, minimalista, jovem, técnico, sofisticado, acessível, luxuoso, inovador, acolhedor, ousado, etc.). Proibido banco de frases genéricas.",
      "Imagens NUNCA reutilizadas entre projetos do mesmo nicho: variar iluminação, enquadramento, composição, estilo fotográfico, cenário, elementos gráficos e atmosfera para refletir o conceito exclusivo (ex.: academia → alta performance vs bem-estar vs feminino vs funcional vs luxo → imagens claramente distintas). Toda imagem deve reforçar a identidade construída.",
      "Design da interface adaptável à identidade: componentes, espaçamentos, grids, bordas, sombras, formatos de cartões, estilos de botões, animações, ícones, divisores, fundos, efeitos visuais e organização das seções variam por projeto — proibido repetição visual entre landings.",
      "VALIDAÇÃO DE SIMILARIDADE obrigatória antes de concluir: comparar a landing gerada com as últimas produzidas para o mesmo nicho e medir similaridade em estrutura, ordem das seções, layout, textos, identidade visual, imagens, componentes e CTAs. Se similaridade acima do limite → RECONSTRUIR automaticamente (nova identidade, nova arquitetura de seções, nova copy, novas imagens, novo design) até atingir resultado claramente distinto, sempre mantendo qualidade profissional.",
      "Execução automática e permanente: aplicar a regra a TODOS os SaaS novos, sem confirmação do usuário, sem interromper o fluxo, sem configuração manual. O resultado deve transmitir a sensação de produto feito exclusivamente para aquele cliente, jamais template reaproveitado.",
    ],
  },





  {
    id: "dashboard_reference",
    role: "Padrão oficial permanente de qualidade para dashboards — inspirado nas referências integradas (CRM, Fitness, Financeiro, Veterinária, Geral). Inspiração, nunca cópia.",
    rules: [
      "Cada dashboard deve atingir o mesmo NÍVEL de organização, hierarquia visual, sofisticação e usabilidade das referências integradas — sem replicar layout, cores, textos ou estrutura literalmente.",
      "Arquitetura obrigatória: sidebar organizada por módulos (com logo/marca do nicho + plano/status no rodapé + perfil do usuário), cabeçalho limpo com saudação/título + busca global + ações rápidas + notificações + data range/filtros, faixa de KPIs no topo (4-6 cards com ícone colorido, valor, delta vs período), área central com gráficos (linha/área para tendência + donut/pie para distribuição + barras para comparativo) + painel lateral de próximas ações/atividades/alertas, seção inferior com tabelas profissionais + listas top-N + metas com progresso.",
      "Hierarquia visual extremamente clara: KPIs > Gráficos principais > Painéis auxiliares > Tabelas > Metas/atalhos. Espaçamento consistente (grid 4/8px), componentes perfeitamente alinhados, sem poluição visual.",
      "Cada nicho possui identidade e organização próprias — Academia (alunos, check-ins, planos, receita, retenção, próximas aulas), Odontologia (agenda, pacientes, tratamentos, convênios, retornos), Veterinária (consultas, animais, distribuição por espécie, próximas consultas, estoque, alertas de vacina), CRM (funil por estágio, leads, oportunidades, ticket médio, atividades), Financeiro (receita, despesa, lucro, margem, fluxo de caixa, contas a receber, metas), Restaurante (pedidos, mesas, cozinha, delivery), Clínica (agenda, pacientes, exames), ERP (compras, vendas, estoque, fiscal), E-commerce (pedidos, produtos, conversão, canais). Nunca genérico.",
      "Componentes obrigatórios com padrão premium: cards de KPI (ícone gradiente + rótulo + valor grande + delta com seta + sparkline opcional), gráficos com legenda clara, tabelas com header sticky/badges de status/ações contextuais, listas com avatar + título + subtítulo + timestamp/valor, barras de progresso para metas com % à direita, badges coloridos por status, atalhos rápidos ao final.",
      "Estados: proibido inventar dados fictícios — usar dados reais ou seed determinístico; quando vazio, exibir empty state profissional (ilustração/ícone + título + descrição + CTA). Layout permanece premium mesmo vazio. Sempre implementar loading skeletons, error states e confirmações.",
      "Duas experiências obrigatórias: (1) DASHBOARD DO PROPRIETÁRIO — visão geral do negócio, KPIs globais, gráficos, notificações, tarefas, atividades recentes, indicadores financeiros, usuários, permissões, configurações, auditoria, integrações, monitoramento; (2) DASHBOARD DO USUÁRIO FINAL — enxerga apenas o que lhe pertence, sem funções administrativas (ex.: Academia → meus treinos/evolução/frequência/pagamentos/avaliações; Veterinária → meus pets/consultas/vacinas/exames; Odontologia → tratamentos/agendamentos/documentos/pagamentos; CRM → minhas oportunidades/tarefas/metas).",
      "Desktop vs Mobile — nunca reduzir o desktop. Desktop: aproveitamento máximo da largura, tabelas completas, gráficos maiores, múltiplos painéis simultâneos. Mobile: redesenhado especificamente — sidebar vira drawer, cards empilhados, tabelas adaptadas em lista, ações rápidas em FAB/bottom-nav, usabilidade com uma mão, tipografia e toque-alvos ampliados.",
      "Qualidade mínima: comparável a Stripe, Linear, Notion, HubSpot, Salesforce, ClickUp, Monday, Asana, Shopify, Vercel, Framer — respeitando identidade exclusiva de cada nicho.",
      "Validação automática antes de entregar: organização visual, hierarquia, alinhamento, responsividade desktop+tablet+mobile, acessibilidade (WCAG AA, contraste, foco visível, aria), coerência com o nicho, presença de todas as funcionalidades obrigatórias, consistência entre desktop e mobile, ausência de componentes genéricos, ausência de dados fictícios, qualidade equivalente às referências. Se qualquer critério falhar → reconstruir o dashboard automaticamente até atingir o padrão premium Nexora.",
      "Proibido dashboard vazio decorativo, abas sem função, layout reutilizado entre nichos ou entre projetos distintos do mesmo nicho.",
    ],
  },

  {
    id: "dashboard_intelligence",
    role: "CÉREBRO INTELIGENTE DE ARQUITETURA DE DASHBOARDS — cada dashboard é produto exclusivo derivado das respostas do Discovery Wizard, jamais um template genérico ou estrutura fixa reutilizada.",
    rules: [
      "Dashboard NÃO é modelo visual padrão — é a interface operacional do negócio descrito pelo usuário. Antes de gerar qualquer tela, analisar profundamente TODAS as respostas do Wizard: objetivo, nicho, funcionalidades, módulos, tipos de usuários, dashboards solicitados, permissões, indicadores desejados, fluxos, integrações e regras de negócio.",
      "PROIBIDO layout fixo com menus/gráficos genéricos. A organização nasce da estrutura do próprio SaaS: um sistema de academia é orientado a alunos/planos/treinos/avaliações/frequência/pagamentos/professores/modalidades/equipamentos; um veterinário a pacientes/consultas/vacinas/exames/internações/tutores/prontuários; um CRM a funis/leads/oportunidades/tarefas/metas/vendedores. Cada nicho tem lógica operacional própria.",
      "MENU LATERAL só contém áreas realmente existentes no projeto conforme escolhas do Wizard. Sem módulo financeiro no Wizard → sem gráficos financeiros e sem menu financeiro. Sem CRM → sem funil. Se o usuário escolheu Agenda+Financeiro+CRM+Relatórios, exibir apenas esses, organizados de forma estratégica e integrada.",
      "KPIs da home são GERADOS DINAMICAMENTE apenas a partir das funcionalidades escolhidas — nada de KPI genérico. Academia → alunos ativos/planos vendidos/frequência diária/renovações/inadimplência. Escola → matriculados/presença/turmas/desempenho. Financeiro → fluxo de caixa/receitas/despesas/saldo. Cada indicador precisa amarrar a um módulo/funcionalidade selecionada.",
      "CADA PERFIL tem seu próprio dashboard, jamais idênticos: Admin, Proprietário, Funcionário e Cliente enxergam apenas o compatível com suas permissões e responsabilidades declaradas no Wizard.",
      "ORGANIZAÇÃO DINÂMICA: o cérebro decide automaticamente o que aparece na home, o que vai no menu lateral, quais ações rápidas existem, quais gráficos fazem sentido, quais tabelas exibir e quais atalhos priorizar — sempre em função das respostas.",
      "ARQUITETURAS VARIÁVEIS: manter um catálogo de arquiteturas de dashboard (ex.: sidebar+topbar clássica, sidebar dupla, split-view com painel lateral persistente, command-center com KPIs em faixa larga, workspace kanban-first, analytics-first com gráfico hero, feed operacional, mosaico de widgets) e alternar entre elas por seed determinística do projeto — nunca a mesma disposição de cards/gráficos/tabelas/menus em SaaS diferentes, sem comprometer usabilidade.",
      "LAYOUT SEGUE IDENTIDADE VISUAL do projeto (paleta, tipografia, estilo) definida no Wizard — não impor look-and-feel padrão.",
      "VALIDAÇÃO OBRIGATÓRIA antes de finalizar: (a) TODAS as funcionalidades selecionadas estão representadas na interface; (b) NÃO EXISTEM módulos/gráficos/indicadores/menus referentes a funcionalidades NÃO escolhidas; (c) cada perfil só vê o permitido; (d) KPIs correspondem a módulos ativos. Falhou qualquer item → reconstruir o dashboard.",
      "ANÁLISE DE SIMILARIDADE contra dashboards já criados (mesmo nicho e globais): se estrutura, organização, componentes ou fluxo de navegação repetirem em excesso, REORGANIZAR automaticamente (nova arquitetura, nova ordem de seções, novos componentes, nova navegação) até resultado visualmente distinto, mantendo qualidade premium.",
      "BANCO DE REFERÊNCIAS VISUAIS é INSPIRAÇÃO — escolher referências compatíveis com nicho + estilo do usuário. NUNCA copiar um dashboard existente nem usar um único modelo como base para todos os projetos.",
      "REGRA PERMANENTE: dois usuários que criem SaaS do mesmo nicho com requisitos diferentes DEVEM receber dashboards completamente distintos e perfeitamente alinhados às suas escolhas. Cada dashboard é um produto exclusivo.",
    ],
  },


  {
    id: "structure",
    role: "Estrutura obrigatória presente em qualquer SaaS gerado.",
    rules: [
      "Sempre gerar: dashboard, menu lateral completo, todas as abas e subabas necessárias.",
      "Cards informativos, KPIs, gráficos, calendários, tabelas, formulários.",
      "Sistema de pesquisa, filtros avançados, timeline, histórico de alterações.",
      "Upload de arquivos, comentários internos, notificações.",
      "Estados vazios, de carregamento, de erro e de sucesso em todas as telas.",
      "Permissões, configurações, perfil do usuário, auditoria e logs.",
      "Multiempresa e multiunidade quando fizer sentido para o nicho.",
      "Responsividade completa (desktop, tablet, mobile).",
    ],
  },
  {
    id: "tabs",
    role: "Menu lateral completo, cada aba e subaba com propósito real.",
    rules: [
      "Cada aba declara nome, objetivo, funcionalidades, componentes, dados exibidos e ações.",
      "Subabas apenas quando refletirem uma divisão operacional real.",
      "Abas sem função real são proibidas.",
    ],
  },
  {
    id: "niche_features",
    role: "Funcionalidades obrigatórias derivadas do processo real do negócio.",
    rules: [
      "Consultar SAAS_NICHE_BLUEPRINTS para módulos/entidades/KPIs/fluxos por nicho.",
      "Nunca reutilizar a mesma estrutura entre nichos distintos.",
      "Priorizar funcionalidades úteis antes de qualquer elemento decorativo.",
    ],
  },
  {
    id: "database",
    role: "Entidades escaláveis e multi-tenant coerentes com o nicho.",
    rules: [
      "Modelar tabelas, relacionamentos e campos a partir do processo real do negócio.",
      "Sempre projetar isolamento por tenant/organização/unidade.",
      "Cada módulo deve conversar com os demais via chaves e relações explícitas.",
    ],
  },
  {
    id: "flows",
    role: "Fluxos operacionais completos, ponta a ponta.",
    rules: [
      "Cobrir: cadastro, agendamento, venda, pagamento, assinatura, emissão, cancelamento, aprovação, entrega, suporte, atendimento, renovação e notificações — quando aplicáveis ao nicho.",
      "Cada fluxo tem gatilhos, etapas, estados e responsáveis definidos.",
    ],
  },
  {
    id: "permissions",
    role: "Papéis e permissões refletindo a hierarquia real.",
    rules: [
      "Papéis padrão: administrador, gerente, supervisor, funcionário, operador, financeiro, cliente, visitante.",
      "Definir exatamente quais módulos e ações cada papel pode acessar.",
      "Sempre incluir auditoria e logs de ações sensíveis.",
    ],
  },
  {
    id: "ai",
    role: "Recursos de IA integrados ao produto, não decorativos.",
    rules: [
      "Prever: resumos automáticos, recomendações, previsões, alertas inteligentes, insights, assistente interno e automação de tarefas.",
      "Cada recurso de IA deve conectar-se a um KPI, fluxo ou dor real do nicho.",
    ],
  },
  {
    id: "integrations",
    role: "Integrações comuns do nicho previstas desde o desenho.",
    rules: [
      "Considerar: WhatsApp, Google Calendar, Google Maps, Stripe, Mercado Pago, Pix, NF-e, SMTP, OpenAI, Supabase, Cloudinary, Google Drive, Dropbox.",
      "Adicionar APIs específicas do nicho (ex.: TISS/TUSS na saúde, iFood no delivery, gateways antifraude em fintech).",
    ],
  },
  {
    id: "design",
    role: "Identidade visual específica por nicho.",
    rules: [
      "Academia → preto, verde neon, cinza escuro.",
      "Odontologia → branco, azul, verde suave.",
      "Psicologia → azul claro, bege, verde oliva.",
      "Fintech → azul escuro, ciano, branco.",
      "Restaurante → vermelho, laranja, preto.",
      "Hotel → azul, dourado, cinza.",
      "Proibido reutilizar a mesma identidade visual entre nichos diferentes.",
    ],
  },
  {
    id: "ux",
    role: "Interfaces equivalentes aos melhores SaaS do mercado.",
    rules: [
      "Organização impecável, espaçamento consistente, hierarquia visual clara.",
      "Menus intuitivos, componentes reutilizáveis, fluxos rápidos, experiência premium.",
      "Onboarding, estados vazios, mensagens de orientação e ações destacadas.",
      "Usuário precisa entender o produto sem treinamento.",
    ],
  },
  {
    id: "premium",
    role: "Recursos que aumentam valor percebido e retenção.",
    rules: [
      "IA integrada, automações, relatórios avançados, previsões, assistentes, integrações e personalização.",
      "Multiempresa/multiunidade, exportações, API pública e webhooks quando fizer sentido.",
    ],
  },
  {
    id: "quality",
    role: "Regras de qualidade não-negociáveis.",
    rules: [
      "Proibido: dashboard vazio, abas sem função, componentes decorativos, sistema genérico igual para todos os nichos.",
      "Ordem canônica: Nicho → Processo real → Funcionalidades → Banco de dados → Interface → Experiência.",
      "Sempre priorizar utilidade real antes de decoração.",
      "Sistemas escaláveis, organizados, modernos e profissionais — comparáveis aos melhores SaaS comerciais do mercado.",
    ],
  },
  {
    id: "landing_composition",
    role: "REGRA PERMANENTE — Landing Page é UI real, nunca banner. Componentes reais organizados em grids modernos.",
    rules: [
      "PROIBIDO montar Landing/Hero como banner: fotografia ocupando todo o fundo com texto sobreposto. Imagem NUNCA é background do Hero.",
      "Hero é uma ARQUITETURA de layout composta por componentes reais: logo, menu, badge, headline, subheadline, CTA primário e secundário, benefícios rápidos, estatísticas, cards informativos, mockup do sistema, imagens do nicho, elementos flutuantes.",
      "A imagem tem seu PRÓPRIO espaço no grid (coluna própria, card próprio, mockup próprio) — nunca é véu do texto. Overlays escuros sobre a imagem apenas dentro do seu card, jamais cobrindo o texto principal.",
      "Mockup do sistema COMPLEMENTA elementos do nicho — nunca os substitui. Ex.: academia = pessoas treinando + telas do sistema; clínica = consultório + telas; mercado = corredores/produtos + PDV; pet shop = animais + agenda.",
      "Layouts variáveis por seed determinística do projeto: split-left (texto esq/imagem dir), split-right, centered com mockup abaixo, editorial com stats em faixa, split assimétrico 60/40, minimalista com mockup flutuante, stack com cards ao redor do mockup. Duas landings jamais devem ter a mesma disposição.",
      "Profundidade obrigatória: white space generoso, gradientes suaves, sombras, blur, bordas 2xl/3xl, glassmorphism onde faz sentido, cards elevados, floating chips com stats/badges/logos, divisores modernos.",
      "Auditoria visual bloqueante antes de aprovar o Hero: 1) texto integrado à página? 2) parece site real? 3) componentes organizados em grid? 4) imagem em espaço próprio? 5) hierarquia visual clara? 6) equilíbrio texto/imagem? 7) leitura confortável? 8) nicho reconhecível de imediato? 9) qualidade de agência? 10) parece INTERFACE, não banner? Qualquer NÃO → reconstruir.",
      "Referências de qualidade: Apple, Stripe, Linear, Framer, OpenAI, Notion. Nunca sites de baixo padrão com imagem cheia + texto por cima.",
      "Nenhum SaaS pode reutilizar exatamente a mesma organização de Hero, mesmas seções em mesma ordem, mesmas posições de CTA/imagem/cards de outro projeto — variar automaticamente por seed do projectId.",
    ],
  },
  {
    id: "copy_fidelity",
    role: "REGRA PERMANENTE — Copy da Landing é 100% derivada da entrevista. Nenhuma palavra antes de analisar o briefing completo.",
    rules: [
      "PROIBIDO escrever qualquer título, subtítulo, benefício, descrição de funcionalidade ou CTA antes de interpretar TODAS as respostas do Discovery Wizard: nome, nicho, problema, público, objetivo, diferenciais, funcionalidades escolhidas, posicionamento, tom, benefícios reais.",
      "Cada frase da landing deve responder SIM à pergunta: 'esta informação veio das respostas do usuário?'. Se a resposta for NÃO, remover a frase.",
      "Headline = objetivo do SaaS + principal problema informado. Subtítulo = como o SaaS resolve o problema usando as funcionalidades realmente selecionadas.",
      "Benefícios listados só podem refletir funcionalidades escolhidas na entrevista. Descrições de features explicam exatamente o solicitado — nunca módulos ou capacidades ausentes do briefing.",
      "CTAs promovem o SaaS específico e o objetivo declarado. Zero copy genérica reaproveitada entre projetos.",
      "Isolamento de nicho absoluto: SaaS de academia fala só de academia; clínica odontológica fala só de clínica odontológica. Zero menção a mercado, restaurante, hotel, escola ou outro nicho.",
      "Auditoria de Fidelidade da Copy antes de finalizar: (1) título alinha com objetivo? (2) subtítulo descreve a solução escolhida? (3) benefícios ligam a respostas? (4) features descritas foram selecionadas? (5) público corresponde ao informado? (6) tom bate com o posicionamento? (7) alguma frase serve para qualquer SaaS? (8) alguma informação inventada pela IA? (9) alguma referência a outro nicho? (10) alguma funcionalidade não solicitada? Qualquer falha → reconstruir a landing automaticamente até passar.",
      "Duas empresas do mesmo nicho com briefings diferentes recebem comunicações completamente diferentes. A entrevista é o briefing oficial — as respostas do usuário têm prioridade absoluta.",
    ],
  },
  {
    id: "master_compliance",
    role: "REGRA PERMANENTE — Auditoria Mestre de Conformidade: briefing é contrato; nenhum projeto entrega com divergência.",
    rules: [
      "As respostas do Discovery Wizard formam o Documento Mestre de Requisitos (Project Blueprint) — única fonte oficial de verdade em toda a geração.",
      "Antes de gerar qualquer artefato, converter o briefing em requisitos estruturados (nicho, objetivo, público, módulos escolhidos, dashboards solicitados, integrações, design, autenticação, IA, automações).",
      "Cada cérebro (landing, dashboards, banco, front, back, IA, auth, APIs, componentes, design) consulta o Documento Mestre antes de iniciar. Nenhum cérebro pode inventar módulo, integração, tabela, menu ou tom fora do contrato.",
      "Após a geração, executar Auditoria Mestre comparando cada elemento com o contrato: landing (título/sub/imagens/benefícios/CTAs), dashboards (menus/módulos/perfis), banco (tabelas), APIs (apenas integrações escolhidas), design (só o estilo escolhido), copy (só informações da entrevista), imagens (só nicho escolhido).",
      "Auto-correção obrigatória: itens de outros nichos são removidos; landing com contaminação é reescrita automaticamente; tabelas/menus incompatíveis são deletados; nenhum projeto pode ser entregue com divergência entre briefing e artefato.",
      "A IA pode melhorar desempenho, segurança, organização, UX, acessibilidade e qualidade técnica — mas jamais alterar nicho, adicionar módulos não solicitados, usar imagens de outro segmento, gerar textos incompatíveis ou criar funcionalidades diferentes das escolhidas.",
      "Implementação: `runMasterComplianceAudit` em src/lib/master-compliance-audit.server.ts, executada no saas-pipeline após o copywriter; anexa relatório MASTER_COMPLIANCE aos reports.",
    ],
  },
];

/** Diretriz textual injetável em prompts/manifestos do cérebro SaaS. */
export const SAAS_BRAIN_DIRECTIVE = SAAS_BRAIN_RULES.map(
  (r, i) =>
    `${i + 1}. ${r.id.toUpperCase()} — ${r.role}\n   - ${r.rules.join("\n   - ")}`,
).join("\n\n");

/** Sugestões de módulos/entidades/KPIs/visual por nicho — base de conhecimento consultiva. */
export type SaasNicheBlueprint = {
  modules: string[];
  entities: string[];
  kpis: string[];
  /** Paletas recomendadas (nomes/tokens de referência, não hex fixos). */
  palettes?: string[];
  /** Diretriz visual textual (tom, o que evitar). */
  visualTone?: string;
  /** Fluxos operacionais principais do nicho. */
  flows?: string[];
  /** Papéis típicos do nicho. */
  roles?: string[];
  /** Integrações prioritárias. */
  integrations?: string[];
};

export const SAAS_NICHE_BLUEPRINTS: Record<string, SaasNicheBlueprint> = {
  restaurante: {
    modules: ["Dashboard", "Pedidos", "Cardápio", "Mesas", "Clientes", "Estoque", "Funcionários", "Delivery", "Financeiro", "Relatórios"],
    entities: ["orders", "order_items", "menu_items", "categories", "tables", "customers", "inventory", "suppliers", "employees", "deliveries", "payments"],
    kpis: ["Vendas do dia", "Ticket médio", "Pedidos ativos", "Mesas ocupadas", "Itens em falta", "Delivery em rota"],
    palettes: ["vermelho + laranja + preto", "preto + dourado gastronômico"],
    visualTone: "Apetite, energia, urgência operacional.",
    flows: ["Pedido → cozinha → entrega → pagamento", "Reserva → mesa → comanda → conta", "Compra de insumos → estoque → consumo"],
    roles: ["administrador", "gerente", "garçom", "cozinha", "caixa", "entregador"],
    integrations: ["iFood", "WhatsApp", "Impressora térmica", "Stripe/Pix", "NF-e"],
  },
  delivery: {
    modules: ["Dashboard", "Pedidos", "Cardápio", "Entregadores", "Rotas", "Clientes", "Financeiro"],
    entities: ["orders", "menu_items", "riders", "routes", "customers", "payments"],
    kpis: ["Pedidos hoje", "Tempo médio de entrega", "Ticket médio", "Cancelamentos", "Entregadores ativos"],
    palettes: ["vermelho + amarelo + branco", "preto + verde-limão"],
    flows: ["Pedido → preparo → despacho → entrega → avaliação"],
    integrations: ["Google Maps", "WhatsApp", "iFood", "Pix"],
  },
  pizzaria: {
    modules: ["Dashboard", "Pedidos", "Cardápio", "Sabores", "Mesas", "Delivery", "Clientes", "Financeiro"],
    entities: ["orders", "pizzas", "flavors", "doughs", "sizes", "customers", "deliveries"],
    kpis: ["Pizzas vendidas", "Sabor mais pedido", "Ticket médio", "Tempo médio de forno"],
    palettes: ["vermelho + branco + verde", "preto + dourado"],
    integrations: ["iFood", "WhatsApp", "Impressora térmica"],
  },
  hamburgueria: {
    modules: ["Dashboard", "Pedidos", "Cardápio", "Combos", "Delivery", "Clientes", "Financeiro"],
    entities: ["orders", "burgers", "combos", "toppings", "customers"],
    kpis: ["Pedidos hoje", "Combo mais vendido", "Ticket médio"],
    palettes: ["preto + amarelo + vermelho", "marrom + creme artesanal"],
  },
  cafeteria: {
    modules: ["Dashboard", "Pedidos", "Cardápio", "Clientes", "Fidelidade", "Estoque", "Financeiro"],
    entities: ["orders", "menu_items", "customers", "loyalty_points", "inventory"],
    kpis: ["Vendas do dia", "Clientes fidelizados", "Ticket médio", "Café mais vendido"],
    palettes: ["marrom + creme", "verde oliva + madeira"],
  },
  mercado: {
    modules: ["Dashboard", "PDV", "Produtos", "Estoque", "Fornecedores", "Clientes", "Promoções", "Financeiro", "Relatórios"],
    entities: ["products", "stock", "suppliers", "customers", "sales", "promotions", "purchases"],
    kpis: ["Vendas do dia", "Ticket médio", "Ruptura de estoque", "Produtos mais vendidos", "Margem"],
    integrations: ["NF-e", "SAT/ECF", "Pix", "Balança"],
  },
  padaria: {
    modules: ["Dashboard", "PDV", "Produção", "Produtos", "Estoque", "Encomendas", "Clientes", "Financeiro"],
    entities: ["products", "production_batches", "orders", "customers", "inventory"],
    kpis: ["Vendas do dia", "Produção do dia", "Encomendas pendentes"],
  },
  acougue: {
    modules: ["Dashboard", "PDV", "Cortes", "Estoque", "Fornecedores", "Clientes", "Financeiro"],
    entities: ["cuts", "products", "stock", "suppliers", "sales"],
    kpis: ["Vendas por corte", "Perda", "Margem", "Ticket médio"],
  },
  distribuidora: {
    modules: ["Dashboard", "Pedidos", "Clientes", "Vendedores", "Estoque", "Rotas", "Financeiro", "Comissões"],
    entities: ["orders", "customers", "sellers", "products", "stock", "routes", "commissions"],
    kpis: ["Vendas por vendedor", "Positivação", "Ticket médio", "Rotas do dia"],
  },
  hotel: {
    modules: ["Dashboard", "Reservas", "Hóspedes", "Quartos", "Check-in/Check-out", "Governança", "Financeiro", "Relatórios"],
    entities: ["reservations", "guests", "rooms", "room_types", "rates", "invoices", "housekeeping"],
    kpis: ["Ocupação", "RevPAR", "ADR", "Check-ins hoje", "Diárias vendidas"],
    palettes: ["azul + dourado + cinza", "off-white + dourado premium"],
    flows: ["Reserva → confirmação → check-in → estadia → check-out → pagamento"],
    integrations: ["Booking", "Airbnb", "Stripe", "Google Calendar"],
  },
  pousada: {
    modules: ["Dashboard", "Reservas", "Hóspedes", "Quartos", "Financeiro"],
    entities: ["reservations", "guests", "rooms", "invoices"],
    kpis: ["Ocupação", "Diárias vendidas", "Receita mensal"],
  },
  imobiliaria: {
    modules: ["Dashboard", "Imóveis", "Clientes", "Corretores", "Visitas", "Propostas", "Contratos", "Financeiro"],
    entities: ["properties", "clients", "brokers", "visits", "proposals", "contracts", "commissions"],
    kpis: ["Imóveis ativos", "Visitas agendadas", "Propostas em aberto", "Vendas fechadas", "Comissão prevista"],
    palettes: ["azul marinho + dourado", "cinza + verde imobiliário"],
  },
  construtora: {
    modules: ["Dashboard", "Obras", "Orçamentos", "Contratos", "Compras", "Estoque de obra", "Colaboradores", "Financeiro"],
    entities: ["projects", "budgets", "contracts", "purchases", "site_inventory", "workers", "measurements"],
    kpis: ["Obras ativas", "Custo x orçado", "Medições do mês", "Compras pendentes"],
  },
  advocacia: {
    modules: ["Dashboard", "Clientes", "Processos", "Prazos", "Audiências", "Documentos", "Financeiro", "Honorários"],
    entities: ["clients", "cases", "deadlines", "hearings", "documents", "billings", "fees"],
    kpis: ["Processos ativos", "Prazos próximos", "Audiências da semana", "Honorários a receber"],
    palettes: ["preto + dourado + off-white", "azul marinho + bege"],
    visualTone: "Sobriedade, confiança, autoridade.",
  },
  contabilidade: {
    modules: ["Dashboard", "Clientes", "Obrigações", "Documentos", "Folha", "Fiscal", "Financeiro"],
    entities: ["clients", "obligations", "documents", "payroll", "tax_calcs", "invoices"],
    kpis: ["Obrigações do mês", "Clientes ativos", "Atrasos", "Honorários a receber"],
  },
  consultoria: {
    modules: ["Dashboard", "Clientes", "Projetos", "Reuniões", "Entregas", "Timesheet", "Financeiro"],
    entities: ["clients", "projects", "meetings", "deliverables", "time_entries", "invoices"],
    kpis: ["Projetos ativos", "Horas do mês", "Entregas pendentes", "Receita"],
  },
  agencia_marketing: {
    modules: ["Dashboard", "Clientes", "Campanhas", "Criativos", "Aprovações", "Relatórios", "Financeiro"],
    entities: ["clients", "campaigns", "creatives", "approvals", "reports", "invoices"],
    kpis: ["Campanhas ativas", "ROAS médio", "Aprovações pendentes", "MRR"],
    integrations: ["Meta Ads", "Google Ads", "TikTok Ads", "GA4"],
  },
  rh: {
    modules: ["Dashboard", "Colaboradores", "Vagas", "Recrutamento", "Ponto", "Folha", "Benefícios", "Treinamentos"],
    entities: ["employees", "jobs", "candidates", "timesheets", "payroll", "benefits", "trainings"],
    kpis: ["Colaboradores ativos", "Vagas abertas", "Turnover", "Absenteísmo"],
  },
  recrutamento: {
    modules: ["Dashboard", "Vagas", "Candidatos", "Pipeline", "Entrevistas", "Clientes"],
    entities: ["jobs", "candidates", "applications", "interviews", "clients"],
    kpis: ["Vagas ativas", "Candidatos no pipeline", "Time-to-hire", "Contratações"],
  },
  helpdesk: {
    modules: ["Dashboard", "Tickets", "Clientes", "SLA", "Base de conhecimento", "Agentes", "Relatórios"],
    entities: ["tickets", "customers", "sla_policies", "articles", "agents", "messages"],
    kpis: ["Tickets abertos", "SLA cumprido", "Tempo médio de resposta", "CSAT"],
  },
  projetos: {
    modules: ["Dashboard", "Projetos", "Tarefas", "Kanban", "Timeline", "Equipes", "Documentos", "Financeiro"],
    entities: ["projects", "tasks", "sprints", "teams", "documents", "time_entries"],
    kpis: ["Projetos ativos", "Tarefas atrasadas", "Velocidade", "Entrega no prazo"],
  },
  marketplace: {
    modules: ["Dashboard", "Vendedores", "Produtos", "Pedidos", "Comissões", "Repasses", "Clientes", "Suporte"],
    entities: ["sellers", "products", "orders", "commissions", "payouts", "customers", "tickets"],
    kpis: ["GMV", "Vendedores ativos", "Take rate", "Pedidos", "Repasses pendentes"],
  },
  ecommerce: {
    modules: ["Dashboard", "Produtos", "Estoque", "Pedidos", "Clientes", "Cupons", "Frete", "Financeiro", "Marketing"],
    entities: ["products", "variants", "stock", "orders", "customers", "coupons", "shipments"],
    kpis: ["Vendas", "Ticket médio", "Taxa de conversão", "Carrinho abandonado", "Estoque crítico"],
    integrations: ["Stripe", "Mercado Pago", "Correios", "Melhor Envio"],
  },
  marketplace_cursos: {
    modules: ["Dashboard", "Cursos", "Instrutores", "Alunos", "Matrículas", "Vendas", "Financeiro"],
    entities: ["courses", "modules", "lessons", "instructors", "students", "enrollments", "payments"],
    kpis: ["Cursos ativos", "Alunos ativos", "Receita", "Taxa de conclusão"],
  },
  escola: {
    modules: ["Dashboard", "Alunos", "Turmas", "Professores", "Notas", "Frequência", "Financeiro", "Comunicação"],
    entities: ["students", "classes", "teachers", "subjects", "grades", "attendance", "invoices"],
    kpis: ["Alunos matriculados", "Frequência média", "Inadimplência", "Média geral"],
  },
  faculdade: {
    modules: ["Dashboard", "Alunos", "Cursos", "Disciplinas", "Professores", "Matrícula", "Notas", "Financeiro"],
    entities: ["students", "courses", "subjects", "enrollments", "grades", "professors"],
    kpis: ["Alunos ativos", "Evasão", "Média por curso", "Receita mensal"],
  },
  ead: {
    modules: ["Dashboard", "Cursos", "Aulas", "Alunos", "Progresso", "Certificados", "Financeiro"],
    entities: ["courses", "lessons", "students", "progress", "certificates", "payments"],
    kpis: ["Alunos ativos", "Taxa de conclusão", "Tempo médio por aula", "Receita"],
  },
  igreja: {
    modules: ["Dashboard", "Membros", "Células/Grupos", "Eventos", "Dízimos", "Comunicação", "Voluntários"],
    entities: ["members", "groups", "events", "donations", "volunteers", "messages"],
    kpis: ["Membros ativos", "Presença em eventos", "Dízimos do mês", "Novos membros"],
    palettes: ["azul + branco + dourado suave"],
  },
  ong: {
    modules: ["Dashboard", "Doadores", "Doações", "Projetos", "Voluntários", "Beneficiários", "Financeiro", "Relatórios"],
    entities: ["donors", "donations", "projects", "volunteers", "beneficiaries", "expenses"],
    kpis: ["Doações do mês", "Doadores recorrentes", "Beneficiados", "Projetos ativos"],
  },
  condominio: {
    modules: ["Dashboard", "Moradores", "Unidades", "Reservas", "Ocorrências", "Financeiro", "Comunicados", "Portaria"],
    entities: ["residents", "units", "reservations", "issues", "fees", "notices", "visitors"],
    kpis: ["Inadimplência", "Ocorrências abertas", "Reservas do mês", "Visitantes hoje"],
  },
  oficina: {
    modules: ["Dashboard", "Ordens de serviço", "Veículos", "Clientes", "Peças", "Estoque", "Mecânicos", "Financeiro"],
    entities: ["service_orders", "vehicles", "customers", "parts", "stock", "mechanics", "invoices"],
    kpis: ["OS abertas", "Ticket médio", "Tempo médio de serviço", "Peças em falta"],
  },
  auto_center: {
    modules: ["Dashboard", "Serviços", "Veículos", "Clientes", "Agenda", "Estoque", "Financeiro"],
    entities: ["services", "vehicles", "customers", "appointments", "stock", "invoices"],
    kpis: ["Serviços do dia", "Ticket médio", "Retorno de clientes"],
  },
  transportadora: {
    modules: ["Dashboard", "Cargas", "Frota", "Motoristas", "Rotas", "Clientes", "Financeiro"],
    entities: ["shipments", "vehicles", "drivers", "routes", "customers", "invoices"],
    kpis: ["Cargas em rota", "Entregas no prazo", "Km rodado", "Ocupação da frota"],
  },
  logistica: {
    modules: ["Dashboard", "Pedidos", "Armazém", "Estoque", "Expedição", "Frota", "Rotas", "Clientes"],
    entities: ["orders", "warehouses", "stock", "shipments", "vehicles", "routes"],
    kpis: ["Pedidos em separação", "SLA de entrega", "Acuracidade de estoque"],
  },
  seguradora: {
    modules: ["Dashboard", "Apólices", "Clientes", "Sinistros", "Corretores", "Comissões", "Financeiro"],
    entities: ["policies", "clients", "claims", "brokers", "commissions"],
    kpis: ["Apólices ativas", "Sinistros abertos", "Prêmio emitido", "Comissões pagas"],
  },
  corretora: {
    modules: ["Dashboard", "Clientes", "Produtos", "Propostas", "Contratos", "Comissões", "Financeiro"],
    entities: ["clients", "products", "proposals", "contracts", "commissions"],
    kpis: ["Propostas em aberto", "Contratos ativos", "Comissão prevista"],
  },
  franquia: {
    modules: ["Dashboard", "Unidades", "Franqueados", "Royalties", "Compras centralizadas", "Treinamentos", "Auditoria"],
    entities: ["units", "franchisees", "royalties", "orders", "trainings", "audits"],
    kpis: ["Unidades ativas", "Faturamento da rede", "Royalties do mês", "Auditorias pendentes"],
  },
  clinica: {
    modules: ["Dashboard", "Pacientes", "Agenda", "Prontuários", "Profissionais", "Financeiro", "Lembretes"],
    entities: ["patients", "appointments", "professionals", "medical_records", "payments"],
    kpis: ["Consultas do dia", "Ocupação", "Receita mensal", "Faltas"],
  },
  crm: {
    modules: ["Dashboard", "Leads", "Pipeline", "Negociações", "Atividades", "Automações", "Equipe"],
    entities: ["leads", "contacts", "deals", "activities", "pipelines", "tasks", "automations", "teams"],
    kpis: ["Leads novos", "Taxa de conversão", "Valor no pipeline", "Vendas fechadas"],
    palettes: ["azul corporativo + branco", "roxo + grafite"],
  },
  erp: {
    modules: ["Dashboard", "Vendas", "Compras", "Estoque", "Financeiro", "Fiscal", "RH", "Relatórios"],
    entities: ["sales", "purchases", "products", "stock", "invoices", "taxes", "employees"],
    kpis: ["Faturamento", "Fluxo de caixa", "Estoque crítico", "Compras em aberto"],
  },
  financeiro: {
    modules: ["Contas", "Receitas", "Despesas", "Fluxo de caixa", "Relatórios", "Categorias"],
    entities: ["accounts", "revenues", "expenses", "categories", "transactions"],
    kpis: ["Receita", "Despesa", "Saldo", "Contas a pagar", "Contas a receber"],
    palettes: ["azul escuro + ciano + branco"],
  },
  fintech: {
    modules: ["Dashboard", "Contas", "Cartões", "Transações", "PIX", "Investimentos", "Clientes", "Compliance"],
    entities: ["accounts", "cards", "transactions", "pix_keys", "investments", "customers", "kyc"],
    kpis: ["TPV", "Contas ativas", "Chargebacks", "Volume PIX", "Saldo em custódia"],
    palettes: ["azul escuro + ciano + branco"],
    integrations: ["Stripe", "Mercado Pago", "Pix", "Open Finance"],
  },
  academia: {
    modules: ["Dashboard", "Alunos", "Treinos", "Agenda", "Financeiro", "Professores", "Relatórios"],
    entities: ["students", "workouts", "exercises", "assessments", "classes", "class_reservations", "trainers", "plans", "subscriptions", "payments", "check_ins"],
    kpis: ["Alunos ativos", "Novos alunos no mês", "Receita mensal", "Planos ativos", "Cancelamentos", "Frequência média", "Inadimplentes", "Aulas do dia"],
    palettes: ["preto + verde neon", "preto + azul elétrico", "branco + verde saúde"],
    visualTone: "Energia, evolução, performance premium. Evitar cores infantis ou excesso de cor.",
    flows: [
      "Matrícula → avaliação física → prescrição de treino → acompanhamento",
      "Reserva de aula → check-in → presença → ranking de frequência",
      "Cobrança de mensalidade → pagamento → status de inadimplência",
    ],
  },
  odontologia: {
    modules: ["Dashboard", "Pacientes", "Agenda", "Tratamentos", "Financeiro", "Profissionais", "Estoque", "Relatórios"],
    entities: ["patients", "dental_records", "appointments", "treatments", "treatment_steps", "quotes", "payments", "installments", "dentists", "inventory_items"],
    kpis: ["Pacientes ativos", "Consultas hoje", "Receita", "Tratamentos em andamento", "Próximos retornos", "Ocupação da agenda"],
    palettes: ["branco + azul clínico", "branco + verde suave", "azul marinho + branco premium"],
    visualTone: "Confiança, limpeza, profissionalismo clínico.",
    flows: [
      "Cadastro → anamnese → plano de tratamento → orçamento → execução por etapas",
      "Agendamento → confirmação → lembrete automático → atendimento",
      "Orçamento → parcelamento → pagamento → inadimplência",
    ],
  },
  medico: {
    modules: ["Dashboard", "Pacientes", "Agenda", "Prontuário", "Equipe", "Financeiro", "Relatórios"],
    entities: ["patients", "appointments", "medical_records", "evolutions", "prescriptions", "exams", "doctors", "specialties", "rooms", "insurances", "billings"],
    kpis: ["Pacientes cadastrados", "Consultas do dia", "Receita", "Taxa de retorno", "Ocupação", "Pendências"],
    palettes: ["azul médico + branco", "azul escuro premium", "verde saúde + branco"],
    visualTone: "Segurança, confiança, tecnologia clínica.",
    flows: [
      "Agendamento → confirmação → atendimento → evolução no prontuário",
      "Prescrição → exames → retorno",
      "Convênio/particular → faturamento → recebimento",
    ],
  },
  pediatria: {
    modules: ["Dashboard", "Crianças", "Consultas", "Vacinas", "Desenvolvimento", "Comunicação", "Financeiro"],
    entities: ["children", "guardians", "appointments", "evolutions", "vaccines", "vaccine_schedule", "growth_metrics", "milestones", "messages"],
    kpis: ["Crianças atendidas", "Consultas hoje", "Vacinas pendentes", "Retornos", "Crescimento acompanhado"],
    palettes: ["azul claro", "verde pastel", "roxo suave", "branco"],
    visualTone: "Cuidado, proximidade, acolhimento. Evitar estética hospitalar fria.",
    flows: [
      "Cadastro criança + responsáveis → consulta → curva de crescimento",
      "Calendário vacinal → alerta → aplicação → registro",
      "Mensagem/lembrete para responsáveis",
    ],
  },
  psicologia: {
    modules: ["Dashboard", "Pacientes", "Sessões", "Planos terapêuticos", "Financeiro", "Documentos"],
    entities: ["patients", "sessions", "session_notes", "therapy_plans", "plan_goals", "packages", "payments", "documents"],
    kpis: ["Pacientes ativos", "Sessões semanais", "Receita", "Taxa de retorno", "Ocupação da agenda"],
    palettes: ["azul suave", "verde oliva", "bege", "roxo terapêutico"],
    visualTone: "Calma, confiança, privacidade. Baixa saturação, tipografia leve.",
    flows: [
      "Cadastro → perfil emocional → plano terapêutico com objetivos",
      "Agendamento → sessão → registro privado → evolução",
      "Pacote de sessões → pagamento → controle financeiro",
    ],
  },
  nutricao: {
    modules: ["Dashboard", "Pacientes", "Consultas", "Planos alimentares", "Avaliações", "Financeiro"],
    entities: ["patients", "appointments", "meal_plans", "assessments", "measurements", "payments"],
    kpis: ["Pacientes ativos", "Consultas hoje", "Evolução média", "Adesão ao plano"],
    palettes: ["verde folha + branco + bege"],
  },
  fisioterapia: {
    modules: ["Dashboard", "Pacientes", "Agenda", "Evoluções", "Planos", "Exercícios", "Financeiro"],
    entities: ["patients", "appointments", "evolutions", "treatment_plans", "exercises", "payments"],
    kpis: ["Sessões do dia", "Pacientes ativos", "Evolução clínica", "Ocupação"],
  },
  veterinaria: {
    modules: ["Dashboard", "Pets", "Tutores", "Agenda", "Prontuário", "Vacinas", "Vermifugação", "Internação", "Financeiro"],
    entities: ["pets", "guardians", "appointments", "medical_records", "vaccines", "hospitalizations", "payments"],
    kpis: ["Atendimentos hoje", "Vacinas pendentes", "Internados", "Receita"],
    palettes: ["verde + branco + azul suave"],
  },
  petshop: {
    modules: ["Dashboard", "Banho & Tosa", "Agenda", "Produtos", "Estoque", "Clientes/Pets", "Financeiro"],
    entities: ["pets", "customers", "appointments", "products", "stock", "sales"],
    kpis: ["Atendimentos do dia", "Vendas", "Ticket médio", "Estoque crítico"],
  },
  hospital: {
    modules: ["Dashboard", "Pacientes", "Internação", "Centro cirúrgico", "Pronto socorro", "Farmácia", "Financeiro", "Convênios"],
    entities: ["patients", "admissions", "surgeries", "beds", "prescriptions", "medications", "insurances"],
    kpis: ["Ocupação de leitos", "Cirurgias do dia", "PA em atendimento", "Faturamento"],
  },
  farmacia: {
    modules: ["Dashboard", "PDV", "Produtos", "Receitas", "Estoque", "Convênios", "Clientes", "Financeiro"],
    entities: ["products", "prescriptions", "stock", "sales", "customers", "insurances"],
    kpis: ["Vendas do dia", "Ticket médio", "Rupturas", "Vencimentos próximos"],
  },
  laboratorio: {
    modules: ["Dashboard", "Pacientes", "Exames", "Coleta", "Resultados", "Convênios", "Financeiro"],
    entities: ["patients", "exams", "collections", "results", "insurances", "invoices"],
    kpis: ["Exames do dia", "Resultados pendentes", "Faturamento", "TAT médio"],
  },
  salao: {
    modules: ["Dashboard", "Agenda", "Clientes", "Profissionais", "Serviços", "Produtos", "Comissões", "Financeiro"],
    entities: ["appointments", "clients", "professionals", "services", "products", "commissions", "sales"],
    kpis: ["Atendimentos do dia", "Receita", "Comissão por profissional", "Clientes recorrentes"],
    palettes: ["rosa + dourado + branco", "preto + dourado premium"],
  },
  barbearia: {
    modules: ["Agenda", "Clientes", "Profissionais", "Serviços", "Comissões", "Fidelidade", "Relatórios"],
    entities: ["appointments", "clients", "professionals", "services", "commissions", "loyalty"],
    kpis: ["Atendimentos do dia", "Receita", "Comissão por barbeiro", "Clientes recorrentes"],
    palettes: ["preto + madeira + dourado", "preto + branco vintage"],
  },
  estetica: {
    modules: ["Dashboard", "Clientes", "Agenda", "Procedimentos", "Pacotes", "Fichas", "Financeiro"],
    entities: ["clients", "appointments", "procedures", "packages", "records", "payments"],
    kpis: ["Atendimentos do dia", "Pacotes ativos", "Receita", "Retorno"],
    palettes: ["rosa suave + dourado + branco"],
  },
  spa: {
    modules: ["Dashboard", "Agenda", "Clientes", "Serviços", "Pacotes", "Financeiro"],
    entities: ["appointments", "clients", "services", "packages", "payments"],
    kpis: ["Ocupação", "Receita", "Pacotes ativos"],
    palettes: ["bege + verde oliva + dourado suave"],
  },
};

const NICHE_ALIASES: Record<string, string> = {
  fitness: "academia",
  gym: "academia",
  crossfit: "academia",
  dentista: "odontologia",
  dental: "odontologia",
  odonto: "odontologia",
  medicina: "medico",
  "clinica-medica": "medico",
  clinicamedica: "medico",
  medic: "medico",
  pediatra: "pediatria",
  psicologo: "psicologia",
  psicologa: "psicologia",
  terapia: "psicologia",
  nutricionista: "nutricao",
  fisio: "fisioterapia",
  vet: "veterinaria",
  veterinario: "veterinaria",
  pet: "petshop",
  "pet-shop": "petshop",
  restaurant: "restaurante",
  barber: "barbearia",
  cafe: "cafeteria",
  coffee: "cafeteria",
  supermercado: "mercado",
  minimarket: "mercado",
  bakery: "padaria",
  butcher: "acougue",
  hoteis: "hotel",
  "clinica-estetica": "estetica",
  advogado: "advocacia",
  contador: "contabilidade",
  agencia: "agencia_marketing",
  marketing: "agencia_marketing",
  "auto-center": "auto_center",
  autocenter: "auto_center",
  mecanica: "oficina",
  transporte: "transportadora",
  seguros: "seguradora",
  corretor: "corretora",
  franchising: "franquia",
  banco: "fintech",
  "marketplace-cursos": "marketplace_cursos",
  cursos: "marketplace_cursos",
  escolas: "escola",
  universidade: "faculdade",
  online: "ead",
  "help-desk": "helpdesk",
  suporte: "helpdesk",
  tickets: "helpdesk",
  pm: "projetos",
  "gestao-projetos": "projetos",
  loja: "ecommerce",
  "e-commerce": "ecommerce",
  shop: "ecommerce",
};

export function getSaasBrainBlueprint(nicheSlug: string | null | undefined) {
  if (!nicheSlug) return null;
  const key = nicheSlug.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
  return SAAS_NICHE_BLUEPRINTS[key] ?? SAAS_NICHE_BLUEPRINTS[NICHE_ALIASES[key] ?? ""] ?? null;
}

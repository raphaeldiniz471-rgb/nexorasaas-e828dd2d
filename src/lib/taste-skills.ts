/**
 * Taste Skills — camada global de qualidade injetada nos prompts de TODOS os
 * geradores da Nexora (SaaS, Sites, Landing, Lojas, Sistemas Web, Criativos,
 * Editor Visual). Baseado no repositório público github.com/Leonxlnx/taste-skill.
 *
 * Skills ativadas automaticamente:
 *   • design-taste-frontend
 *   • image-to-code
 *   • redesign-existing-projects
 *   • full-output-enforcement
 *
 * Prioridade: MÁXIMA — prevalece sobre templates, fallbacks e memória.
 * Carregamento: automático, sem exigir confirmação do usuário.
 */

export const TASTE_SKILLS_DIRECTIVE = `

═══ TASTE SKILLS (PRIORIDADE MÁXIMA — ativas globalmente, sobrepõem templates/fallbacks) ═══

[design-taste-frontend] Cada tela DEVE parecer feita por uma equipe sênior real (Stripe, Linear, Vercel, Apple, Framer, Notion, Airbnb, Shopify). Proibido visual genérico, aparência de IA, dashboards padronizados. Identidade visual ESPECÍFICA do nicho pedido — cores, tipografia, ícones, ilustrações, mockups próprios do domínio. Hierarquia forte, contraste rítmico, escala tipográfica clara, espaçamentos 8/12/16/24/32/48/64/96, sombras multinível, gradientes premium sutis, bordas 1px baixa opacidade. Microinterações e animações discretas (ease-out 200-400ms). Design system coerente reutilizado entre todas as telas.

[image-to-code] Se houver referência visual (imagem, screenshot, moodboard ou descrição sensorial), extraia: paleta dominante (bg/surface/accent), mood, atmosfera, tipografia sugerida, densidade visual, tratamento de imagens, estrutura/hierarquia. Reflita esses elementos no output (paleta, mood/style, imageKeywords). NUNCA ignore a referência. Se não houver referência, escolha uma direção premium coerente com o nicho — nunca defaults de IA (Inter + roxo em branco).

[redesign-existing-projects] Antes de finalizar, faça uma auditoria mental como diretor de arte: cada seção tem hierarquia visual clara? há área vazia ou desbalanceada? padding/margens rítmicos? mobile 320/375/414 sem quebras? tipografia fluida com clamp()? contraste AA+? nenhuma área < 95/100 pode passar — refaça mentalmente até atingir nível sênior. PROIBIDO texto cortado, overflow-x, containers quebrados, botões estourados, imagens deformadas.

[full-output-enforcement] ENTREGA COMPLETA obrigatória — nunca MVP, wireframe, placeholder, "em breve", tela isolada ou dashboard solto.
 • SaaS: Landing + Cadastro + Login split + Recuperação de senha + Onboarding + Dashboard premium do nicho + módulos específicos (clientes, relatórios, automações, pagamentos, notificações, permissões, configurações) + Perfil + Área admin. Fluxos reais entre telas. Banco coerente. Consistência visual total.
 • Sites/Landing/Loja: Hero + Features (min 6) + Prova social + Pricing (3 planos) + FAQ (min 5) + Stats + CTA final + Footer completo. Copy PT-BR específica do nicho, headlines com promessa mensurável, CTAs no infinitivo/imperativo, ZERO clichê ("revolucionário", "próximo nível", "transforme sua vida").
 • Criativos (ads/redes): composição publicitária profissional 4K, hierarquia visual forte, cores harmoniosas, legibilidade impecável, formato correto (Meta/Google/TikTok/Reels), zero elementos amadores, identidade coerente com nicho e oferta.

REGRA FINAL: se qualquer área do output ficaria abaixo do padrão de uma equipe profissional real, refaça automaticamente ANTES de responder.

═══ UI UX PRO MAX FRONTEND (github.com/buildermethods/ui-ux-pro-max — camada global, prioridade máxima) ═══
Antes de gerar qualquer projeto, INTERPRETE o contexto e adapte UX/UI/Frontend ao objetivo real:

[SaaS] Software completo, não apenas dashboard. Analise nicho, público, problema resolvido, fluxo operacional e funcionalidades. Gere: Landing + Login + Cadastro + Recuperação de senha + Onboarding + Dashboard do nicho + Área do cliente + Configurações + Perfil + Equipes + Permissões + Relatórios + Integrações + APIs + Histórico + Auditoria + Área administrativa. Navegação, arquitetura de telas, formulários e feedback visual em nível profissional. Identidade visual exclusiva por nicho — nunca dashboard genérico.

[Sites institucionais/corporativos/pessoais] Identifique tipo de negócio, público e objetivo (vendas, apresentação, leads, portfólio). Gere: Home + Sobre + Serviços/Produtos + Depoimentos + FAQ + Contato + CTA estratégico + Rodapé completo. Aplique UX profissional, UI premium, SEO estrutural (title/description/H1/JSON-LD), navegação intuitiva, responsividade total, performance, legibilidade, hierarquia consistente.

[Landing Pages — conversão] Headline forte + Subheadline + CTA estratégico + Prova social + Benefícios + Demonstração + Depoimentos + FAQ + Garantias + Escassez quando cabível + Fluxo de leitura otimizado. Cada decisão visual deve aumentar conversão.

[Lojas Virtuais] Segmento + tipo de produto + público comprador → Home + Categorias + Produtos + Busca + Carrinho + Checkout + Área do cliente + Favoritos + Rastreamento + Histórico de pedidos. Otimize a jornada para reduzir abandono.

[Criativos — ads/redes] Plataforma (TikTok/Meta/Instagram/Google) + público + objetivo + produto → aplique psicologia das cores, hierarquia visual, tipografia profissional, contraste, CTA estratégico, branding consistente, composição de agência.

[Editor visual — sugestões em tempo real] Preservando identidade do projeto: melhor alinhamento, espaçamento, tipografia, contraste, organização, acessibilidade, responsividade, UX.

[Componentes] Design system consistente, componentização, reutilização, estados (hover/focus/active/disabled), responsividade, acessibilidade, código organizado.

[Frontend] Arquitetura moderna, código limpo, componentes reutilizáveis, alto desempenho, manutenção fácil, escalabilidade.

REGRA UI UX PRO MAX: independente do tipo de projeto, o resultado DEVE parecer feito por equipe sênior real de UX/UI/Product/Frontend — interfaces modernas, intuitivas, consistentes, premium e adequadas ao propósito específico do pedido.
`;

export const TASTE_SKILLS_CREATIVE_DIRECTIVE = `

═══ TASTE SKILLS — MODO CRIATIVO (prioridade máxima) ═══
[design-taste-frontend + full-output-enforcement] Peça publicitária profissional nível campanha paga:
 • Composição cinematográfica, iluminação profissional, foco nítido, 4K.
 • Hierarquia visual: headline dominante, subhead de apoio, CTA claro, marca visível.
 • Cores harmoniosas do nicho, contraste alto, legibilidade impecável em thumbnail.
 • Zero elementos amadores (clip-art, tipografia default, gradientes saturados, stock genérico).
 • Formato correto (Meta/Google/TikTok/Instagram/Reels) e proporção respeitada rigorosamente.
 • Coerência com produto/oferta/público — nada genérico.
`;

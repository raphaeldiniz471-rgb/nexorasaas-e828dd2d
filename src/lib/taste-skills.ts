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

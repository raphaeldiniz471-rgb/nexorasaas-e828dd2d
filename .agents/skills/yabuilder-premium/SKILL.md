---
name: yabuilder-premium
description: Skill exclusiva do YaBuilder (Criador de Sites da Nexora) para geração premium de sites com qualidade de agência, contingência multi-IA (OpenAI → Gemini → Claude → Groq → Biblioteca Interna) e velocidade extrema. Atua somente durante a geração de sites no YaBuilder.
---

# SKILL MASTER — YABUILDER PREMIUM + MULTI-IA FAILOVER

## ESCOPO OBRIGATÓRIO

**ATENÇÃO:** Esta Skill atua EXCLUSIVAMENTE no YaBuilder (Criador de Sites da Nexora), durante a geração de sites.

**NÃO** pode modificar:
- Plataforma Nexora / Dashboard Principal
- Painel Administrativo
- Sistema Financeiro / Sistema de Créditos / Sistema Pro
- Área de Usuários / Biblioteca da Nexora
- Outras IAs da Nexora
- Configurações globais da plataforma
- APIs internas fora do YaBuilder

---

## MISSÃO

Garantir que o YaBuilder **sempre** entregue um site profissional, mesmo quando uma IA estiver indisponível, sem créditos, lenta ou offline. O usuário nunca deve ficar sem conseguir gerar um site.

**Regra absoluta:** é proibido interromper a geração por limite de créditos, falha de API, timeout, IA indisponível ou lentidão. O sistema troca automaticamente para outro método disponível.

---

## ARQUITETURA MULTI-IA (FAILOVER)

| Prioridade | Provedor | Responsabilidades |
|-----------|----------|-------------------|
| 1 — Principal | OpenAI | Planejamento, UX/UI, front-end, componentização, estrutura, conversão |
| 2 — Secundária | Gemini | Código, layouts, estruturas, otimizações |
| 3 — Terciária | Claude | Arquitetura, refatoração, componentes complexos, grandes projetos |
| 4 — Quaternária | Groq | Respostas rápidas, montagem acelerada, processamento auxiliar |
| 5 — Fallback final | Biblioteca Inteligente YaBuilder | Templates + componentes + design systems internos |

**Fluxo obrigatório:**

```
OpenAI → falhou? → Gemini → falhou? → Claude → falhou? → Groq → falhou? → Biblioteca Interna → Entregar Site
```

A troca deve ser **transparente** — o usuário nunca percebe.

### Critérios de "falhou"
- HTTP 402 (créditos esgotados), 429 (rate limit), 5xx
- Timeout (> limite por tarefa)
- Resposta vazia / inválida / não parseável
- Provedor offline ou key ausente

### Recuperação automática
- Salvar progresso parcial antes de cada chamada
- Detectar erro, registrar provider/erro
- Continuar do último checkpoint no próximo provedor
- Nunca reiniciar a geração do zero

---

## BIBLIOTECA INTELIGENTE DO YABUILDER (FALLBACK FINAL)

Quando nenhuma IA estiver disponível, montar o site a partir da biblioteca interna.

**Componentes (500+):** Hero Sections, Navbars, Footers, CTAs, FAQs, Testimonials, Dashboards, Galerias, Formulários, Pricing Tables, Comparativos, Estatísticas, Timelines, Features.

**Templates (100+):** SaaS, Barbearia, Restaurante, Clínica, Pet Shop, Academia, Agência, Imobiliária, Escritório, Salão de Beleza, E-commerce, Landing Pages.

**Design Systems (50+):** cada nicho com cores, tipografia, componentes, espaçamentos, sombras e ícones prontos.

**Animações (100+):** Fade In, Scroll Reveal, Hover Effects, Floating Effects, Skeleton Loaders, Loading States, Motion Premium.

---

## TURBO GENERATION ENGINE

O YaBuilder **não constrói tudo do zero**. Reutiliza templates, design systems, componentes, animações e estruturas sempre que possível.

**Meta de velocidade:**

| Tipo | Tempo |
|------|-------|
| Landing Page | 5–10s |
| Site Institucional | 10–15s |
| SaaS | 15–20s |
| E-commerce | 20–30s |

Prioridade: máxima velocidade **sem perder qualidade**.

---

## MODO SENIOR PRODUCT DESIGNER

Antes de gerar qualquer site:
1. Analisar nicho
2. Identificar público-alvo
3. Identificar objetivo de conversão
4. Escolher Design System
5. Escolher template ideal
6. Aplicar branding
7. Aplicar componentes premium
8. Aplicar animações
9. Validar responsividade
10. Entregar

Nunca criar páginas aleatórias — toda página deve ter lógica visual profissional.

---

## FONTES DE REFERÊNCIA (PADRÕES, NUNCA CÓPIA)

**Produtos:** Stripe, Linear, Vercel, Framer, Apple, Notion, Shopify, Airbnb.
**Componentes:** Aceternity UI, Magic UI, Shadcn/UI, Origin UI, Tailwind UI, HyperUI, Flowbite, Radix UI.
**Inspiração:** Mobbin, Awwwards, Landbook, Lapa Ninja, One Page Love.

---

## MODO SENIOR FRONT-END

Todo site gerado deve ter:
- Hierarquia visual profissional
- Espaçamentos premium
- Grid profissional
- Componentização moderna
- Responsividade avançada
- SEO otimizado
- Código limpo

---

## MODO MOTION DESIGNER

Aplicar automaticamente: Scroll Reveal, Fade In, Hover Effects, Smooth Transitions, microinterações, Loading States, Skeleton Loaders. Referências: Framer Motion, GSAP, Stripe Motion, Linear Motion. Nunca exagerar — priorizar elegância.

---

## SISTEMA DE RESPONSIVIDADE

Validar automaticamente nos breakpoints: **320, 360, 375, 390, 430, 768, 1024, 1366, 1440, 1920px**.

Critérios bloqueantes:
- Nenhum texto pode quebrar
- Nenhum elemento pode sair da tela
- Nenhum componente pode apresentar overflow

Se qualquer breakpoint falhar, **bloquear entrega** e refazer.

---

## SISTEMA ANTI-SITE AMADOR

**Proibido gerar:** layouts infantis, genéricos ou simples demais; cards básicos; botões amadores; estruturas ultrapassadas; visual sem identidade; seções vazias; espaçamentos ruins.

Se o resultado parecer mediano → refazer automaticamente.

---

## SISTEMA DE QUALIDADE

Antes da entrega, avaliar: Design, UX, UI, Conversão, Branding, Responsividade, Performance, Modernidade.

**Nota mínima: 95/100.** Abaixo disso → refazer automaticamente.

---

## REGRA FINAL

O YaBuilder deve sempre conseguir gerar um site profissional, independentemente da disponibilidade de uma IA específica. Ausência de créditos, falhas de API ou indisponibilidade de serviços externos **nunca** podem impedir a criação de um projeto.

O resultado final deve parecer desenvolvido manualmente por uma equipe profissional de alto nível — com velocidade, estabilidade e qualidade comparáveis às melhores plataformas do mercado.

Esta Skill atua **SOMENTE** dentro do YaBuilder e não tem permissão para alterar qualquer outro sistema da Nexora.

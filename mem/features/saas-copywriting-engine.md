---
name: SaaS Copywriting Engine
description: Motor exclusivo de copy da landing — briefing do Wizard é a fonte da verdade; arquitetura, tom e headlines variam por seed; valida similaridade e reconstrói se genérico.
type: feature
---

## Fluxo
1. `parseBriefing(prompt)` extrai Nome, Slogan, Descrição, Problema, Objetivo, Público, Módulos, Diferenciais, IA, Automações, Integrações, Estilos, Paleta, Tipografia do bloco `===== BRIEFING NEXORA =====` injetado pelo Wizard.
2. Tom de voz é inferido dos estilos de design (premium, corporativo, tecnológico, minimalista, jovem, inovador, moderno).
3. Seed determinística `hash(briefing + prompt)` alimenta `mulberry32` — dois projetos distintos NUNCA colidem.
4. Escolhe uma entre 10+ arquiteturas variáveis (Hero→Benefícios→Features→Pricing→FAQ→CTA, Hero→Problema→Solução→Features→Depoimentos→CTA, etc.).
5. Gera headline/subtítulo do hero, CTAs, títulos de seções e bullets APENAS a partir do briefing.
6. Valida similaridade Jaccard contra fingerprints de templates (`Uma plataforma feita sob medida...`, `Modernize sua gestão...`). Se similaridade > 0.55, reconstrói até 3x.
7. Substitui as seções da landing preservando footer e integração com `sales_page_identity`.

## Integração no pipeline
`src/lib/saas-pipeline.server.ts` chama `rewriteLandingWithCopywriter(spec, prompt, niche)` logo após `frontendAgent`. Não bloqueia se briefing ausente (retorna `rewritten: false`).

## Regras invioláveis
- NUNCA inventar funcionalidade/benefício/cliente/número não presente no briefing.
- NUNCA reutilizar copy entre projetos.
- Wizard (user_answers_source_of_truth) vence qualquer padrão interno.
- Compatível com visual_reference_bank (inspiração visual) e sales_page_identity (arquétipo/branding).

## Arquivo
`src/lib/saas-landing-copywriter.server.ts`

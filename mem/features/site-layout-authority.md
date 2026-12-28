---
name: Autoridade de organização dos sites
description: Organizador editorial (buildSemanticSiteHtml) é o padrão de layout dos sites; motor generativo só entra quando o editorial não produz página válida
type: feature
---
Em `src/lib/ai-builder.functions.ts` (modo nativo, `NEXORA_SITE_AI != 1`) o HTML final vem de `buildSemanticSiteHtml` (`website-semantic-fallback.server.ts`, LayoutOrganizer + LayoutRhythm + website-section-layouts) sempre que seu score >= 70 — é a organização editorial validada (hero dividido, alternância texto/imagem, cards com preço, fundos visíveis, `SITE_ORGANIZATION_VERSION=62`). `engineRun.html` (nexora-engine) só é usado quando o editorial reprova.

Regras derivadas da auditoria:
- Requisitos de categoria `design` (COLOR/FONT/STYLE/BACKGROUND/LAYOUT/ANIMATION) NUNCA são reinjetados como texto: `repairSpecification` os declara em `<style data-nx-design-intent>` como custom properties.
- Subtítulo do hero nunca repete o título (`copy-brief.ts`, checagem `echoesHeadline`).
- Títulos de CTA só minusculizam a primeira letra, preservando nomes próprios (WhatsApp).

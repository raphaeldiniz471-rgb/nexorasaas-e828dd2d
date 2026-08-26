---
name: Clean Context Enforcement V40.2
description: Generation Input Firewall — barreira arquitetural entre interpretação e geração; prompt bruto deixa de ser fonte de copy
type: feature
---
Fluxo: rawPrompt → V40 → V40.1 → CleanGenerationContext → **V40.2 Generation Input Firewall** → V39 composição → gerador → V41.

Módulo: `src/lib/generation-input-firewall/` (`types.ts`, `patterns.ts`, `brand-entity.ts`, `firewall.ts`, `index.ts`).

Regras:
- Depois do CleanGenerationContext o gerador NÃO recebe o prompt bruto como conteúdo; recebe `cleanGenerationContext + compositionDirective + safeGenerationInstructions`. O prompt bruto só existe para log/auditoria.
- Todo valor é atomicamente tipado: `value/type/source/confidence/publishable/derivable`.
- Derivation policy: USER_FACT→copy contextual · USER_INTENT→comportamento · USER_PREFERENCE→direção visual · USER_CONSTRAINT→restrição · INSTRUCTION→execução apenas (`derivable=false`).
- BrandEntity imutável: `{canonicalName, tokens, immutable:true}` — tokens isolados nunca viram serviço, categoria, produto ou heading.
- Proibido fallback para prompt bruto (`x ?? rawPrompt`): ausência → omitir ou inferir só quando seguro.
- Frases longas do prompt são dado contextual: compreender → derivar → escrever; nunca copiar como heading.
- Label leak é contextual: bloqueia rótulo isolado ("Apresentação"), não a palavra em copy legítima.

V41 (`firewall-leakage-auditor.ts`): INSTRUCTION_LEAK, RAW_PROMPT_LEAK, LABEL_LEAK, BRAND_FRAGMENT_LEAK, TEMPLATE_LEAK, TEMPLATE_LEAK_GENERIC, CONTEXT_REPETITION_LEAK, DERIVATION_VIOLATION. CRITICAL/HIGH reprovam.

Regressão obrigatória: Torque Garage (`src/lib/generation-input-firewall/__tests__/firewall.test.ts`) — brand="Torque Garage", business="oficina", positioning="confiança + proximidade", goal=booking/increase_bookings, 6 serviços; zero vazamento de instrução, label, template ou fragmento de marca.

# NEXORA — V19 BUSINESS-NATIVE GENERATION ENGINE

Implementação do motor V19 para eliminar a geração baseada em templates e priorizar a arquitetura derivada do modelo de negócio.

## User Review Required

> [!IMPORTANT]
> O V19 altera a origem da estrutura de cada site. Agora, o pipeline ignora sequências fixas de templates e constrói a narrativa baseada no objetivo comercial (ex: DESIRE -> EXPERIENCE -> MENU -> RESERVATION).

## Technical Details

### 1. Business Model & Conversion Logic
- **`business-model-representation.server.ts`**: Define a interface `BusinessModel` com 16 dimensões (audience, objections, priceSensitivity, etc).
- **`conversion-logic-engine.server.ts`**: Mapeia o estado mental do visitante necessário para a conversão, gerando sequências dinâmicas de propósito narrativo.
- **`business-content-architecture.server.ts`**: Construtor dinâmico de arquitetura que gera blocos com `businessPurpose`, `narrativeRole` e `emotionalObjective`.

### 2. UI Intent Composer V19 Refactor
- Modificação em `src/lib/ui-intent-composer.server.ts` para que `landingPlan` consuma obrigatoriamente a nova arquitetura nativa.
- Remoção de sequências fixas e pesos de nicho que causavam a colisão de templates detectada na V18.

### 3. V19 Hard Gates & Forensic Audit
- **`business-native-generation-gate-v19.server.ts`**: Novo Quality Gate que bloqueia a entrega se `templateTransplantability` > 20%.
- **`business-native-test-runner-v19.server.ts`**: Executor de testes adversariais para validar a eficácia da V19 vs V18.

### 4. Dashboard Updates
- Atualização do status global para `NEXORA_BUSINESS_NATIVE_GENERATION_V19`.
- Novos indicadores de métricas: `TEMPLATE_TRANSPLANTABILITY_V19`, `SEQUENCE_COLLISION_V19`, `COPY_COLLISION_V19`.

## Quality Assurance
- Verificação via Playwright da diversidade estrutural em 48 cenários.
- Meta de redução de colisão de 68.4% (V18) para <20% (V19).

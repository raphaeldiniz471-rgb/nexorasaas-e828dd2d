---
name: Seleção inteligente de imagens por nicho
description: Toda imagem usada em projetos gerados deve representar o nicho real do usuário; proibido usar imagens genéricas, abstratas ou decorativas.
type: constraint
---

Regra permanente aplicada a todo projeto gerado pela Nexora (SaaS, landing, site, criativos, dashboards).

**Fluxo obrigatório antes de escolher qualquer imagem:**
1. Identificar o nicho do projeto.
2. Gerar lista de elementos visuais esperados para aquele segmento.
3. Selecionar imagens que representem situações reais do nicho.
4. Validar cada imagem com 4 perguntas:
   - Representa claramente o nicho?
   - Um cliente do segmento reconheceria imediatamente seu negócio?
   - Reforça a proposta de valor?
   - Existe imagem mais adequada?
5. Se qualquer resposta for negativa → substituir automaticamente.

**Vocabulário visual por nicho (referência):**
- Odontologia: dentistas, consultórios, pacientes, equipamentos, radiografias, implantes, sorrisos, higiene bucal.
- Clínica médica: médicos, consultórios, exames, estetoscópios, pacientes, hospitais.
- Academia: treino, musculação, equipamentos fitness, personal trainers.
- Restaurante: pratos reais, chefs, cozinha profissional, ambiente gastronômico.
- Veterinária: veterinários, animais, consultas, clínicas.
- Psicologia: consultórios acolhedores, terapeutas, atendimento humanizado.
- Imobiliária: casas, apartamentos, corretores, visitas.

**Why:** imagens genéricas destroem percepção de profissionalismo e desconectam o SaaS do negócio real do usuário.

**How to apply:** injetada no pipeline via `SAAS_BRAIN_RULES.images` em `src/lib/saas-brain-directive.ts`. Bloquear entrega se sobrar imagem incompatível com o nicho.

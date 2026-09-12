# Extrator universal de prompts para websites

## Objetivo
Evoluir o motor atual para transformar pedidos extensos em um contrato completo e renderizável, preservando cada informação explícita sem depender de IA externa.

## Alterações

### 1. Contrato rico do pedido
- Preservar o prompt original e extrair blocos nomeados na ordem em que aparecem.
- Representar áreas livres, títulos, textos, listas, categorias, pessoas, citações, horários, endereços, CTAs, links, mensagens e requisitos visuais/responsivos.
- Manter origem e texto literal de cada informação para impedir substituições silenciosas.

### 2. Extratores profissionais
- Interpretar cardápios categorizados com nome, descrição, preço e mídia opcional.
- Interpretar pessoas/chef, depoimentos multilinha, reservas, horários, localização/mapa, navegação e footer.
- Interpretar CTAs com rótulo, destino e mensagem exata de WhatsApp.
- Reconhecer regras de desktop, mobile, interação, animação e composição visual.

### 3. Arquitetura e renderização livres
- Permitir áreas específicas do pedido além da lista tradicional do motor.
- Renderizar cardápio por categorias, perfil do chef, reservas, mapa, galeria editorial e navegação explícita.
- Manter composições próprias para computador e celular, com imagens e interações coerentes.

### 4. Preservação e bloqueio de entrega
- Validar presença de cada área, categoria, item, preço, texto, pessoa, depoimento, horário, CTA e regra essencial.
- Reparar o que for renderizável e bloquear a entrega quando faltar dado funcional indispensável, como número do WhatsApp para um botão solicitado.
- Nunca considerar uma simples palavra da área como prova de que todo o conteúdo foi atendido.

### 5. Compatibilidade
- Integrar ao fluxo atual sem quebrar prompts curtos, editor, preview, publicação ou projetos existentes.
- Manter o prompt do usuário acima de inferências, padrões e decisões automáticas.

## Verificação
- Criar testes com o prompt completo da CASA AROMA e variações de outros nichos.
- Confirmar categorias, oito pratos, preços, chef, depoimentos, horários, endereço, CTAs e regras responsivas.
- Confirmar que prompts curtos continuam funcionando e que preview/publicação recebem o mesmo resultado.

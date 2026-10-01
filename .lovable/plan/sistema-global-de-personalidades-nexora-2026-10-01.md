# Sistema global de personalidades Nexora

## Objetivo
Transformar o Experience Engine existente no DNA visual e comportamental único da Nexora, com três personalidades consistentes: Lúdica, Profissional e Prática.

## Implementação
- Expandir os tokens globais para cores, superfícies, navegação, estados, tipografia, espaçamento, densidade, formas, sombras e movimento de cada personalidade.
- Fazer os componentes compartilhados (botões, cards, campos, menus, modais, abas, tabelas, avisos, loading e progresso) consumirem esses tokens, propagando o estilo às áreas existentes sem criar aplicações paralelas.
- Ajustar o layout global, sidebar e header para refletirem a personalidade ativa; preservar a marca Nexora e a responsividade.
- Manter `experience_style` como fonte canônica no perfil e aceitar os nomes em português como aliases seguros; Profissional permanece o padrão.
- Aprimorar Configurações → Personalização com comparação clara, troca instantânea e persistência sem logout ou recarregamento.
- Aplicar a personalidade também à comunicação da IA: Lúdica mais próxima e exploratória, Profissional estratégica e organizada, Prática direta e orientada à ação.
- Preservar compatibilidade com onboarding, idiomas, projetos, créditos, cursos, documentos, Slides e demais dados existentes.

## Validação
- Verificar persistência e troca instantânea das três personalidades.
- Validar Dashboard, Assistente, cursos, configurações e componentes globais em desktop e celular.
- Confirmar ausência de erros de compilação, console, imagens e navegação.

## Detalhes técnicos
- Uma única árvore de componentes e uma única fonte de preferências.
- Chaves internas atuais (`professional`, `practical`, `playful`) continuam no banco; aliases `profissional`, `pratica` e `ludica` são normalizados na entrada.
- A adaptação será majoritariamente centralizada em tokens semânticos e primitivas compartilhadas, reduzindo estilos fixos e evitando regressões funcionais.

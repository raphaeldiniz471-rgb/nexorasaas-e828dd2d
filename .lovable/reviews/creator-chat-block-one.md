# Chat do Criador — Bloco 1

## Alterações
- Camadas do pedido separam títulos/cenários de teste da extração de cadastros e efeitos, preservando o texto original como evidência.
- Leitores de declarações e prosa reutilizam a mesma camada; títulos subsequentes retomam a extração. Cadastros legítimos como Baterias de Teste e Testes laboratoriais continuam aceitos.
- Identificadores iniciados por dígitos recebem prefixo seguro, sem apagar dígitos ou criar colisão deliberada com nomes sem números. Guardião e segurança do SQL não foram relaxados.
- Entrada da IA: até 32.000 caracteres originais e 48.000 de contexto, sem corte. Isso é capacidade de entrada, não garantia de interpretação/entrega integral para todo pedido.
- Gemini 3.1 Flash Lite pelo SDK existente, com JSON e validação nativa estrita. Resposta inválida cai no leitor nativo na mesma etapa da fila, sem repetir a inferência.

## Verificações
- Suíte completa final do motor: 967 testes aprovados em 174 arquivos, incluindo recuperação imediata de contrato semanticamente inválido. Compilação final OK.
- Chamada real inicial rejeitada HTTP 400; formato JSON corrigido. Nova chamada respondeu em 2.943 ms, mas foi rejeitada por cobertura incompleta e raiz de composição inválida. Não equivale a leitura Gemini aprovada.
- O mesmo pedido PetNexus passou no caminho nativo: Tutores/Pets, guardião e auditoria sem erros, quatro trechos de teste explicitamente não executados. Sem criar dados, projeto ou tabelas na nuvem.

## Limites
- Não implementa corte automático de três segundos. Streams são drenados e nenhuma garantia de latência máxima é declarada.
- Gemini pelo serviço existente tem cobrança de uso; não corresponde à cota gratuita do Google.
- Não comprova criação autenticada completa na interface, publicação ou leitura universal. Projetos existentes não foram regravados.
- Testes do sistema solicitado não são executados automaticamente neste bloco; instruções são preservadas e relatadas como não executadas.

## Ajuste fino verificado em 12/12/2026
- Pedido Gemini reforçado com exemplo mínimo completo de zonas, raiz única container e agrupamento de evidência contígua literal, limitado a 1200 caracteres e 48 requisitos.
- Reparador envolve apenas uma raiz não-container isolada, preserva zona/dados/ações e evita colisão de IDs. Várias raízes e pai não-container com filhos continuam rejeitados.
- Cobertura compartilha a mesma função na auditoria e no reparador. Trechos omitidos são preservados como unsupported com aviso de falta de especificação, nunca marcados specified arbitrariamente. Trechos de teste recebem aviso de não execução. Limites, evidência falsa, campos declarados e validação final continuam estritos.
- 974 testes em 174 arquivos passaram, incluindo sete novos cenários integrados; compilação OK após as alterações de código.
- Uma chamada real com pedido sintético curto PetNexus (Tutores/Pets, roteiro de teste e regra de não inventar exemplos) foi aceita em 2.948ms, sem issues, com quatro requisitos unsupported e reparos unanchored_question/unmapped_requirement_warning. Não é o prompt original longo, não comprova taxa de sucesso, não cria projeto/tabelas e não substitui teste autenticado completo.
- Não foi adicionado corte em 5/12 segundos: o serviço requer conclusão do stream; cancelamento temporizado pode perder resposta e não elimina cobrança. As promessas anteriores de 90% de redução e ausência absoluta de falhas não foram comprovadas.
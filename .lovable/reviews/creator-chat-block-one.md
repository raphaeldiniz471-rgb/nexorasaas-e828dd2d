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
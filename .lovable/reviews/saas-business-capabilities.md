# Bloco 3 — vínculos, checklist, anexos e alertas, 30/11/2026

## Instalado
- **Vínculos**: o campo vinculado vira seletor com os registros reais da própria conta e guarda o identificador; telas, busca e CSV mostram o nome. O banco recusa vínculo inexistente ou de outra conta e a exclusão de um registro ainda referenciado.
- **Checklist**: cada item é um registro filho com dois estados; marcado/desmarcado na ficha do registro pai, criado a partir dela e mantido após recarregar.
- **Anexos**: arquivos em área privada sem acesso direto do navegador; envio, lista, download e remoção passam pela sessão da conta e pela posse do registro. Aceita PNG, JPG, WebP (fotos) ou PDF (documentos) pelo conteúdo real do arquivo, até 5 MB, 20 por registro. Exige conexão.
- **Alertas**: regras "ao alterar o registro" são avaliadas pelo banco a cada gravação e aparecem como aviso no registro; na prévia local, a mesma comparação roda no aparelho.
- **Entrega**: a etapa de banco do Criador instala as regras do projeto logo após criar as tabelas; falha na instalação pausa a entrega.

## Falhas encontradas pelo teste real e corrigidas
- Campo chamado "Item" não era salvo (colisão com um nome interno dos formulários do navegador).
- Editar o registro principal depois de criar o vinculado podia enviar os dois fora de ordem; a fila agora segue a ordem das ações.
- Erro de arquivo recusado podia ser apagado pela lista de anexos ainda carregando; o envio só é liberado depois da lista.
- Envio interrompido deixava o registro impossível de excluir; envios não confirmados deixam de bloquear e são descartados.
- Com cinco contas de teste no mesmo IP, o cadastro foi recusado — a regra de 5 contas por IP funcionou.

## Evidências
- 728 testes em 154 arquivos do motor; compilação sem erros.
- Fluxo real com duas contas temporárias em tabelas temporárias do projeto de validação: sem alerta em 499/500, alerta em 500/500, contrato pelo seletor, busca pelo nome da máquina, item criado e marcado com recarga, arquivo disfarçado recusado, foto enviada e baixada idêntica, banco recusando vínculo forjado e exclusões indevidas, outra conta sem acesso a registros/anexos/vínculos, celular 351px sem extravasar, exclusão em ordem, zero erros JS.

## Não comprovado ou não instalado
- Criação completa pelo Criador com leitura nova da IA: o teste usou um contrato de conferência compilado e instalado pelas mesmas funções do motor, não um pedido feito no chat.
- Versão publicada.
- Alertas por tempo (agendados) e notificação fora da tela (e-mail, push).
- Conversão de apps já criados, edição de vínculos/regras pelo chat, equipes, conflitos entre aparelhos, paginação acima de 1000 linhas.
- Nova instrução ao planejador (checklist com exatamente duas opções) não foi exercitada com chamada real de IA.

## Resíduo do teste
- Tabelas, contas, alertas e arquivos temporários removidos e conferidos. Permanece no histórico do projeto de validação o registro da versão 3 de banco, marcada como desfeita.

## Etapa 4 — criação real de ponta a ponta (AquaGestor, parque aquático)

Pedido digitado no chat do Criador, leitura real da IA (GPT-5.4 mini), compilação nativa e tabelas instaladas.

Falhas encontradas no fluxo real e corrigidas:
- leitura recusada na 1ª criação (limite "5.000" lido como 5, relação do checklist no lado errado, esquema estrito incompleto) → repetição automática, reparos auditáveis e botão "Tentar a leitura novamente";
- Plano/Tipo tratados como quadro de etapas; "quadro" e "lista com ficha" ignorados;
- indicador "assinantes ativos" contava todos → filtro por situação;
- cores do pedido viravam pergunta; textos em minúsculas; pergunta redundante de confirmação;
- quadro não agrupava por status; apresentação perdia "Criar minha conta"; valores em reais sem formato.

Operação real (2 contas, computador e celular 351 px): 11 verificações — painel zerado, lista com ficha, vínculo por seletor, quadro por status, alerta só acima de R$ 5.000, checklist e etapa persistidos, arquivo falso recusado e foto baixada idêntica, exclusão de atração em uso e vínculo forjado recusados, painel R$ 120,00 / 1 ativo / R$ 5.001,00, isolamento entre contas, zero erros JS. 736 testes do motor.

Limites: 1 criação aprovada de 2 (a 1ª pausou antes das correções); as 3 últimas correções foram conferidas recompilando o mesmo contrato, não numa terceira criação pelo chat; versão publicada, edição por chat, equipes, regras agendadas e >1000 registros não testados.

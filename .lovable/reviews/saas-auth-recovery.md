# Acesso SaaS — recuperação e validação

- Falha reproduzida no Agendado: runtime ausente, botão criar conta invisível e `Unexpected identifier 'none'`.
- Causa no caminho de leitura: getProject aplicava sanitizeSiteHtmlImages, que organiza também tags escritas dentro de strings do executor. Versões posteriores persistiram esse resultado por edição visual.
- Filtros de imagem/organização agora ignoram documentos data-app. Salvamento visual verifica dono do projeto, runtime nativo exato e nx-data inalterado antes da gravação.
- Compilador exibe Criar conta/Entrar; cadastro é inicial em prévia conectada sem sessão; saída volta a entrar. Sem conexão real, cadastro não simula sucesso.
- Prévia do Criador mantém endpoint servido inclusive durante editMode; prévia do editor recebe apenas identificação pública do app, não credenciais.
- Agendado recuperado com formulário/runtime atualizados sobre versão íntegra; dados, chaves, tabelas e histórico preservados. Não publicado; outros projetos antigos não regravados.
- 124 testes SaaS e 20 testes de filtros/site passaram. Build OK.
- Navegador: conta temporária criada pelo formulário (200), sessão lida após recarga, saída, senha errada recusada (401), entrada correta (200); outro contexto mobile entrou e manteve sessão após recarga. Sem erros JS ou extravasamento em 351px.
- Conta Nexora autorizada: Agendado aberto em Ver meus projetos e entrada de conta real confirmada dentro da prévia visível. Conta temporária do app removida após teste.
- Não comprova todos os SaaS antigos nem versão publicada. Nenhuma alteração nas permissões, limites ou sistema de contas da Nexora.

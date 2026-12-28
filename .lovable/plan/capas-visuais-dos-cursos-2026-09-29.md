# Capas visuais dos cursos

## Implementação
- Disponibilizar as capas enviadas nos caminhos públicos correspondentes, mantendo fallback para os cursos sem imagem disponível.
- Criar um mapeamento único que normaliza nomes e prioriza `cover_url` quando fornecido.
- Reutilizar um componente de capa com proporção 16:9, carregamento discreto, transição e zoom leve nos cards, detalhes e retomada.
- Preservar integralmente dados, progresso, botões, rotas e regras existentes.

## Validação
- Conferir o mapeamento curso por curso, imagens quebradas, console e compilação.
- Validar a Central de Estudos e o ambiente do curso em desktop e celular.

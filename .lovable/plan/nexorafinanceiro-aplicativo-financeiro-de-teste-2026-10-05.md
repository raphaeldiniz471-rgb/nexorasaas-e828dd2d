# NexoraFinanceiro — aplicativo financeiro de teste

Aviso honesto: o motor V2 ainda não cria aplicativos com login real e banco de dados. Por isso, este aplicativo será construído diretamente dentro da Nexora, como um app separado com endereço próprio. Ele não será gerado pelo motor V2.

## O que o usuário vai ver
- **Entrar / Criar conta** com e-mail e senha (com "esqueci minha senha").
- **Dashboard**: total ganho, total gasto e saldo do mês, um gráfico de gastos mês a mês e um painel "Onde você mais gastou", com as categorias em ordem.
- **Lançamentos**: adicionar ganhos e gastos (valor, data, categoria, descrição), editar e excluir.
- **Enviar PDF**: subir extratos e faturas em PDF. O app lê o texto, encontra datas e valores, mostra uma prévia e você confirma o que entra.
- **Histórico de avaliações**: lista de cada PDF analisado, com data, total encontrado, quantos lançamentos foram importados e as principais categorias. Também dá para abrir o PDF de novo.
- **Configurações**: nome, moeda, categorias personalizadas e exportação dos dados.
- Visual preto com verde neon, pensado primeiro para o celular. O nome "NexoraFinanceiro" aparece no topo.

## Regras
- Cada pessoa vê só os próprios dados.
- A leitura dos PDFs é feita pelo próprio app, sem IA externa, então não gasta créditos. Quando um valor não for encontrado, o app avisa e não inventa nada.
- Nenhum dado de exemplo: tudo começa vazio.

## Detalhes técnicos
- Rotas: `/nexorafinanceiro` (página de entrada e login, pública) e `/_authenticated/nexorafinanceiro/*` (dashboard, lançamentos, pdf, historico, config). O app reaproveita a autenticação e o gate que já existem; o login por e-mail é habilitado.
- Tabelas novas com GRANT e RLS por `auth.uid()`: `nf_transactions`, `nf_categories`, `nf_pdf_reports` (arquivo, totais, contagem, resumo por categoria) e `nf_settings`.
- Bucket privado `nf-pdfs` com caminho `<user_id>/...` e política por dono.
- Leitura de PDF no navegador com pdfjs-dist e extração por regex (datas dd/mm, valores R$, sinal de débito ou crédito). A categoria é sugerida por palavras-chave.
- Gráficos com recharts; as cores usam tokens próprios do app em `styles.css`, sem cores fixas.
- Funções do servidor com `requireSupabaseAuth`, e um head() por rota.

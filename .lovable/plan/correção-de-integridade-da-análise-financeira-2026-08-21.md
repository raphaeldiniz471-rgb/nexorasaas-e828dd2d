# Correção de integridade da análise financeira

## Objetivo
Tornar o arquivo enviado a fonte soberana da análise: processar todas as páginas, preservar os valores literais e usar a terminologia real do documento. Uma análise incompleta ou não reconciliada não será apresentada como concluída.

## Implementação
1. **Leitura integral do documento**
   - Validar que a extração retornou todas as páginas declaradas e preservar separação por página.
   - Melhorar a reconstrução de linhas/tabelas quebradas para não perder registros entre páginas.
   - Registrar linhas financeiras não interpretadas e impedir status `COMPLETED` quando houver lacunas verificáveis.

2. **Exatidão monetária e reconciliação**
   - Interpretar corretamente tabelas com colunas separadas de crédito, débito e saldo, sem confundir saldo acumulado com valor da transação.
   - Normalizar formatos brasileiros e internacionais diretamente em centavos.
   - Validar cada valor contra o trecho original e reconciliar totais/saldos declarados; divergências passam a `NEEDS_REVIEW`, nunca a resultado definitivo.

3. **Terminologia soberana do arquivo**
   - Detectar rótulos literais em cabeçalhos, totalizadores e estrutura das tabelas em todas as páginas.
   - Propagar o perfil terminológico para títulos, contadores, gráficos, avisos e blocos da interface, removendo vazamentos de nomenclatura padrão quando houver evidência no arquivo.
   - Manter terminologia estritamente separada dos campos financeiros canônicos.

4. **Persistência e duplicatas**
   - Versionar a análise derivada para que um arquivo já processado com a lógica antiga seja reavaliado, em vez de reutilizar resultado incorreto pelo checksum.
   - Persistir relatório de completude, reconciliação e proveniência junto ao resultado.

5. **Validação**
   - Adicionar fixtures multipágina com tabelas de crédito/débito/saldo, linhas quebradas e diferentes vocabulários.
   - Testar 100% das páginas, contagem de registros, soma em centavos, reconciliação, proveniência e labels literais.
   - Executar as suítes financeiras existentes e verificar o fluxo visível na aba Finanças.

## Critério de aceite
A interface só exibe uma avaliação como concluída quando todas as páginas foram processadas, todos os registros financeiros extraídos possuem proveniência, os valores fecham com a evidência disponível e os rótulos apresentados correspondem ao vocabulário detectado no documento.

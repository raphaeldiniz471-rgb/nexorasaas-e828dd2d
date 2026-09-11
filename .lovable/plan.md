# Copy estratégica para o site inteiro

## Objetivo
Transformar o pedido completo do usuário em uma narrativa profissional distribuída por toda a página, e não apenas no topo, preservando integralmente nome, objetivo, serviços, cores, contato, endereço e demais fatos fornecidos.

## Implementação
1. Ampliar o contrato de copy para cada seção possuir título, abertura, conteúdo dos itens e fechamento/ponte para a próxima ação.
2. Criar a copy a partir da prioridade: texto literal do usuário → fatos e requisitos extraídos → contexto → inferência segura → texto neutro. Nenhuma característica, prova, preço, endereço, horário ou equipe será inventado.
3. Usar o objetivo do pedido para orientar toda a narrativa: atenção no topo, explicação da oferta, valor, confiança, redução de dúvidas e ação final.
4. Fazer serviços, benefícios, sobre, processo, galeria, depoimentos, equipe, FAQ, localização, contato e CTA consumirem sua própria copy contextual quando existirem.
5. Evitar textos soltos, repetições e frases-molde; contato e endereço continuarão sendo dados funcionais, mas também contextualizarão a ação correta sem contaminar serviços ou benefícios.
6. Incluir a copy completa no contrato central e na diretiva usada pelo gerador, garantindo o mesmo resultado no preview e na publicação.

## Validação
- Testar pedidos curtos e longos, com e sem nome, contato, endereço, serviços, preços e objetivo explícito.
- Confirmar que todas as seções renderizadas recebem contexto útil, sem inventar fatos ausentes.
- Confirmar preservação do texto fornecido, ausência de duplicação e coerência da jornada inteira.
- Executar testes direcionados e validar a geração final do projeto.

## Detalhes técnicos
- Evoluir `CopyBrief` e `WebsiteContentContract` com um mapa tipado de copy por seção.
- Centralizar a construção contextual em `copy-brief.ts`, projetar o resultado em `content-contract.ts` e consumi-lo em `composition.ts`/`builder.ts`.
- Manter compatibilidade com projetos existentes por fallback para os campos atuais.
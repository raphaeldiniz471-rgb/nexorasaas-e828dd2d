# Blindagem estrutural do pipeline APPLICATION

## Objetivo
Fazer aplicativos nascerem como ecossistemas funcionais específicos do nicho, sem passar por composição de landing/SaaS, sem usar o prompt como texto visível e sem depender de reparos tardios para obter páginas, perfis e CRUD.

## Implementação
1. **Origem APPLICATION soberana**
   - Desviar `application` antes do gerador genérico e produzir a especificação diretamente pelo Application Engine.
   - Preservar nome de produto limpo, intenção, entidades, regras e telas próprias do nicho; o prompt permanece apenas como entrada, nunca como título/copy.

2. **Ecossistema completo e separado por perfil**
   - Materializar experiências distintas para dono/equipe e cliente, com rotas e navegação próprias.
   - Para barbearia: painel operacional, agenda/calendário, clientes, serviços, profissionais, horários/bloqueios e configurações; para clientes: descoberta de serviços, escolha de profissional/horário, confirmação, reagendamento/cancelamento e histórico.
   - Manter dados iniciais vazios, com estados vazios e CRUD reais.

3. **Agendamento consistente**
   - Tornar disponibilidade, duração do serviço, expediente, bloqueios, conflitos e status do agendamento parte obrigatória do contrato de domínio e backend.
   - Validar acesso por perfil e isolamento dos dados em cada ação.

4. **Renderização e código sem divergência**
   - Emitir somente kinds suportados e mapear aliases legados antes da persistência.
   - Garantir que manifesto, páginas materializadas, navegação, preview e código gerado compartilhem o mesmo contrato.
   - Remover a possibilidade de uma aplicação válida terminar apenas com `home`.

5. **Auto-heal e bloqueios corretos**
   - Reparar deterministicamente páginas/CRUD/estados vazios antes da entrega.
   - Não converter falhas estruturais ou de segurança em entrega silenciosa; aplicar fallback seguro apenas a aspectos não críticos.

6. **Validação de regressão**
   - Cobrir prompts curtos de barbearia e outros domínios com testes de entidades, perfis, rotas, calendário, conflitos, kinds, materialização e codegen.
   - Validar no preview desktop/mobile que dono e cliente recebem experiências completas, navegáveis e sem erros de renderização.

## Critério de aceite
Um prompt simples como “crie um aplicativo de barbearia” gera, sem texto vazado e sem conteúdo fictício, um aplicativo navegável com áreas separadas de operação e cliente, agenda com checagem de conflitos, CRUD completo, código sincronizado ao preview e nenhuma seção/rota não renderizável.

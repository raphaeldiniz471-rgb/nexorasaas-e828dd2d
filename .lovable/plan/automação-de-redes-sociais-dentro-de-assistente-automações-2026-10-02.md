# Automação de Redes Sociais dentro de Assistente → Automações

## Objetivo
Evoluir o painel "Automações" que já existe no Assistente (sem nova aba, página ou produto) para ter: Visão geral, Minhas automações, Criar automação e o tipo "Redes sociais" com assistente de 6 etapas, histórico por rede e controle pelo chat.

## Experiência
```text
Assistente → Automações
  ├── Visão geral (ativas, pausadas, próximas execuções)
  ├── Minhas automações (cards: redes, status, próxima execução, Abrir/Pausar)
  └── + Criar automação → tipos → "Redes sociais"
        1 Contas  2 Conteúdo  3 Configuração  4 Agendamento  5 Revisão  6 Ativação
  Detalhe: Editar / Pausar-Reativar / Histórico (status por rede)
```
- Contas: TikTok, Instagram, Kwai; várias contas por rede, com seleção por automação.
- Conteúdo: um ou vários criativos, por projeto ou pasta; opção "criativos futuros" exibida como "em breve".
- Configuração: mesma configuração para todas ou personalizada por rede; campos mudam conforme a rede (TikTok: título/descrição/hashtags/privacidade; Instagram: legenda/hashtags; Kwai: descrição/hashtags).
- Agendamento: imediato, uma vez, diário, semanal, dias específicos, vários horários, fuso (padrão America/Sao_Paulo).
- Pausar mantém configuração e histórico.

## Honestidade sobre publicação real
- TikTok: publicação real pelo conector oficial do TikTok (o usuário conecta a conta).
- Instagram: publicação oficial exige conta Profissional ligada a uma Página do Facebook e credenciais do app Meta; conectar ficará disponível quando essas credenciais forem fornecidas.
- Kwai: não tem API pública de publicação; a conta pode ser registrada, mas cada execução fica "Aguardando publicação manual" com o arquivo e o texto prontos — nunca marcada como "Publicado" sem confirmação.
- Nenhum status é inventado: cada rede registra Publicado / Falhou (com motivo) / Pendente.

## Assistente
Novos comandos no roteador de intenções: criar automação social, adicionar/remover rede ou conta, mudar horário, pausar/reativar, mostrar histórico — afetando a automação "atual" do contexto da conversa.

## Detalhes técnicos
- Reutilizar `assistant_automations` (novo `kind = 'social_publish'` + `config` jsonb) e o `automation-runtime`/scheduler + rota `api/public/hooks/assistant-automations` existentes.
- Migração aditiva: `social_accounts` (user, rede, handle, connection ref, status), `social_publish_runs` (automation, rede, conta, criativo, status, erro, url externa, idempotency key única). GRANTs + RLS por `auth.uid()`; tokens só no servidor.
- Criativos vêm de arquivos/projetos existentes do usuário (storage atual).
- Server functions: listar/conectar contas, salvar wizard, calcular próxima execução, executor por rede (adapters TikTok/Instagram/Kwai-manual), histórico.
- UI em `src/components/assistant/workspace/panels.tsx` (AutomationsPanel dividido em subcomponentes em `workspace/automations/*`).
- Intents em `src/lib/assistant/intents.server.ts` + registro no Capability Router.
- Testes: cálculo de agenda, idempotência por execução/rede, parser de comandos; validação desktop/mobile.

## Fora do escopo agora
Credenciais Meta (Instagram) e publicação automática no Kwai — ficam sinalizadas na própria interface.

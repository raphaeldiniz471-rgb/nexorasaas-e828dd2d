CREATE TABLE public.assistant_knowledge (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  content text NOT NULL,
  category text NOT NULL DEFAULT 'nexora',
  tags text[] NOT NULL DEFAULT '{}',
  source text,
  version integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'published',
  visibility text NOT NULL DEFAULT 'authenticated',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX assistant_knowledge_status_idx ON public.assistant_knowledge (status, category);

GRANT SELECT ON public.assistant_knowledge TO authenticated;
GRANT ALL ON public.assistant_knowledge TO service_role;
ALTER TABLE public.assistant_knowledge ENABLE ROW LEVEL SECURITY;

CREATE POLICY "knowledge_read_published" ON public.assistant_knowledge
  FOR SELECT TO authenticated USING (status = 'published');
CREATE POLICY "knowledge_admin_write" ON public.assistant_knowledge
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

CREATE TRIGGER assistant_knowledge_touch BEFORE UPDATE ON public.assistant_knowledge
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.assistant_turn_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  conversation_id uuid,
  intent text,
  mode text,
  researched boolean NOT NULL DEFAULT false,
  sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  actions_count integer NOT NULL DEFAULT 0,
  duration_ms integer,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX assistant_turn_logs_user_idx ON public.assistant_turn_logs (user_id, created_at DESC);

GRANT SELECT, INSERT ON public.assistant_turn_logs TO authenticated;
GRANT ALL ON public.assistant_turn_logs TO service_role;
ALTER TABLE public.assistant_turn_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "turn_logs_own" ON public.assistant_turn_logs
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "turn_logs_insert_own" ON public.assistant_turn_logs
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

INSERT INTO public.assistant_knowledge (title, content, category, tags, source) VALUES
('Nexora — o que é', 'A Nexora é uma plataforma de criação autônoma de sites, SaaS e aplicativos por inteligência artificial. O usuário descreve o que precisa em linguagem natural e a Nexora gera projeto, design, código, banco de dados e publicação. Principais áreas: AI Builder (criação e edição de projetos), Assistente IA (assistente geral com tarefas, memória e automações), Console de Projetos e área de Conta/Créditos.', 'nexora', ARRAY['plataforma','visao geral'], 'documentacao interna'),
('Planos e teste grátis', 'A Nexora oferece um período de teste do plano Pro por tempo limitado (trial), com ativação pela própria conta do usuário. Após o teste, a assinatura Pro é cobrada via Mercado Pago. O usuário acompanha o status do plano e da assinatura na área de Conta. Detalhes de valores e vigência aparecem sempre na tela de planos da conta do usuário — o Assistente não deve inventar preços.', 'nexora', ARRAY['planos','assinatura','trial','billing'], 'documentacao interna'),
('Créditos', 'Cada geração de projeto, edição por chat e execução de IA consome créditos da conta. O saldo aparece na barra lateral do AI Builder e é atualizado em tempo real. Créditos podem ser diários (renovados por ciclo) ou bônus. Quando os créditos acabam, as gerações são bloqueadas até a renovação ou compra de pacote adicional.', 'nexora', ARRAY['creditos','limites'], 'documentacao interna'),
('AI Builder', 'O AI Builder cria sites, SaaS e aplicativos a partir de um prompt. Ele classifica a intenção do projeto (Website, SaaS ou Application), gera arquitetura, design, código e banco quando necessário, e valida a entrega com portões de qualidade antes de publicar. A edição posterior é feita por chat em linguagem natural, com o código como fonte da verdade do preview.', 'nexora', ARRAY['ai builder','geracao','edicao','sites','aplicativos'], 'documentacao interna'),
('Assistente IA — capacidades', 'O Assistente IA responde perguntas de qualquer área, pesquisa na web quando a informação pode ter mudado, usa a memória autorizada do usuário e o contexto da conversa, e executa ações reais na conta: criar/editar/concluir/excluir tarefas, salvar e apagar memórias e criar/pausar/excluir automações agendadas. Ele nunca afirma ter executado algo que não executou.', 'nexora', ARRAY['assistente','automacoes','tarefas','memoria'], 'documentacao interna'),
('Automações do Assistente', 'Automações podem rodar diariamente, semanalmente, uma única vez ou manualmente, com horário e fuso (America/Sao_Paulo). Tipos disponíveis: organização diária, revisão semanal, lembrete, acompanhamento de tarefas, planejamento e prompt personalizado. Cada execução fica registrada com resultado e erros na aba Atividade.', 'nexora', ARRAY['automacoes','agendamento'], 'documentacao interna'),
('Publicação e domínios', 'Projetos gerados podem ser publicados pela própria plataforma e receber domínio personalizado. A publicação só ocorre após os portões de qualidade aprovarem a entrega (estrutura, responsividade, SEO básico e segurança).', 'nexora', ARRAY['publicacao','dominio','qualidade'], 'documentacao interna'),
('Memória do usuário', 'O usuário controla totalmente a memória do Assistente: pode visualizar, editar, fixar, excluir itens individuais ou limpar tudo pela aba Memória. A memória guarda preferências, projetos e informações recorrentes; informações mais recentes têm prioridade sobre antigas.', 'nexora', ARRAY['memoria','privacidade'], 'documentacao interna');
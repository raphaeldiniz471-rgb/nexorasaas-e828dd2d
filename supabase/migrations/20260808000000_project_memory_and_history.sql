-- NEXORA — Arquitetura de Memória e Histórico Conversacional

-- Tabela de Memória Estruturada do Projeto
CREATE TABLE IF NOT EXISTS public.project_memory (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('decision', 'design', 'business', 'feature', 'integration', 'user_preference')),
    content TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Tabela de Histórico de Alterações Legíveis
CREATE TABLE IF NOT EXISTS public.project_change_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.ai_builder_projects(id) ON DELETE CASCADE NOT NULL,
    version_id UUID, -- Opcional; identificador da versão técnica, sem FK para tabela ausente no schema atual
    summary TEXT NOT NULL,
    impact_layers TEXT[] DEFAULT '{}',
    status TEXT DEFAULT 'success',
    validation_status TEXT DEFAULT 'passed',
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- RLS & Grants
ALTER TABLE public.project_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_change_history ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_memory TO authenticated;
GRANT ALL ON public.project_memory TO service_role;

GRANT SELECT, INSERT ON public.project_change_history TO authenticated;
GRANT ALL ON public.project_change_history TO service_role;

-- Políticas de Isolamento (Multi-tenancy)
CREATE POLICY "Users can manage memory of their projects" 
ON public.project_memory FOR ALL TO authenticated 
USING (EXISTS (SELECT 1 FROM public.ai_builder_projects p WHERE p.id = project_id AND p.user_id = auth.uid()));

CREATE POLICY "Users can view history of their projects" 
ON public.project_change_history FOR SELECT TO authenticated 
USING (EXISTS (SELECT 1 FROM public.ai_builder_projects p WHERE p.id = project_id AND p.user_id = auth.uid()));

-- Indexação para performance conversacional
CREATE INDEX idx_project_memory_project_id ON public.project_memory(project_id);
CREATE INDEX idx_project_change_history_project_id ON public.project_change_history(project_id);

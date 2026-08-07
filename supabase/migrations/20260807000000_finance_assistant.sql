-- Tabela para histórico de análises financeiras inteligentes
CREATE TABLE IF NOT EXISTS public.finance_analyses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    file_url TEXT,
    file_name TEXT,
    bank_name TEXT,
    period TEXT,
    status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'processing', 'completed', 'failed'
    analysis_result JSONB, -- Contém resumo, categorias, sugestões, insights, etc.
    raw_data JSONB, -- Dados brutos extraídos do arquivo (opcional)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela para rastrear o uso do assistente financeiro
CREATE TABLE IF NOT EXISTS public.finance_usage (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    used_count INTEGER DEFAULT 0,
    total_limit INTEGER DEFAULT 1, -- Default para plano Free
    last_reset_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_analyses TO authenticated;
GRANT ALL ON public.finance_analyses TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_usage TO authenticated;
GRANT ALL ON public.finance_usage TO service_role;

-- RLS
ALTER TABLE public.finance_analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own analyses" ON public.finance_analyses
    FOR ALL TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Users can view their own usage" ON public.finance_usage
    FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Trigger para inicializar usage se não existir
CREATE OR REPLACE FUNCTION public.handle_new_finance_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.finance_usage (user_id, used_count, total_limit)
    VALUES (NEW.id, 0, 1)
    ON CONFLICT (user_id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Se houver trigger de auth.users, podemos usar, senão criaremos um manual ou inicializaremos no código

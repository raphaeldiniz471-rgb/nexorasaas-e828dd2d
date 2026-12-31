-- Tabela para histórico de análises financeiras inteligentes
CREATE TABLE IF NOT EXISTS public.finance_analyses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    file_url TEXT,
    file_name TEXT,
    bank_name TEXT,
    period TEXT,
    status TEXT NOT NULL DEFAULT 'pending', 
    analysis_result JSONB, 
    raw_data JSONB, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela para rastrear o uso do assistente financeiro
CREATE TABLE IF NOT EXISTS public.finance_usage (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    used_count INTEGER DEFAULT 0,
    total_limit INTEGER DEFAULT 1, 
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

-- Reaplica a política de forma idempotente; a migration finance_assistant já a criou.
DROP POLICY IF EXISTS "Users can manage their own analyses" ON public.finance_analyses;
CREATE POLICY "Users can manage their own analyses" ON public.finance_analyses
    FOR ALL TO authenticated USING (auth.uid() = user_id);

-- Reaplica a política de forma idempotente caso já exista em uma migration anterior.
DROP POLICY IF EXISTS "Users can view their own usage" ON public.finance_usage;
CREATE POLICY "Users can view their own usage" ON public.finance_usage
    FOR SELECT TO authenticated USING (auth.uid() = user_id);

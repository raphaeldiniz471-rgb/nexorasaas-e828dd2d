-- 1. Create finance_usage if it doesn't exist (already exists but adding columns)
-- ALTER TABLE public.finance_usage ADD COLUMN IF NOT EXISTS cycle_start_at TIMESTAMPTZ DEFAULT NOW();
-- ALTER TABLE public.finance_usage ADD COLUMN IF NOT EXISTS cycle_end_at TIMESTAMPTZ DEFAULT NOW() + INTERVAL '1 month';
-- ALTER TABLE public.finance_usage ADD COLUMN IF NOT EXISTS last_reset_at TIMESTAMPTZ;
-- ALTER TABLE public.finance_usage ADD COLUMN IF NOT EXISTS next_reset_at TIMESTAMPTZ DEFAULT NOW() + INTERVAL '1 month';

-- In this environment, we use a more direct approach for the implementation.
-- Since I need to implement a "Time Awareness Layer" for all resources, I'll create a generic table.

CREATE TABLE IF NOT EXISTS public.resource_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    resource_key TEXT NOT NULL,
    used_count INTEGER DEFAULT 0 NOT NULL,
    total_limit INTEGER DEFAULT 0 NOT NULL,
    cycle_start_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    cycle_end_at TIMESTAMPTZ NOT NULL,
    last_reset_at TIMESTAMPTZ,
    next_reset_at TIMESTAMPTZ NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE(user_id, resource_key)
);

GRANT SELECT, INSERT, UPDATE ON public.resource_usage TO authenticated;
GRANT ALL ON public.resource_usage TO service_role;

ALTER TABLE public.resource_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own resource usage"
    ON public.resource_usage FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.time_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id),
    resource_key TEXT,
    action TEXT NOT NULL, -- 'reset', 'consumption', 'limit_reached'
    previous_state JSONB,
    new_state JSONB,
    reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

GRANT SELECT, INSERT ON public.time_audit_logs TO authenticated;
GRANT ALL ON public.time_audit_logs TO service_role;

ALTER TABLE public.time_audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own audit logs"
    ON public.time_audit_logs FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

-- Function for atomic reset
CREATE OR REPLACE FUNCTION public.nexora_resource_reset(_user_id UUID, _resource_key TEXT, _new_limit INTEGER)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_now TIMESTAMPTZ := NOW();
    v_old_row RECORD;
    v_new_row RECORD;
    v_cycle_end TIMESTAMPTZ;
BEGIN
    SELECT * INTO v_old_row FROM resource_usage 
    WHERE user_id = _user_id AND resource_key = _resource_key
    FOR UPDATE;

    IF NOT FOUND THEN
        -- Initial creation
        v_cycle_end := v_now + INTERVAL '1 month';
        INSERT INTO resource_usage (user_id, resource_key, used_count, total_limit, cycle_start_at, cycle_end_at, next_reset_at)
        VALUES (_user_id, _resource_key, 0, _new_limit, v_now, v_cycle_end, v_cycle_end)
        RETURNING * INTO v_new_row;
    ELSE
        -- Atomic reset only if expired
        IF v_old_row.next_reset_at <= v_now THEN
            v_cycle_end := v_now + INTERVAL '1 month';
            UPDATE resource_usage
            SET used_count = 0,
                total_limit = _new_limit,
                cycle_start_at = v_now,
                cycle_end_at = v_cycle_end,
                next_reset_at = v_cycle_end,
                last_reset_at = v_now,
                updated_at = v_now
            WHERE id = v_old_row.id
            RETURNING * INTO v_new_row;
            
            INSERT INTO time_audit_logs (user_id, resource_key, action, previous_state, new_state, reason)
            VALUES (_user_id, _resource_key, 'reset', to_jsonb(v_old_row), to_jsonb(v_new_row), 'Cycle expired');
        ELSE
            v_new_row := v_old_row;
        END IF;
    END IF;

    RETURN to_jsonb(v_new_row);
END;
$$;
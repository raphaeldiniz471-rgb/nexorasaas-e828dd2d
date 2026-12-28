-- 1. ENUMS (Usando IF NOT EXISTS para evitar erros se rodar novamente)
DO $$ BEGIN
    CREATE TYPE public.orbita_role AS ENUM ('owner', 'admin', 'manager', 'sales', 'member');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE public.orbita_status AS ENUM ('active', 'inactive', 'archived', 'deleted');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE public.orbita_task_status AS ENUM ('backlog', 'todo', 'in_progress', 'review', 'done');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE public.orbita_ticket_status AS ENUM ('open', 'in_progress', 'waiting', 'resolved', 'closed');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 2. ORGANIZATIONS (TENANTS)
CREATE TABLE IF NOT EXISTS public.orbita_organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. MEMBERS (PERMISSÕES)
CREATE TABLE IF NOT EXISTS public.orbita_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES public.orbita_organizations(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role orbita_role NOT NULL DEFAULT 'member',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(organization_id, user_id)
);

-- 4. CRM - CLIENTS & LEADS
CREATE TABLE IF NOT EXISTS public.orbita_clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES public.orbita_organizations(id) ON DELETE CASCADE NOT NULL,
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    is_lead BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.orbita_opportunities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES public.orbita_organizations(id) ON DELETE CASCADE NOT NULL,
    client_id UUID REFERENCES public.orbita_clients(id) ON DELETE CASCADE NOT NULL,
    title TEXT NOT NULL,
    value NUMERIC(15,2) DEFAULT 0,
    stage TEXT NOT NULL,
    probability INTEGER DEFAULT 0,
    assigned_to UUID REFERENCES auth.users(id),
    closed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. PROJECTS & TASKS
CREATE TABLE IF NOT EXISTS public.orbita_projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES public.orbita_organizations(id) ON DELETE CASCADE NOT NULL,
    client_id UUID REFERENCES public.orbita_clients(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    description TEXT,
    budget NUMERIC(15,2),
    status orbita_status DEFAULT 'active',
    deadline DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.orbita_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES public.orbita_organizations(id) ON DELETE CASCADE NOT NULL,
    project_id UUID REFERENCES public.orbita_projects(id) ON DELETE CASCADE NOT NULL,
    title TEXT NOT NULL,
    status orbita_task_status DEFAULT 'todo',
    priority TEXT DEFAULT 'medium',
    assigned_to UUID REFERENCES auth.users(id),
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. FINANCE
CREATE TABLE IF NOT EXISTS public.orbita_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES public.orbita_organizations(id) ON DELETE CASCADE NOT NULL,
    project_id UUID REFERENCES public.orbita_projects(id) ON DELETE SET NULL,
    type TEXT CHECK (type IN ('revenue', 'expense')),
    category TEXT,
    amount NUMERIC(15,2) NOT NULL,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. SUPPORT TICKETS
CREATE TABLE IF NOT EXISTS public.orbita_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES public.orbita_organizations(id) ON DELETE CASCADE NOT NULL,
    client_id UUID REFERENCES public.orbita_clients(id) ON DELETE SET NULL,
    subject TEXT NOT NULL,
    status orbita_ticket_status DEFAULT 'open',
    priority TEXT DEFAULT 'medium',
    assigned_to UUID REFERENCES auth.users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 8. AUDIT LOG
CREATE TABLE IF NOT EXISTS public.orbita_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES public.orbita_organizations(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id),
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id UUID,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- GRANTS
GRANT SELECT, INSERT, UPDATE, DELETE ON public.orbita_organizations TO authenticated;
GRANT ALL ON public.orbita_organizations TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.orbita_members TO authenticated;
GRANT ALL ON public.orbita_members TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.orbita_clients TO authenticated;
GRANT ALL ON public.orbita_clients TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.orbita_opportunities TO authenticated;
GRANT ALL ON public.orbita_opportunities TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.orbita_projects TO authenticated;
GRANT ALL ON public.orbita_projects TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.orbita_tasks TO authenticated;
GRANT ALL ON public.orbita_tasks TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.orbita_transactions TO authenticated;
GRANT ALL ON public.orbita_transactions TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.orbita_tickets TO authenticated;
GRANT ALL ON public.orbita_tickets TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.orbita_audit_logs TO authenticated;
GRANT ALL ON public.orbita_audit_logs TO service_role;

-- RLS
ALTER TABLE public.orbita_organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orbita_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orbita_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orbita_opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orbita_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orbita_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orbita_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orbita_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orbita_audit_logs ENABLE ROW LEVEL SECURITY;

-- POLICIES (TENANT ISOLATION)
DO $$ BEGIN
    DROP POLICY IF EXISTS "Tenant isolation for organizations" ON public.orbita_organizations;
    CREATE POLICY "Tenant isolation for organizations" ON public.orbita_organizations
        FOR SELECT TO authenticated USING (EXISTS (
            SELECT 1 FROM public.orbita_members 
            WHERE orbita_members.organization_id = orbita_organizations.id 
            AND orbita_members.user_id = auth.uid()
        ));
END $$;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Tenant isolation for members" ON public.orbita_members;
    CREATE POLICY "Tenant isolation for members" ON public.orbita_members
        FOR ALL TO authenticated USING (organization_id IN (SELECT organization_id FROM public.orbita_members WHERE user_id = auth.uid()));
END $$;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Tenant isolation for clients" ON public.orbita_clients;
    CREATE POLICY "Tenant isolation for clients" ON public.orbita_clients 
        FOR ALL TO authenticated USING (organization_id IN (SELECT organization_id FROM public.orbita_members WHERE user_id = auth.uid()));
END $$;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Tenant isolation for projects" ON public.orbita_projects;
    CREATE POLICY "Tenant isolation for projects" ON public.orbita_projects 
        FOR ALL TO authenticated USING (organization_id IN (SELECT organization_id FROM public.orbita_members WHERE user_id = auth.uid()));
END $$;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Tenant isolation for tasks" ON public.orbita_tasks;
    CREATE POLICY "Tenant isolation for tasks" ON public.orbita_tasks 
        FOR ALL TO authenticated USING (organization_id IN (SELECT organization_id FROM public.orbita_members WHERE user_id = auth.uid()));
END $$;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Tenant isolation for finance" ON public.orbita_transactions;
    CREATE POLICY "Tenant isolation for finance" ON public.orbita_transactions 
        FOR ALL TO authenticated USING (organization_id IN (SELECT organization_id FROM public.orbita_members WHERE user_id = auth.uid()));
END $$;

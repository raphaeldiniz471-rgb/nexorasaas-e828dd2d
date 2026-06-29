-- Revoga leitura das colunas sensíveis para o role authenticated.
-- O dono ainda consegue listar/editar metadados via PostgREST,
-- mas não consegue mais ler access_token / webhook_secret pelo cliente.
-- Server functions usam service_role e seguem funcionando normalmente.
REVOKE SELECT (access_token, webhook_secret) ON public.payment_gateways FROM authenticated;
REVOKE SELECT (access_token, webhook_secret) ON public.payment_gateways FROM anon;
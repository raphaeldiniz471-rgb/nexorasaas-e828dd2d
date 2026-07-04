
CREATE OR REPLACE FUNCTION public.crm_require_whatsapp()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.whatsapp IS NULL OR length(regexp_replace(NEW.whatsapp, '\D', '', 'g')) < 10 THEN
    RAISE EXCEPTION 'CRM_WHATSAPP_REQUIRED' USING MESSAGE = 'WhatsApp é obrigatório para o fluxo de CRM WhatsApp.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS crm_clients_require_whatsapp ON public.crm_clients;
CREATE TRIGGER crm_clients_require_whatsapp
BEFORE INSERT OR UPDATE ON public.crm_clients
FOR EACH ROW EXECUTE FUNCTION public.crm_require_whatsapp();

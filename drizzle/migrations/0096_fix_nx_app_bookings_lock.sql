CREATE OR REPLACE FUNCTION public.nx_app_bookings_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.ends_at := NEW.starts_at + make_interval(mins => NEW.minutes);
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.project_id::text, 0));
    IF EXISTS (SELECT 1 FROM nx_app_bookings b WHERE b.project_id = NEW.project_id AND b.status <> 'cancelado'
      AND (NEW.pro = '' OR b.pro = '' OR b.pro = NEW.pro)
      AND b.starts_at < NEW.ends_at AND b.ends_at > NEW.starts_at) THEN
      RAISE EXCEPTION 'horario_ocupado' USING ERRCODE = '23P01';
    END IF;
  ELSIF current_user <> 'service_role' THEN
    IF NEW.status NOT IN ('confirmado','cancelado','concluido','faltou') THEN RAISE EXCEPTION 'status invalido'; END IF;
    NEW.project_id := OLD.project_id; NEW.service := OLD.service; NEW.pro := OLD.pro; NEW.starts_at := OLD.starts_at;
    NEW.minutes := OLD.minutes; NEW.ends_at := OLD.ends_at; NEW.customer_name := OLD.customer_name; NEW.customer_phone := OLD.customer_phone;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $function$;

CREATE TABLE public.nx_dlv_tracks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  app_id text NOT NULL,
  order_no integer NOT NULL,
  code text NOT NULL UNIQUE,
  courier_token text NOT NULL UNIQUE,
  courier_name text,
  address text NOT NULL DEFAULT '',
  dest_lat double precision,
  dest_lng double precision,
  lat double precision,
  lng double precision,
  speed double precision,
  status text NOT NULL DEFAULT 'aguardando',
  pos_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz
);
CREATE INDEX nx_dlv_tracks_app_idx ON public.nx_dlv_tracks(app_id, created_at DESC);
GRANT ALL ON public.nx_dlv_tracks TO service_role;
ALTER TABLE public.nx_dlv_tracks ENABLE ROW LEVEL SECURITY;
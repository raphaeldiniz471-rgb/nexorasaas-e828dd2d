-- Isolated assertions. Every fixture, temporary table and configuration write is rolled back before returning.
DO $test$
DECLARE pid uuid; uid uuid := '11111111-1111-4111-8111-111111111111'; rid uuid := '22222222-2222-4222-8222-222222222222'; n integer := 0; stmt text;
BEGIN
 SELECT id INTO pid FROM public.ai_builder_projects LIMIT 1;
 IF pid IS NULL THEN RAISE EXCEPTION 'No project available for isolated guard test'; END IF;
 BEGIN
  CREATE TEMP TABLE f1_record (id uuid PRIMARY KEY, user_id uuid NOT NULL, amount numeric, discount numeric, quantity integer, ordered date, delivered date, stage text, created_at timestamptz DEFAULT now());
  INSERT INTO public.nx_saas_business(project_id,bindings,tables) VALUES(pid,
  '{"relations":[],"rules":[],"guards":[
    {"id":"g1","kind":"check","entity":"test","column":"discount","right_column":"amount","operator":"lte","date":false,"message":"discount"},
    {"id":"g2","kind":"check","entity":"test","column":"quantity","literal":0,"operator":"gt","date":false,"message":"quantity"},
    {"id":"g3","kind":"check","entity":"test","column":"delivered","right_column":"ordered","operator":"gte","date":true,"message":"dates"},
    {"id":"g4","kind":"forward","entity":"test","column":"stage","options":["Open","Paid","Delivered"],"from":"Paid","to":"Open","message":"stage"},
    {"id":"g5","kind":"lock","entity":"test","column":"stage","value":"Delivered","edit":true,"remove":true,"message":"locked"}
  ]}'::jsonb,'{}'::jsonb) ON CONFLICT(project_id) DO UPDATE SET bindings=EXCLUDED.bindings,tables=EXCLUDED.tables;
  EXECUTE format('CREATE TRIGGER f1_guard BEFORE INSERT OR UPDATE OR DELETE ON f1_record FOR EACH ROW EXECUTE FUNCTION public.nx_saas_business_guard(%L,%L)',pid::text,'test');
  INSERT INTO f1_record(id,user_id,amount,discount,quantity,ordered,delivered,stage) VALUES(rid,uid,100,10,1,'2026-01-10','2026-01-12','Open'); n := n+1;
  FOREACH stmt IN ARRAY ARRAY['UPDATE f1_record SET discount=100.01','UPDATE f1_record SET quantity=0','UPDATE f1_record SET delivered=''2026-01-09'''] LOOP
   BEGIN EXECUTE stmt; RAISE EXCEPTION 'Expected NX_RULE, got accepted: %',stmt;
   EXCEPTION WHEN check_violation THEN IF SQLERRM NOT LIKE 'NX_RULE %' THEN RAISE; END IF; n:=n+1; END;
  END LOOP;
  UPDATE f1_record SET stage='Paid'; n:=n+1;
  BEGIN UPDATE f1_record SET stage='Open'; RAISE EXCEPTION 'Expected stage rejection'; EXCEPTION WHEN check_violation THEN IF SQLERRM<>'NX_RULE stage' THEN RAISE; END IF; n:=n+1; END;
  UPDATE f1_record SET stage='Delivered'; n:=n+1;
  UPDATE f1_record SET stage='Delivered'; n:=n+1; -- idempotent re-send
  BEGIN UPDATE f1_record SET amount=101; RAISE EXCEPTION 'Expected edit rejection'; EXCEPTION WHEN check_violation THEN IF SQLERRM<>'NX_RULE locked' THEN RAISE; END IF; n:=n+1; END;
  BEGIN DELETE FROM f1_record; RAISE EXCEPTION 'Expected deletion rejection'; EXCEPTION WHEN check_violation THEN IF SQLERRM<>'NX_RULE locked' THEN RAISE; END IF; n:=n+1; END;
  RAISE EXCEPTION USING ERRCODE='ZF001',MESSAGE='rollback fixtures';
 EXCEPTION WHEN SQLSTATE 'ZF001' THEN
  IF n<>10 THEN RAISE EXCEPTION 'Expected 10 guard assertions, got %',n; END IF;
  RAISE NOTICE '10 guard assertions passed; all fixtures rolled back';
 END;
END;
$test$;


- Educação: src/lib/education/ (engine puro + brains + orchestrator); tabelas edu_* só leitura no cliente, gabarito em edu_question_keys sem acesso do navegador, lock por gatilho — impede manipulação de notas pelo frontend.
- Google sign-in só via `lovable.auth.signInWithOAuth("google")`; nunca `supabase.auth.signInWithOAuth` para Google — o fluxo direto gera redirect_uri_mismatch.

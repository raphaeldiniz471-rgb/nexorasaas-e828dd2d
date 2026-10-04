-- lovable-cron-fallback-reviewed: publicações agendadas precisam sair no minuto exato escolhido pelo usuário.
SELECT cron.alter_job(8, schedule := '* * * * *');
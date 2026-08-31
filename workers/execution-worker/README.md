# Nexora Execution Worker (Execution Plane)

Executa de verdade os aplicativos gerados. O Cloudflare Worker (control plane) nunca roda processos.

## Executar

```bash
cd workers/execution-worker
NEXORA_CONTROL_PLANE_URL=https://nexorasaas.lovable.app \
NEXORA_EXECUTION_WORKER_TOKEN=<token> \
node index.mjs
```

## Isolamento recomendado (produção)

Rodar cada worker em contêiner dedicado, com limites de kernel:

```bash
docker run --rm \
  --cpus 2 --memory 2g --pids-limit 256 \
  --ulimit nofile=1024 --read-only \
  --tmpfs /tmp:size=256m --mount type=tmpfs,destination=/workspaces,tmpfs-size=2g \
  --network nexora-exec  # egress permitido só para npm registry + Supabase
  -e NEXORA_CONTROL_PLANE_URL -e NEXORA_EXECUTION_WORKER_TOKEN \
  node:20-alpine node /app/index.mjs
```

Rede: DENY por padrão. Liberar apenas `NEXORA_ALLOWED_HOSTS` (npm registry, Supabase).
Bloquear `localhost`, faixas privadas e endpoints de metadados na policy da rede do contêiner.

## Garantias

- Workspace exclusivo por `executionId` em `/workspaces/<executionId>` (sem node_modules compartilhado).
- Alocador de portas 41000–41999, liberadas ao parar o runtime.
- Segredos internos (service role, master secret, senha de banco, token do worker) removidos do ambiente do app gerado.
- Lease renovado a cada 30s; se o worker morrer, o job volta para `QUEUED`.
- Nenhum estágio vira sucesso sem `exitCode === 0` / HTTP real.

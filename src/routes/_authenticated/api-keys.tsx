import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Copy, KeyRound, Trash2 } from "lucide-react";
import {
  listApiKeys, createApiKey, renameApiKey, revokeApiKey, listApiCalls,
} from "@/lib/nexora-api-keys.functions";

function Page() {
  const qc = useQueryClient();
  const list = useServerFn(listApiKeys);
  const create = useServerFn(createApiKey);
  const rename = useServerFn(renameApiKey);
  const revoke = useServerFn(revokeApiKey);
  const logs = useServerFn(listApiCalls);
  const keys = useQuery({ queryKey: ["nx-api-keys"], queryFn: () => list() });
  const calls = useQuery({ queryKey: ["nx-api-calls"], queryFn: () => logs({ data: { limit: 50 } }) });
  const [name, setName] = useState("");
  const [revealed, setRevealed] = useState<string | null>(null);

  const createMut = useMutation({
    mutationFn: () => create({ data: { name: name || "Minha chave" } }),
    onSuccess: (res) => {
      setRevealed(res.key);
      setName("");
      qc.invalidateQueries({ queryKey: ["nx-api-keys"] });
      toast.success("Chave criada. Copie agora — não será mostrada novamente.");
    },
    onError: (e) => toast.error((e as Error).message),
  });
  const revokeMut = useMutation({
    mutationFn: (id: string) => revoke({ data: { id } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["nx-api-keys"] }); toast.success("Chave revogada"); },
  });
  const renameMut = useMutation({
    mutationFn: (v: { id: string; name: string }) => rename({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["nx-api-keys"] }),
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold flex items-center gap-2"><KeyRound className="h-5 w-5" /> API Nexora</h1>
        <p className="text-sm text-muted-foreground">
          Gere chaves para consumir o Criador de Criativos da Nexora a partir de qualquer aplicação.
          Documentação:{" "}
          <a className="underline" href="/api/public/v1/openapi" target="_blank" rel="noreferrer">
            /api/public/v1/openapi
          </a>
        </p>
      </header>

      <Card className="p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-2">
          <Input placeholder="Nome da chave (ex: Produção)" value={name} onChange={(e) => setName(e.target.value)} />
          <Button onClick={() => createMut.mutate()} disabled={createMut.isPending}>
            Gerar nova chave
          </Button>
        </div>
        {revealed && (
          <div className="rounded-md border bg-muted/30 p-3 space-y-2">
            <p className="text-xs text-muted-foreground">Copie agora. Por segurança, ela não será exibida novamente.</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 break-all text-xs">{revealed}</code>
              <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(revealed); toast.success("Copiado"); }}>
                <Copy className="h-3 w-3" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Suas chaves</h2>
        <div className="space-y-2">
          {(keys.data ?? []).map((k) => (
            <Card key={k.id} className="p-3 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <Input
                  defaultValue={k.name}
                  className="h-8 border-0 px-0 font-medium"
                  onBlur={(e) => e.target.value !== k.name && renameMut.mutate({ id: k.id, name: e.target.value })}
                />
                <div className="text-xs text-muted-foreground font-mono">
                  {k.key_prefix}••••{k.last4} · {k.plan} · {k.rate_limit_per_min}/min
                </div>
              </div>
              <Badge variant={k.status === "active" ? "default" : "secondary"}>{k.status}</Badge>
              {k.status === "active" && (
                <Button size="sm" variant="ghost" onClick={() => revokeMut.mutate(k.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </Card>
          ))}
          {!keys.isLoading && !(keys.data ?? []).length && (
            <p className="text-sm text-muted-foreground">Nenhuma chave ainda.</p>
          )}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Últimas chamadas</h2>
        <div className="rounded-md border divide-y text-xs">
          {(calls.data ?? []).map((c) => (
            <div key={c.id} className="grid grid-cols-5 gap-2 px-3 py-2">
              <span className="font-mono truncate">{c.method} {c.endpoint}</span>
              <span>{c.status_code}</span>
              <span>{c.credits_used} cr</span>
              <span>{c.latency_ms ?? "-"}ms</span>
              <span className="text-right text-muted-foreground">{new Date(c.created_at).toLocaleString()}</span>
            </div>
          ))}
          {!(calls.data ?? []).length && <div className="px-3 py-2 text-muted-foreground">Sem chamadas ainda.</div>}
        </div>
      </section>
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/api-keys")({ component: Page });

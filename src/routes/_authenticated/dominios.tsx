import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Globe, Plus, Trash2, ExternalLink, ShieldCheck, Loader2, Copy } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { listMyDomains, addCustomDomain, removeCustomDomain } from "@/lib/site-publish.functions";

export const Route = createFileRoute("/_authenticated/dominios")({
  component: DomainsPage,
  head: () => ({ meta: [{ title: "Meus Domínios · Nexora" }] }),
});

const STATUS: Record<string, { label: string; color: string }> = {
  pending: { label: "Aguardando DNS", color: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  verifying: { label: "Verificando", color: "bg-sky-500/15 text-sky-300 border-sky-500/30" },
  active: { label: "Ativo", color: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  failed: { label: "Falhou", color: "bg-rose-500/15 text-rose-300 border-rose-500/30" },
};

export function DomainsPage() {
  const qc = useQueryClient();
  const listFn = useServerFn(listMyDomains);
  const addFn = useServerFn(addCustomDomain);
  const delFn = useServerFn(removeCustomDomain);

  const profile = useQuery({
    queryKey: ["plan"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return null;
      const { data } = await supabase.from("profiles").select("plan").eq("id", u.user.id).maybeSingle();
      return (data as { plan?: string } | null)?.plan ?? "free";
    },
  });
  const isPro = profile.data === "pro";

  const domains = useQuery({ queryKey: ["my-domains"], queryFn: () => listFn() });

  const [domain, setDomain] = useState("");
  const [adding, setAdding] = useState(false);

  const handleAdd = async () => {
    if (!domain.trim()) return;
    setAdding(true);
    try {
      await addFn({ data: { domain: domain.trim() } });
      toast.success("Domínio adicionado. Configure os registros DNS.");
      setDomain("");
      await qc.invalidateQueries({ queryKey: ["my-domains"] });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Remover este domínio?")) return;
    await delFn({ data: { id } });
    await qc.invalidateQueries({ queryKey: ["my-domains"] });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-violet-500 to-blue-500 grid place-items-center">
            <Globe className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-semibold">Meus Domínios</h1>
            <p className="text-xs text-muted-foreground">Conecte seu domínio próprio aos sites publicados no Nexora.</p>
          </div>
        </div>
      </header>

      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <div className="text-sm font-semibold">Subdomínio Nexora</div>
            <p className="text-xs text-muted-foreground">Disponível para todos os planos — gerencie no AI Builder.</p>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link to="/ai-builder">Abrir AI Builder</Link>
          </Button>
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <div className="text-sm font-semibold inline-flex items-center gap-2">
              Conectar domínio próprio
              {!isPro && <Badge variant="outline" className="border-violet-500/40 text-violet-300">Pro</Badge>}
            </div>
            <p className="text-xs text-muted-foreground">Use um domínio que você já possui (ex: seunegocio.com.br).</p>
          </div>
        </div>

        {!isPro ? (
          <div className="rounded-lg bg-violet-500/5 border border-violet-500/30 p-4 text-sm">
            Faça upgrade para o <strong>Plano Pro</strong> para conectar domínios próprios.{" "}
            <Link to="/planos" className="text-violet-300 underline">Ver planos</Link>
          </div>
        ) : (
          <div className="flex gap-2">
            <input
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="seudominio.com.br"
              className="flex-1 bg-muted/40 border border-border/60 rounded-lg px-3 py-2 text-sm outline-none focus:border-violet-500/60"
            />
            <Button onClick={handleAdd} disabled={adding || !domain.trim()} className="gap-1">
              {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Adicionar
            </Button>
          </div>
        )}

        {isPro && (
          <div className="rounded-lg border border-border/40 p-3 text-xs space-y-1.5">
            <div className="font-medium">Como configurar o DNS</div>
            <p className="text-muted-foreground">No seu provedor (Registro.br, GoDaddy etc.), adicione:</p>
            <div className="space-y-1 font-mono text-[11px] bg-muted/30 rounded p-2">
              <div>Tipo <span className="text-emerald-300">A</span> · Nome <span className="text-emerald-300">@</span> · Valor <span className="text-emerald-300">185.158.133.1</span></div>
              <div>Tipo <span className="text-emerald-300">CNAME</span> · Nome <span className="text-emerald-300">www</span> · Valor <span className="text-emerald-300">nexorasaas.lovable.app</span></div>
            </div>
            <p className="text-muted-foreground">Propagação leva até 72h. SSL é ativado automaticamente após verificação.</p>
          </div>
        )}
      </Card>

      <div>
        <h2 className="text-sm font-semibold mb-2">Seus domínios</h2>
        {domains.isLoading ? (
          <Card className="p-6 grid place-items-center text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></Card>
        ) : !domains.data?.length ? (
          <Card className="p-6 text-center text-sm text-muted-foreground">Nenhum domínio adicionado ainda.</Card>
        ) : (
          <div className="space-y-2">
            {domains.data.map((d) => {
              const st = STATUS[d.status] ?? STATUS.pending;
              return (
                <Card key={d.id} className="p-3 flex items-center gap-3">
                  <div className="h-9 w-9 rounded-lg bg-muted/40 grid place-items-center shrink-0">
                    <Globe className="h-4 w-4 text-violet-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm truncate">{d.domain}</div>
                    <div className="text-[11px] text-muted-foreground inline-flex items-center gap-2">
                      <Badge variant="outline" className={st.color}>{st.label}</Badge>
                      {d.status === "active" && <span className="inline-flex items-center gap-0.5"><ShieldCheck className="h-3 w-3" /> SSL</span>}
                    </div>
                  </div>
                  <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => { navigator.clipboard.writeText(d.domain); toast.success("Copiado"); }}>
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                  {d.status === "active" && (
                    <Button size="sm" variant="ghost" className="h-8 w-8 p-0" asChild>
                      <a href={`https://${d.domain}`} target="_blank" rel="noopener"><ExternalLink className="h-3.5 w-3.5" /></a>
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-rose-400" onClick={() => handleDelete(d.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Globe,
  ExternalLink,
  Copy,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
  Clock,
  Settings2,
  RefreshCcw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  listMySites,
  addCustomDomain,
  removeCustomDomain,
  setDomainProject,
  publishProject,
} from "@/lib/site-publish.functions";
import { supabase } from "@/integrations/supabase/client";
import { useProjectPages } from "@/hooks/use-project-pages";
import { ProjectLoadMore } from "./project-load-more";

type Filter = "all" | "linked" | "unlinked";

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  pending: { label: "Pendente", color: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  verifying: { label: "Verificando", color: "bg-sky-500/15 text-sky-300 border-sky-500/30" },
  active: { label: "Conectado", color: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  failed: { label: "Falhou", color: "bg-rose-500/15 text-rose-300 border-rose-500/30" },
};

export function PublishedDomainsModule() {
  const qc = useQueryClient();
  const addFn = useServerFn(addCustomDomain);
  const delFn = useServerFn(removeCustomDomain);
  const setProjFn = useServerFn(setDomainProject);
  const publishFn = useServerFn(publishProject);

  const sites = useProjectPages();
  const plan = useQuery({
    queryKey: ["plan"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return "free";
      const { data } = await supabase.from("profiles").select("plan").eq("id", u.user.id).maybeSingle();
      return (data as { plan?: string } | null)?.plan ?? "free";
    },
  });
  const isPro = plan.data === "pro";

  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [dnsFor, setDnsFor] = useState<string | null>(null);
  const [connectFor, setConnectFor] = useState<{ projectId: string; name: string } | null>(null);
  const [newDomain, setNewDomain] = useState("");
  const [busy, setBusy] = useState(false);

  const published = useMemo(
    () => sites.items.filter((s) => !!s.publication),
    [sites.items],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return published.filter((s) => {
      if (filter === "linked" && s.domains.length === 0) return false;
      if (filter === "unlinked" && s.domains.length > 0) return false;
      if (q && !s.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [published, filter, search]);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["my-sites"] });

  const handleAdd = async () => {
    if (!connectFor || !newDomain.trim()) return;
    setBusy(true);
    try {
      await addFn({ data: { domain: newDomain.trim(), projectId: connectFor.projectId } });
      toast.success("Domínio conectado. Configure o DNS para ativar.");
      setNewDomain("");
      setConnectFor(null);
      setDnsFor(connectFor.projectId);
      await invalidate();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (id: string) => {
    if (!confirm("Remover este domínio?")) return;
    await delFn({ data: { id } });
    toast.success("Domínio removido");
    await invalidate();
  };

  const handleUnlink = async (id: string) => {
    await setProjFn({ data: { id, projectId: null } });
    toast.success("Domínio desvinculado");
    await invalidate();
  };

  const handleRepublish = async (projectId: string, slug: string) => {
    setBusy(true);
    try {
      await publishFn({ data: { projectId, slug } });
      toast.success("Site republicado");
      await invalidate();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-violet-500 to-blue-500 grid place-items-center">
            <Globe className="h-5 w-5 text-foreground" />
          </div>
          <div>
            <h1 className="text-lg font-semibold">Domínios</h1>
            <p className="text-xs text-muted-foreground">
              Sites publicados e seus domínios personalizados.
            </p>
          </div>
        </div>
        <Button size="sm" variant="outline" onClick={() => invalidate()} className="gap-1">
          <RefreshCcw className="h-3.5 w-3.5" /> Atualizar
        </Button>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {([
          ["all", "Todos"],
          ["linked", "Com domínio"],
          ["unlinked", "Sem domínio"],
        ] as Array<[Filter, string]>).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={`px-3 py-1.5 rounded-full text-xs border transition ${
              filter === k
                ? "bg-violet-500/20 border-violet-400/50 text-violet-100"
                : "border-border/60 text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar por nome"
            className="pl-8 h-9"
          />
        </div>
      </div>

      {sites.isError && !sites.items.length ? <div className="py-8 text-center"><Button variant="outline" onClick={() => void sites.refetch()}>Tentar novamente</Button></div> : sites.isLoading ? (
        <Card className="p-10 grid place-items-center text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground space-y-1">
          <div>
            {published.length === 0
              ? "Você ainda não publicou nenhum site."
              : "Nenhum site corresponde ao filtro."}
          </div>
          {published.length === 0 && (
            <p className="text-xs">Publique um projeto no AI Builder para gerenciá-lo aqui.</p>
          )}
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((s) => {
            const publication = s.publication;
            if (!publication) return null;
            const pubUrl =
              (s as unknown as { publicUrl?: string | null }).publicUrl ??
              `https://${publication.slug}.mynexora.org`;
            const pubHost = pubUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
            const updated = new Date(publication.updated_at ?? s.updated_at).toLocaleDateString("pt-BR");
            const hasDomain = s.domains.length > 0;
            return (
              <Card key={s.id} className="overflow-hidden p-0">
                <div className="aspect-video w-full bg-muted/30 overflow-hidden border-b border-border/40">
                  {s.coverImageUrl ? (
                    <img
                      src={s.coverImageUrl}
                      alt={s.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-muted-foreground">
                      <Globe className="h-6 w-6 opacity-40" />
                    </div>
                  )}
                </div>
                <div className="p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{s.name}</div>
                    <div className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" /> Publicado em {updated}
                    </div>
                  </div>
                  <Badge variant="outline" className="border-emerald-500/40 text-emerald-300 gap-1">
                    <CheckCircle2 className="h-3 w-3" /> Publicado
                  </Badge>
                </div>

                <div className="rounded-lg border border-border/40 bg-muted/20 p-2.5 text-xs flex items-center gap-2">
                  <span className="font-mono truncate flex-1">{pubHost}</span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(pubUrl);
                      toast.success("URL copiada");
                    }}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <a href={pubUrl} target="_blank" rel="noopener" className="text-violet-300 hover:text-violet-200">
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>

                {hasDomain ? (
                  <div className="space-y-1.5">
                    {s.domains.map((d) => {
                      const st = STATUS_MAP[d.status] ?? STATUS_MAP.pending;
                      return (
                        <div
                          key={d.id}
                          className="flex items-center gap-2 text-xs rounded-lg border border-border/40 p-2"
                        >
                          <Globe className="h-3.5 w-3.5 text-violet-400 shrink-0" />
                          <span className="font-mono truncate flex-1">{d.domain}</span>
                          <Badge variant="outline" className={st.color}>
                            {st.label}
                          </Badge>
                          {d.status === "active" && (
                            <ShieldCheck className="h-3 w-3 text-emerald-400" />
                          )}
                          <button
                            onClick={() => setDnsFor(s.id)}
                            className="text-muted-foreground hover:text-foreground"
                            title="Configurar DNS"
                          >
                            <Settings2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleUnlink(d.id)}
                            className="text-muted-foreground hover:text-foreground"
                            title="Desvincular"
                          >
                            <RefreshCcw className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleRemove(d.id)}
                            className="text-rose-400 hover:text-rose-300"
                            title="Remover"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-[11px] text-muted-foreground">
                    Nenhum domínio personalizado conectado.
                  </div>
                )}

                <div className="flex gap-2 pt-1 flex-wrap">
                  <Button asChild size="sm" variant="outline" className="gap-1">
                    <a href={pubUrl} target="_blank" rel="noopener">
                      <ExternalLink className="h-3.5 w-3.5" /> Visualizar
                    </a>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1"
                    onClick={() => {
                      if (!isPro) {
                        toast.error("Conectar domínio próprio é exclusivo do Plano Pro.");
                        return;
                      }
                      setConnectFor({ projectId: s.id, name: s.name });
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {hasDomain ? "Adicionar/alterar" : "Conectar domínio"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="gap-1"
                    disabled={busy}
                    onClick={() => handleRepublish(s.id, publication.slug)}
                  >
                    <RefreshCcw className="h-3.5 w-3.5" /> Republicar
                  </Button>
                  {hasDomain && (
                    <Button size="sm" variant="ghost" className="gap-1" onClick={() => setDnsFor(s.id)}>
                      <Settings2 className="h-3.5 w-3.5" /> DNS
                    </Button>
                  )}
                </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ProjectLoadMore hasMore={sites.hasNextPage} loading={sites.isFetchingNextPage} failed={sites.isFetchNextPageError} onLoad={() => void sites.fetchNextPage()} />
      <Dialog open={!!connectFor} onOpenChange={(o) => !o && setConnectFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Conectar domínio · {connectFor?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <Input
              autoFocus
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="seudominio.com.br"
            />
            <p className="text-xs text-muted-foreground">
              Após adicionar, configure os registros DNS no seu provedor. SSL é ativado
              automaticamente após verificação.
            </p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConnectFor(null)}>
              Cancelar
            </Button>
            <Button onClick={handleAdd} disabled={busy || !newDomain.trim()}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Conectar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!dnsFor} onOpenChange={(o) => !o && setDnsFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Configuração de DNS</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 text-xs">
            <p className="text-muted-foreground">
              No painel do seu provedor (Registro.br, GoDaddy, Cloudflare...), adicione:
            </p>
            <div className="space-y-1 font-mono bg-muted/30 rounded p-3">
              <div>
                Tipo <span className="text-emerald-300">A</span> · Nome{" "}
                <span className="text-emerald-300">@</span> · Valor{" "}
                <span className="text-emerald-300">185.158.133.1</span>
              </div>
              <div>
                Tipo <span className="text-emerald-300">CNAME</span> · Nome{" "}
                <span className="text-emerald-300">www</span> · Valor{" "}
                <span className="text-emerald-300">nexorasaas.lovable.app</span>
              </div>
            </div>
            <p className="text-muted-foreground">
              Propagação pode levar até 72h. A verificação acontece automaticamente.
            </p>
          </div>
          <DialogFooter>
            <Button onClick={() => setDnsFor(null)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Rocket, Globe, ExternalLink, PenSquare, Plus, Loader2, CheckCircle2, Clock, Database } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { listMySites } from "@/lib/site-publish.functions";

export const Route = createFileRoute("/_authenticated/meus-sites")({
  component: MySitesPage,
  head: () => ({ meta: [{ title: "Meus Sites · Nexora" }] }),
});

const STATUS_COLOR: Record<string, string> = {
  pending: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  verifying: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  active: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  failed: "bg-rose-500/15 text-rose-300 border-rose-500/30",
};

export function MySitesPage({ onOpenProject }: { onOpenProject?: (projectId: string) => void } = {}) {
  const listFn = useServerFn(listMySites);
  const sites = useQuery({ queryKey: ["my-sites"], queryFn: () => listFn() });


  return (
    <div className="space-y-6 max-w-5xl">
      <header className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-violet-500 to-blue-500 grid place-items-center">
            <Rocket className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-semibold">Meus Sites</h1>
            <p className="text-xs text-muted-foreground">Todos os sites criados no AI Builder, com publicação e domínios.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm" className="gap-1">
            <Link to="/dominios"><Globe className="h-4 w-4" /> Domínios</Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="gap-1">
            <Link to="/banco-de-dados" search={{ projectId: undefined }}><Database className="h-4 w-4" /> Banco de dados</Link>
          </Button>
          <Button asChild size="sm" className="gap-1">
            <Link to="/ai-builder"><Plus className="h-4 w-4" /> Novo site</Link>
          </Button>
        </div>
      </header>

      {sites.isLoading ? (
        <Card className="p-10 grid place-items-center text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></Card>
      ) : !sites.data?.length ? (
        <Card className="p-10 text-center space-y-3">
          <div className="text-sm text-muted-foreground">Você ainda não criou nenhum site.</div>
          <Button asChild size="sm"><Link to="/ai-builder">Abrir AI Builder</Link></Button>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {sites.data.map((s) => {
            const pubUrl = s.publication
              ? ((s as unknown as { publicUrl?: string | null }).publicUrl ?? `https://${s.publication.slug}.mynexora.org`)
              : null;
            return (
              <Card key={s.id} className="overflow-hidden p-0 space-y-0">
                <div className="aspect-video w-full bg-muted/30 overflow-hidden">
                  {s.coverImageUrl ? (
                    <img src={s.coverImageUrl} alt={s.name} loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <div className="h-full w-full grid place-items-center text-[11px] text-muted-foreground">
                      <Rocket className="h-6 w-6 opacity-40" />
                    </div>
                  )}
                </div>
                <div className="p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{s.name}</div>
                    <div className="text-[11px] text-muted-foreground">Atualizado {new Date(s.updated_at).toLocaleDateString("pt-BR")}</div>
                  </div>
                  {s.publication ? (
                    <Badge variant="outline" className="border-emerald-500/40 text-emerald-300 gap-1"><CheckCircle2 className="h-3 w-3" />Publicado</Badge>
                  ) : s.hasVersion ? (
                    <Badge variant="outline" className="border-amber-500/40 text-amber-300 gap-1"><Clock className="h-3 w-3" />Rascunho</Badge>
                  ) : (
                    <Badge variant="outline" className="border-border/60 text-muted-foreground">Vazio</Badge>
                  )}
                </div>

                {s.publication && (
                  <div className="rounded-lg border border-border/40 bg-muted/20 p-2.5 text-xs flex items-center gap-2">
                    <Globe className="h-3.5 w-3.5 text-violet-400 shrink-0" />
                    <span className="font-mono truncate flex-1">{(pubUrl ?? "").replace(/^https?:\/\//, "")}</span>
                    <a href={pubUrl!} target="_blank" rel="noopener" className="text-violet-300 hover:text-violet-200 shrink-0">
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}

                {s.domains.length > 0 && (
                  <div className="space-y-1">
                    {s.domains.map((d) => (
                      <div key={d.id} className="flex items-center gap-2 text-xs">
                        <Globe className="h-3 w-3 text-muted-foreground" />
                        <span className="font-mono truncate flex-1">{d.domain}</span>
                        <Badge variant="outline" className={STATUS_COLOR[d.status] ?? STATUS_COLOR.pending}>{d.status}</Badge>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  {onOpenProject ? (
                    <Button size="sm" variant="outline" className="flex-1 gap-1" onClick={() => onOpenProject(s.id)}>
                      <PenSquare className="h-3.5 w-3.5" /> Entrar no projeto
                    </Button>
                  ) : (
                    <Button asChild size="sm" variant="outline" className="flex-1 gap-1">
                      <Link to="/ai-builder" search={{ project: s.id } as never} preload="intent"><PenSquare className="h-3.5 w-3.5" /> Entrar no projeto</Link>
                    </Button>
                  )}
                  <Button asChild size="sm" variant="ghost" className="gap-1">
                    <Link to="/dominios"><Globe className="h-3.5 w-3.5" /> Domínio</Link>
                  </Button>
                </div>

                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Domain Brain — seção única reutilizada pela página "Meus Domínios" e pelo Console.
 */
import { useQueryClient } from "@tanstack/react-query";
import { Activity, Globe, Star, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AsyncArea, Block, Panel, StatusPill, normalizeStatus, useRpcAction, useRpcQuery } from "../shared";
import { checkDomainHealth, listMyDomains, provisionNexoraSubdomain, updateDomainBinding } from "@/lib/project-intelligence-phase2.functions";

export function DomainBrainSection({ projectId }: { projectId?: string }) {
  const qc = useQueryClient();
  const domains = useRpcQuery<any>(["console", "domain-brain"], listMyDomains);
  const diagnose = useRpcAction<{ id: string }>(checkDomainHealth);
  const bind = useRpcAction<{ id: string; projectId?: string | null; isPrimary?: boolean }>(updateDomainBinding);
  const subdomain = useRpcAction<{ projectId: string }>(provisionNexoraSubdomain);
  const refresh = () => qc.invalidateQueries({ queryKey: ["console", "domain-brain"] });

  return (
    <div className="space-y-3">
      <AsyncArea query={domains} isEmpty={(d: any) => !d?.domains?.length} emptyLabel="Nenhum domínio gerenciado ainda.">
        {(d: any) => (
          <div className="space-y-3">
            <div className="space-y-2">
              {d.domains.map((dom: any) => (
                <Block key={dom.id} title={dom.domain} right={<StatusPill status={normalizeStatus(dom.status)} label={dom.status} />}>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {dom.is_primary ?? dom.isPrimary ? (
                      <span className="text-amber-300">principal</span>
                    ) : (
                      <span className="text-muted-foreground">secundário</span>
                    )}
                    <span className="text-muted-foreground">·</span>
                    <span className="text-muted-foreground">{dom.kind ?? dom.type ?? "custom"}</span>
                    {(dom.dns ?? dom.dns_status) && <span className="text-muted-foreground">· DNS {dom.dns ?? dom.dns_status}</span>}
                    {(dom.ssl ?? dom.ssl_status) && <span className="text-muted-foreground">· SSL {dom.ssl ?? dom.ssl_status}</span>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" className="gap-1" disabled={diagnose.isPending} onClick={() => diagnose.mutate({ id: dom.id })}>
                      <Activity className="h-3.5 w-3.5" /> Diagnosticar
                    </Button>
                    {projectId && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1"
                        disabled={bind.isPending}
                        onClick={() => bind.mutate({ id: dom.id, projectId }, { onSuccess: () => { toast.success("Domínio vinculado ao projeto"); refresh(); }, onError: (e) => toast.error(e.message) })}
                      >
                        <Globe className="h-3.5 w-3.5" /> Vincular a este projeto
                      </Button>
                    )}
                    {!(dom.is_primary ?? dom.isPrimary) && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1"
                        disabled={bind.isPending}
                        onClick={() => bind.mutate({ id: dom.id, isPrimary: true }, { onSuccess: () => { toast.success("Definido como principal"); refresh(); }, onError: (e) => toast.error(e.message) })}
                      >
                        <Star className="h-3.5 w-3.5" /> Tornar principal
                      </Button>
                    )}
                  </div>
                </Block>
              ))}
            </div>

            {(diagnose.data || diagnose.isPending || diagnose.error) && (
              <Block title="Diagnóstico">
                {diagnose.error ? (
                  <div className="text-xs text-rose-300">{(diagnose.error as Error).message}</div>
                ) : diagnose.isPending ? (
                  <div className="text-xs text-muted-foreground">Consultando DNS e SSL…</div>
                ) : (
                  <div className="text-xs text-muted-foreground">
                    {(diagnose.data as any)?.status ?? "Diagnóstico concluído"}
                    {(diagnose.data as any)?.message && <span className="ml-2">· {(diagnose.data as any).message}</span>}
                  </div>
                )}
              </Block>
            )}

            <Block title="Eventos de domínio">
              {d.events?.length ? (
                <ul className="space-y-1 text-xs">
                  {d.events.slice(0, 10).map((e: any, i: number) => (
                    <li key={i} className="flex justify-between gap-2 border-b border-border/40 pb-1">
                      <span className="truncate">{e.event ?? e.type}</span>
                      <span className="text-muted-foreground shrink-0">{e.created_at ? new Date(e.created_at).toLocaleString("pt-BR") : ""}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">Nenhum evento registrado.</p>
              )}
            </Block>
          </div>
        )}
      </AsyncArea>

      {projectId && (
        <Block title="Subdomínio Nexora">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="gap-1"
              disabled={subdomain.isPending}
              onClick={() => subdomain.mutate({ projectId }, { onSuccess: () => { toast.success("Subdomínio garantido"); refresh(); }, onError: (e) => toast.error(e.message) })}
            >
              <Wand2 className="h-3.5 w-3.5" /> Provisionar subdomínio deste projeto
            </Button>
            {subdomain.data ? <div className="text-xs text-muted-foreground">{(subdomain.data as any).domain ?? "ok"}</div> : null}
          </div>
        </Block>
      )}
    </div>
  );
}

export default function DomainsPanel({ projectId }: { projectId: string }) {
  return (
    <Panel title="Domínios" description="Domínios, DNS, SSL e status vinculados ao projeto.">
      <DomainBrainSection projectId={projectId} />
    </Panel>
  );
}

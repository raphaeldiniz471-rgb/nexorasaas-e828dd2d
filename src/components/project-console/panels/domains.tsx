/**
 * Domain Brain — seção única reutilizada pela página "Meus Domínios" e pelo Console.
 * Não cria uma segunda central: consome custom_domains via as RPCs existentes.
 */
import { useQueryClient } from "@tanstack/react-query";
import { Activity, Globe, Star, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AsyncArea, Block, DataView, Panel, RawDetails, StatusPill, normalizeStatus, useRpcAction, useRpcQuery } from "../shared";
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
                  <div className="text-xs">
                    <DataView value={{
                      projeto: dom.project_id ?? dom.projectId ?? null,
                      principal: dom.is_primary ?? dom.isPrimary ?? false,
                      tipo: dom.kind ?? dom.type ?? "custom",
                      dns: dom.dns ?? dom.dns_status ?? null,
                      ssl: dom.ssl ?? dom.ssl_status ?? null,
                      redirect: dom.redirect_to ?? null,
                    }} />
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
              <Block title="Diagnóstico (DNS · SSL · health)">
                {diagnose.error ? (
                  <div className="text-xs text-rose-300">{(diagnose.error as Error).message}</div>
                ) : diagnose.isPending ? (
                  <div className="text-xs text-muted-foreground">Consultando DNS e SSL…</div>
                ) : (
                  <div className="text-xs"><DataView value={diagnose.data} /></div>
                )}
              </Block>
            )}

            <Block title="Eventos de domínio">
              {d.events?.length ? (
                <ul className="space-y-1 text-xs">
                  {d.events.slice(0, 15).map((e: any, i: number) => (
                    <li key={i} className="flex justify-between gap-2 border-b border-border/40 pb-1">
                      <span className="truncate">{e.event ?? e.type} · {e.domain ?? ""}</span>
                      <span className="text-muted-foreground shrink-0">{e.created_at ? new Date(e.created_at).toLocaleString() : ""}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">Nenhum evento registrado.</p>
              )}
            </Block>

            <RawDetails value={d} />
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
            {subdomain.data ? <div className="text-xs"><DataView value={subdomain.data} /></div> : null}
          </div>
        </Block>
      )}
    </div>
  );
}

export default function DomainsPanel({ projectId }: { projectId: string }) {
  return (
    <Panel title="Domínios" description="Mesma central de domínios da Nexora, agora com DNS, SSL, health, diagnóstico e eventos do Domain Brain.">
      <DomainBrainSection projectId={projectId} />
    </Panel>
  );
}

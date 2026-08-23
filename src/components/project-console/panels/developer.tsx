import { AsyncArea, Block, DataView, Panel, RawDetails, StatusPill, normalizeStatus, useRpcQuery } from "../shared";
import { externalApiArchitecture } from "@/lib/project-intelligence-phase3.functions";
import { getProjectBrainRegistry } from "@/lib/project-intelligence-phase2.functions";

export default function DeveloperPanel({ projectId }: { projectId: string }) {
  const api = useRpcQuery<any>(["console", projectId, "external-api"], externalApiArchitecture, undefined);
  const registry = useRpcQuery<any>(["console", "registry"], getProjectBrainRegistry, undefined);

  return (
    <Panel title="Developer" description="API pública, MCP, chaves e o registro real dos blocos do Criador de Projetos.">
      <Block title="Arquitetura externa (API / MCP)">
        <AsyncArea query={api}>
          {(d: any) => (
            <div className="space-y-2 text-xs">
              <div className="flex flex-wrap gap-2">
                <StatusPill status={normalizeStatus(d.publicApi?.status ?? (d.publicApi?.enabled ? "pass" : "not_measured"))} label="API pública" />
                <StatusPill status={normalizeStatus(d.mcp?.status ?? (d.mcp?.enabled ? "pass" : "not_measured"))} label="MCP" />
                <StatusPill status={normalizeStatus(d.keys?.length ? "pass" : "not_measured")} label={`${d.keys?.length ?? 0} chaves`} />
              </div>
              <DataView value={d} />
            </div>
          )}
        </AsyncArea>
      </Block>

      <Block title="Registro de blocos">
        <AsyncArea query={registry}>
          {(d: any) => {
            const blocks: any[] = Array.isArray(d) ? d : (d.blocks ?? d.entries ?? []);
            return (
              <div className="space-y-2">
                <div className="text-xs text-muted-foreground">{blocks.length} blocos registrados{d?.version ? ` · ${d.version}` : ""}</div>
                <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
                  {blocks.map((b: any, i: number) => (
                    <div key={b.id ?? i} className="flex items-center justify-between gap-2 rounded-md border border-border/50 p-2 text-[11px]">
                      <span className="truncate">{b.id ?? i + 1}. {b.name ?? b.title ?? b.module}</span>
                      <StatusPill status={normalizeStatus(b.status ?? "pass")} />
                    </div>
                  ))}
                </div>
                <RawDetails value={d} />
              </div>
            );
          }}
        </AsyncArea>
      </Block>
    </Panel>
  );
}

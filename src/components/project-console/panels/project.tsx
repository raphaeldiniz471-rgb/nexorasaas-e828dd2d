import { AsyncArea, Block, Panel, StatusPill, useRpcQuery } from "../shared";
import { analyzeProjectBrains, getArchitectureMap } from "@/lib/project-intelligence.functions";

const LABELS: Record<string, string> = {
  design: "Design",
  ux: "UX",
  component: "Componentes",
  frontend: "Frontend",
  backend: "Backend",
  database: "Banco de dados",
  auth: "Autenticação",
  api: "APIs",
  integration: "Integrações",
};

export default function ProjectPanel({ projectId }: { projectId: string }) {
  const arch = useRpcQuery<any>(["console", projectId, "architecture"], getArchitectureMap, { projectId });
  const brains = useRpcQuery<any>(["console", projectId, "brains"], analyzeProjectBrains, { projectId });

  return (
    <Panel title="Projeto" description="Escopo, arquitetura e status dos motores de domínio.">
      <Block title="Mapa de arquitetura">
        <AsyncArea query={arch}>
          {(d: any) => {
            const data = d?.data ?? d;
            const summary = Array.isArray(data?.pages) ? `${data.pages.length} página(s)` : null;
            return (
              <div className="space-y-2 text-xs">
                {data?.intent && <div className="font-medium">Intenção: {data.intent}</div>}
                {summary && <div className="text-muted-foreground">{summary}</div>}
                {data?.description && <p className="text-muted-foreground line-clamp-3">{data.description}</p>}
                {!data?.intent && !summary && !data?.description && <p className="text-muted-foreground">Mapa resumido indisponível.</p>}
              </div>
            );
          }}
        </AsyncArea>
      </Block>

      <AsyncArea query={brains}>
        {(d: any) => (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {Object.entries(d).map(([key, value]: [string, any]) => (
              <Block
                key={key}
                title={LABELS[key] ?? key}
                right={<StatusPill status={value?.ok ? "pass" : value?.findings?.length ? "warning" : "not_measured"} />}
              >
                <div className="text-xs text-muted-foreground line-clamp-2">
                  {value?.summary ?? (value?.data ? "Dados técnicos disponíveis" : "Sem resumo")}
                </div>
                {!!value?.findings?.length && (
                  <div className="text-[11px] text-amber-300 space-y-0.5">
                    {value.findings.slice(0, 2).map((f: any, i: number) => (
                      <div key={i}>• {typeof f === "string" ? f : f.message ?? "Observação"}</div>
                    ))}
                  </div>
                )}
              </Block>
            ))}
          </div>
        )}
      </AsyncArea>
    </Panel>
  );
}

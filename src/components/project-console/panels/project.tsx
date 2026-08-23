import { AsyncArea, Block, DataView, Panel, RawDetails, StatusPill, useRpcQuery } from "../shared";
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
    <Panel title="Projeto" description="Arquitetura, páginas, componentes, banco, APIs e integrações — lidos dos motores de domínio.">
      <Block title="Mapa de arquitetura">
        <AsyncArea query={arch}>{(d: any) => <DataView value={d?.data ?? d} />}</AsyncArea>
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
                <div className="text-xs">
                  <DataView value={value?.data ?? value} />
                </div>
                {!!value?.findings?.length && (
                  <div className="text-[11px] text-amber-300 space-y-0.5">
                    {value.findings.slice(0, 4).map((f: any, i: number) => (
                      <div key={i}>• {typeof f === "string" ? f : f.message ?? JSON.stringify(f)}</div>
                    ))}
                  </div>
                )}
              </Block>
            ))}
            <div className="md:col-span-2 xl:col-span-3"><RawDetails value={d} /></div>
          </div>
        )}
      </AsyncArea>
    </Panel>
  );
}

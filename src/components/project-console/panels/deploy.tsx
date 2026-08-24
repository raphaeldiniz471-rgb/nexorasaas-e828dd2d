import { Rocket, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActionResult, AsyncArea, Block, Panel, StatusPill, normalizeStatus, useRpcAction, useRpcQuery } from "../shared";
import { getProjectEnvironments, planProjectDeployment, verifyProjectDeployment } from "@/lib/project-intelligence-phase2.functions";

const TARGETS = ["development", "preview", "production"] as const;
const TARGET_LABEL: Record<string, string> = { development: "Desenvolvimento", preview: "Preview", production: "Produção" };

export default function DeployPanel({ projectId }: { projectId: string }) {
  const envs = useRpcQuery<any>(["console", projectId, "environments"], getProjectEnvironments, { projectId });
  const plan = useRpcAction<{ projectId: string; target: (typeof TARGETS)[number] }>(planProjectDeployment);
  const verify = useRpcAction<{ projectId: string }>(verifyProjectDeployment);

  return (
    <Panel title="Publicação" description="Ambientes, deploy e verificação pós-publicação.">
      <AsyncArea query={envs}>
        {(d: any) => {
          const list: any[] = Array.isArray(d) ? d : (d?.environments ?? Object.values(d ?? {}));
          return (
            <div className="grid gap-3 md:grid-cols-3">
              {list.map((e: any, i: number) => (
                <Block
                  key={e?.name ?? i}
                  title={TARGET_LABEL[String(e?.name ?? TARGETS[i] ?? "ambiente")] ?? String(e?.name ?? TARGETS[i] ?? "ambiente").toUpperCase()}
                  right={<StatusPill status={normalizeStatus(e?.status, e?.measured !== false)} label={e?.status ?? undefined} />}
                >
                  <div className="text-xs text-muted-foreground">
                    {e?.url ? <a href={e.url} target="_blank" rel="noreferrer" className="underline">{e.url}</a> : "Sem URL disponível"}
                  </div>
                </Block>
              ))}
            </div>
          );
        }}
      </AsyncArea>

      <Block
        title="Plano de deploy"
        right={
          <div className="flex flex-wrap gap-2">
            {TARGETS.map((t) => (
              <Button key={t} size="sm" variant="outline" className="gap-1" disabled={plan.isPending} onClick={() => plan.mutate({ projectId, target: t })}>
                <Rocket className="h-3.5 w-3.5" /> {TARGET_LABEL[t]}
              </Button>
            ))}
          </div>
        }
      >
        <ActionResult mutation={plan}>
          {(d: any) => (
            <div className="space-y-2 text-xs">
              <StatusPill status={normalizeStatus(d?.status ?? (d?.ok ? "pass" : "warning"))} label={d?.status ?? undefined} />
              {d?.message && <p className="text-muted-foreground">{d.message}</p>}
            </div>
          )}
        </ActionResult>
      </Block>

      <Block
        title="Verificação pós-deploy"
        right={
          <Button size="sm" variant="outline" className="gap-1" disabled={verify.isPending} onClick={() => verify.mutate({ projectId })}>
            <ShieldCheck className="h-3.5 w-3.5" /> Verificar produção
          </Button>
        }
      >
        <ActionResult mutation={verify}>
          {(d: any) => (
            <div className="space-y-2 text-xs">
              <StatusPill status={normalizeStatus(d?.status ?? d?.availability, d?.measured !== false)} label={d?.status ?? d?.availability} />
              {d?.message && <p className="text-muted-foreground">{d.message}</p>}
            </div>
          )}
        </ActionResult>
      </Block>
    </Panel>
  );
}

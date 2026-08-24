import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActionResult, Block, Panel, StatusPill, normalizeStatus, useRpcAction } from "../shared";
import {
  auditProjectExperience,
  runProjectQualityGate,
  runProjectSecurityGate,
  runProjectTestSuite,
} from "@/lib/project-intelligence-phase2.functions";

function AuditCard({ label, audit }: { label: string; audit: any }) {
  const measured = audit?.measured !== false;
  const status = !measured ? "not_measured" : audit?.ok ? "pass" : (audit?.score ?? 0) >= 60 ? "warning" : "fail";
  return (
    <Block title={label} right={<StatusPill status={status as any} />}>
      <div className="text-xs text-muted-foreground">
        {audit?.summary ?? (measured ? "Auditoria concluída" : "Ainda não medido")}
      </div>
    </Block>
  );
}

export default function QualityPanel({ projectId }: { projectId: string }) {
  const tests = useRpcAction<{ projectId: string }>(runProjectTestSuite);
  const security = useRpcAction<{ projectId: string }>(runProjectSecurityGate);
  const gate = useRpcAction<{ projectId: string }>(runProjectQualityGate);
  const experience = useRpcAction<{ projectId: string }>(auditProjectExperience);

  return (
    <Panel
      title="Qualidade"
      description="Auditorias reais de testes, segurança, quality gate e experiência."
      actions={
        <Button
          size="sm"
          className="gap-1"
          disabled={tests.isPending || security.isPending || gate.isPending || experience.isPending}
          onClick={() => {
            tests.mutate({ projectId });
            security.mutate({ projectId });
            gate.mutate({ projectId });
            experience.mutate({ projectId });
          }}
        >
          <Play className="h-3.5 w-3.5" /> Rodar todas
        </Button>
      }
    >
      <Block
        title="Testes + regressão"
        right={<Button size="sm" variant="outline" disabled={tests.isPending} onClick={() => tests.mutate({ projectId })}>Executar</Button>}
      >
        <ActionResult mutation={tests}>
          {(d: any) => (
            <div className="space-y-2 text-xs">
              <div className="flex flex-wrap gap-2">
                <StatusPill status={d.run?.failed === 0 ? "pass" : "fail"} label={`${d.run?.passed ?? 0}/${d.run?.total ?? 0} testes`} />
                <StatusPill status={d.regression?.detected ? "fail" : "pass"} label={d.regression?.detected ? "REGRESSÃO" : "SEM REGRESSÃO"} />
              </div>
            </div>
          )}
        </ActionResult>
      </Block>

      <Block
        title="Segurança"
        right={<Button size="sm" variant="outline" disabled={security.isPending} onClick={() => security.mutate({ projectId })}>Executar</Button>}
      >
        <ActionResult mutation={security}>
          {(d: any) => (
            <div className="space-y-2 text-xs">
              <StatusPill status={normalizeStatus(d.gate?.status ?? (d.gate?.ok ? "pass" : "fail"))} label={String(d.gate?.status ?? "")} />
              {d.gate?.message && <p className="text-muted-foreground">{d.gate.message}</p>}
            </div>
          )}
        </ActionResult>
      </Block>

      <Block
        title="Quality Gate"
        right={<Button size="sm" variant="outline" disabled={gate.isPending} onClick={() => gate.mutate({ projectId })}>Executar</Button>}
      >
        <ActionResult mutation={gate}>
          {(d: any) => (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <StatusPill status={d.status === "APPROVED" ? "pass" : "fail"} label={d.status === "APPROVED" ? "APROVADO" : "REPROVADO"} />
                <span className="text-muted-foreground">score: {d.score ?? "—"}</span>
              </div>
              <div className="space-y-1.5">
                {d.stages?.map((s: any) => (
                  <div key={s.stage} className="flex items-start justify-between gap-2 rounded-md border border-border/50 p-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium">{s.stage}</div>
                      <div className="text-muted-foreground break-words">{s.detail}</div>
                    </div>
                    <StatusPill status={s.status === "skipped" ? "not_measured" : normalizeStatus(s.status)} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </ActionResult>
      </Block>

      <Block
        title="Responsivo · Performance · SEO · Acessibilidade"
        right={<Button size="sm" variant="outline" disabled={experience.isPending} onClick={() => experience.mutate({ projectId })}>Executar</Button>}
      >
        <ActionResult mutation={experience}>
          {(d: any) => (
            <div className="grid gap-3 md:grid-cols-2">
              <AuditCard label="Responsivo" audit={d.responsive} />
              <AuditCard label="Performance" audit={d.performance} />
              <AuditCard label="SEO" audit={d.seo} />
              <AuditCard label="Acessibilidade" audit={d.accessibility} />
            </div>
          )}
        </ActionResult>
      </Block>
    </Panel>
  );
}

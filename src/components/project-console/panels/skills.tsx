/**
 * NEXORA — HABILIDADES: importação validada (sem execução automática),
 * permissões granulares e quarentena.
 */
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Puzzle, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AsyncArea, Block, EmptyState, Panel, Panel as _P, StatusPill, useRpcAction, useRpcQuery } from "../shared";
import { importSkill, listSkills, setSkillStatus } from "@/lib/project-ecosystem.functions";

type Skill = {
  id: string;
  name: string;
  description: string | null;
  source: string;
  source_url: string | null;
  version: string;
  permissions: string[];
  status: string;
  validation: { risky?: string[]; sandboxExecuted?: boolean } | null;
  created_at: string;
};

export default function SkillsPanel({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const q = useRpcQuery<{ skills: Skill[] }>(["console", projectId, "skills"], listSkills);
  const imp = useRpcAction<{ name: string; sourceUrl: string; projectId: string }, any>(importSkill);
  const toggle = useRpcAction<{ skillId: string; status: "ACTIVE" | "DISABLED" }, any>(setSkillStatus);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");

  const refresh = () => void qc.invalidateQueries({ queryKey: ["console", projectId, "skills"] });

  return (
    <Panel
      title="Treinar o IA Builder"
      description="Instale habilidades do GitHub: cada habilidade ativa passa a orientar como o IA Builder gera e edita este projeto."
    >
      <div className="space-y-3">
        <Block title="Instalar habilidade do GitHub" right={<Puzzle className="h-4 w-4 text-muted-foreground" />}>
          <div className="flex flex-wrap gap-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="nome da habilidade" className="h-9 max-w-[180px] text-xs" />
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="URL do manifesto no GitHub" className="h-9 max-w-sm text-xs" />
            <Button
              size="sm"
              disabled={name.length < 2 || !url.startsWith("http") || imp.isPending}
              onClick={async () => {
                const r = await imp.mutateAsync({ name, sourceUrl: url, projectId });
                if (!r?.ok) toast.error(`Importação recusada: ${r?.reason ?? "erro"}`);
                else if (r.status === "QUARANTINED") toast.warning(`Habilidade em quarentena: ${(r.risky ?? []).join(", ")}`);
                else toast.success("Habilidade validada");
                refresh();
              }}
            >
              Importar e validar
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Fluxo real: origem → download → análise estática → permissões → quarentena ou validação. A execução do código
            externo permanece bloqueada até existir um sandbox aprovado.
          </p>
        </Block>

        <AsyncArea query={q} isEmpty={(d) => !d.skills.length} emptyLabel="Nenhuma habilidade importada.">
          {(d) => (
            <div className="space-y-2">
              {d.skills.map((s) => (
                <Block key={s.id} title={`${s.name} · v${s.version}`} right={<StatusPill status={s.status === "ACTIVE" ? "pass" : s.status === "QUARANTINED" ? "fail" : "warning"} label={s.status} />}>
                  <div className="space-y-2 text-xs">
                    {s.description && <p className="text-muted-foreground">{s.description}</p>}
                    <div className="flex flex-wrap gap-1">
                      {s.permissions.length ? (
                        s.permissions.map((p) => <Badge key={p} variant="outline" className="text-[10px]">{p}</Badge>)
                      ) : (
                        <span className="text-muted-foreground">nenhuma permissão concedida</span>
                      )}
                    </div>
                    {s.validation?.risky?.length ? (
                      <div className="flex items-start gap-2 rounded border border-rose-500/30 bg-rose-500/5 p-2 text-rose-300">
                        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>Riscos detectados: {s.validation.risky.join(", ")}</span>
                      </div>
                    ) : null}
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={toggle.isPending || s.status === "QUARANTINED"}
                        onClick={async () => {
                          const r = await toggle.mutateAsync({ skillId: s.id, status: s.status === "ACTIVE" ? "DISABLED" : "ACTIVE" });
                          if (!r?.ok) toast.error(`Não foi possível alterar: ${r?.reason}`);
                          refresh();
                        }}
                      >
                        {s.status === "ACTIVE" ? "Desativar" : "Ativar"}
                      </Button>
                      {s.source_url && (
                        <a className="text-[11px] text-muted-foreground underline" href={s.source_url} target="_blank" rel="noreferrer">
                          origem
                        </a>
                      )}
                    </div>
                  </div>
                </Block>
              ))}
            </div>
          )}
        </AsyncArea>

        {q.data && !q.data.skills.length && <EmptyState>Importe uma habilidade para começar.</EmptyState>}
      </div>
    </Panel>
  );
}

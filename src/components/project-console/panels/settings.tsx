/**
 * NEXORA — CONFIGURAÇÕES DO PROJETO: perfil, proprietário, workspace,
 * publicação, uso/créditos, integridade e transferência de propriedade.
 */
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ShieldCheck, UserCheck, Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { AsyncArea, Block, Metric, Panel, StatusPill, useRpcAction, useRpcQuery } from "../shared";
import {
  getProjectEcosystem,
  lookupTransferTarget,
  transferProjectOwnership,
  updateProjectSettings,
} from "@/lib/project-ecosystem.functions";

type Eco = {
  project: { id: string; name: string; created_at: string; updated_at: string; status: string | null; category: string | null; published_version_number: number | null };
  settings: { auto_publish: boolean; seo: Record<string, unknown>; preferences?: Record<string, unknown> | null };
  integrity: { ok: boolean; issues: { code: string; detail: string }[] };
  owner: { userId: string; email: string | null; name: string | null; plan: string };
  workspace: { id: string; name: string; slug: string } | null;
  commands: { total: number; completed: number; failed: number; changed: number; creditsUsed: number };
  credits: { spentOnProject: number };
};

export default function SettingsPanel({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const q = useRpcQuery<Eco>(["console", projectId, "ecosystem"], getProjectEcosystem, { projectId });
  const save = useRpcAction<{ projectId: string; autoPublish?: boolean; preferences?: Record<string, unknown> }, any>(
    updateProjectSettings,
  );
  const lookup = useRpcAction<{ projectId: string; email: string }, any>(lookupTransferTarget);
  const transfer = useRpcAction<{ projectId: string; email: string; confirmProjectName: string }, any>(transferProjectOwnership);
  const [email, setEmail] = useState("");
  const [confirmName, setConfirmName] = useState("");

  const refresh = () => void qc.invalidateQueries({ queryKey: ["console", projectId] });

  return (
    <Panel title="Configurações" description="Estado real do projeto, propriedade, workspace, publicação e uso.">
      <AsyncArea query={q}>
        {(d) => (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-4">
              <Metric label="Comandos" value={d.commands.total} hint={`${d.commands.changed} alteraram o projeto`} />
              <Metric label="Concluídos" value={d.commands.completed} hint={`${d.commands.failed} falharam`} />
              <Metric label="Créditos no projeto" value={d.credits.spentOnProject} />
              <Metric label="Plano" value={d.owner.plan} />
            </div>

            <Block title="Perfil e proprietário" right={<UserCheck className="h-4 w-4 text-muted-foreground" />}>
              <dl className="grid gap-1.5 text-xs sm:grid-cols-2">
                <div><dt className="text-muted-foreground">Nome</dt><dd>{d.owner.name ?? "—"}</dd></div>
                <div><dt className="text-muted-foreground">E-mail</dt><dd>{d.owner.email ?? "—"}</dd></div>
                <div><dt className="text-muted-foreground">Conta</dt><dd className="font-mono">{d.owner.userId.slice(0, 8)}…</dd></div>
                <div><dt className="text-muted-foreground">Workspace</dt><dd>{d.workspace?.name ?? "workspace pessoal"}</dd></div>
              </dl>
            </Block>

            <Block title="Publicação" right={<Rocket className="h-4 w-4 text-muted-foreground" />}>
              <div className="flex items-start justify-between gap-3">
                <div className="text-xs">
                  <div className="font-medium">Publicar automaticamente depois de cada alteração</div>
                  <p className="text-muted-foreground">
                    Desligado: a alteração fica em rascunho até você publicar. Versão publicada:{" "}
                    {d.project.published_version_number ? `v${d.project.published_version_number}` : "nenhuma"}.
                  </p>
                </div>
                <Switch
                  checked={Boolean(d.settings.auto_publish)}
                  disabled={save.isPending}
                  onCheckedChange={async (v) => {
                    await save.mutateAsync({ projectId, autoPublish: v });
                    toast.success(v ? "Publicação automática ativada" : "Publicação automática desativada");
                    refresh();
                  }}
                />
              </div>
            </Block>

            {(() => {
              const plan = String(d.owner.plan ?? "free").toLowerCase();
              const isPro = plan !== "free" && plan !== "trial";
              const prefs = (d.settings.preferences ?? {}) as Record<string, unknown>;
              const hidden = Boolean(prefs.hide_nexora_watermark) && isPro;
              return (
                <Block
                  title="Marca d'água da Nexora"
                  right={
                    isPro ? (
                      <Badge variant="outline" className="border-emerald-500/30 text-emerald-400">Pro</Badge>
                    ) : (
                      <Badge variant="outline" className="text-muted-foreground">exclusivo Pro</Badge>
                    )
                  }
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-xs">
                      <div className="font-medium">Remover a marca d'água da Nexora do projeto publicado</div>
                      <p className="text-muted-foreground">
                        {isPro
                          ? "Ao ativar, o selo “Feito com Nexora” deixa de aparecer nas páginas publicadas."
                          : "Disponível nos planos Pro. No plano atual a marca d'água continua visível."}
                      </p>
                    </div>
                    <Switch
                      checked={hidden}
                      disabled={!isPro || save.isPending}
                      onCheckedChange={async (v) => {
                        if (!isPro) {
                          toast.error("Recurso exclusivo do plano Pro.");
                          return;
                        }
                        await save.mutateAsync({
                          projectId,
                          preferences: { ...prefs, hide_nexora_watermark: v },
                        });
                        toast.success(v ? "Marca d'água removida" : "Marca d'água reativada");
                        refresh();
                      }}
                    />
                  </div>
                </Block>
              );
            })()}

            <Block

              title="Integridade"
              right={<StatusPill status={d.integrity.ok ? "pass" : "fail"} label={d.integrity.ok ? "coerente" : "divergente"} />}
            >
              {d.integrity.ok ? (
                <p className="text-xs text-muted-foreground">Banco, arquivos, build e publicação estão coerentes.</p>
              ) : (
                <ul className="space-y-1 text-xs">
                  {d.integrity.issues.map((i) => (
                    <li key={i.code} className="rounded border border-amber-500/30 bg-amber-500/5 p-2">
                      <span className="font-medium">{i.code}</span> — {i.detail}
                    </li>
                  ))}
                </ul>
              )}
            </Block>

            <Block title="Transferência de propriedade" right={<ShieldCheck className="h-4 w-4 text-muted-foreground" />}>
              <p className="text-xs text-muted-foreground">
                O projeto só muda de dono numa única transação validada. Se qualquer etapa falhar, nada é alterado.
              </p>
              <div className="flex flex-wrap gap-2">
                <Input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e-mail da conta Nexora de destino"
                  className="h-9 max-w-xs text-xs"
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!email.includes("@") || lookup.isPending}
                  onClick={() => lookup.mutate({ projectId, email })}
                >
                  Validar conta
                </Button>
              </div>

              {lookup.data && (
                <div className="rounded-md border border-border/50 p-2 text-xs">
                  {lookup.data.found ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="border-emerald-500/30 text-emerald-400">conta encontrada</Badge>
                        <span>{lookup.data.name}</span>
                        <span className="text-muted-foreground">{lookup.data.email}</span>
                      </div>
                      <div className="text-muted-foreground">
                        workspace de destino: {lookup.data.organization_name ?? "workspace pessoal do destinatário"}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Input
                          value={confirmName}
                          onChange={(e) => setConfirmName(e.target.value)}
                          placeholder={`digite "${d.project.name}" para confirmar`}
                          className="h-9 max-w-xs text-xs"
                        />
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={confirmName.trim() !== d.project.name.trim() || transfer.isPending}
                          onClick={async () => {
                            const r = await transfer.mutateAsync({ projectId, email, confirmProjectName: confirmName });
                            if (r?.ok) {
                              toast.success("Projeto transferido com segurança");
                            } else {
                              toast.error(`Transferência não realizada: ${r?.reason ?? "erro desconhecido"}`);
                            }
                            refresh();
                          }}
                        >
                          Transferir projeto
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <span className="text-rose-400">Conta Nexora não encontrada. Nada foi alterado.</span>
                  )}
                </div>
              )}
            </Block>
          </div>
        )}
      </AsyncArea>
    </Panel>
  );
}

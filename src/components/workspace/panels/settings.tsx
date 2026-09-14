import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Block, EmptyState, Metric, Panel } from "@/components/project-console/shared";
import { archiveWorkspace, deleteWorkspace, transferWorkspace, updateWorkspace } from "@/lib/workspace/workspace.functions";
import { useWorkspace } from "@/lib/workspace/context";

export default function WorkspaceSettingsPanel({ workspaceId }: { workspaceId: string }) {
  const { active, allows, refresh, workspaces, select } = useWorkspace();
  const update = useServerFn(updateWorkspace);
  const archive = useServerFn(archiveWorkspace);
  const remove = useServerFn(deleteWorkspace);
  const transfer = useServerFn(transferWorkspace);

  const [form, setForm] = useState({ name: "", prefix: "", description: "", timezone: "", locale: "" });
  const [confirmName, setConfirmName] = useState("");
  const [transferTo, setTransferTo] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!active) return;
    setForm({
      name: active.name, prefix: active.prefix, description: active.description ?? "",
      timezone: active.timezone, locale: active.locale,
    });
  }, [active]);

  const canUpdate = allows("workspace.update");
  const canDelete = allows("workspace.delete");
  const canTransfer = allows("workspace.transfer");

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try {
      await fn();
      await refresh();
      toast.success(ok);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível concluir.");
    } finally {
      setBusy(false);
    }
  }

  if (!active) return <EmptyState>Selecione um workspace para ver as configurações.</EmptyState>;

  return (
    <Panel title="Configurações do workspace" description="Identidade, idioma, propriedade e ações delicadas.">
      <div className="grid gap-3 lg:grid-cols-2">
        <Block title="Identidade">
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Nome</label>
              <Input value={form.name} disabled={!canUpdate} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Prefixo</label>
              <Input value={form.prefix} maxLength={6} disabled={!canUpdate} onChange={(e) => setForm((f) => ({ ...f, prefix: e.target.value.toUpperCase() }))} />
              <p className="text-[11px] text-muted-foreground">2 a 6 letras ou números — aparece no seletor de workspace.</p>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Descrição</label>
              <Textarea value={form.description} rows={3} disabled={!canUpdate} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Idioma</label>
                <Input value={form.locale} disabled={!canUpdate} onChange={(e) => setForm((f) => ({ ...f, locale: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Fuso horário</label>
                <Input value={form.timezone} disabled={!canUpdate} onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))} />
              </div>
            </div>
            {canUpdate ? (
              <Button
                disabled={busy}
                onClick={() => run(() => update({
                  data: {
                    workspaceId, name: form.name, prefix: form.prefix,
                    description: form.description, locale: form.locale, timezone: form.timezone,
                  },
                }), "Configurações salvas.")}
              >
                {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Salvar
              </Button>
            ) : (
              <p className="text-[11px] text-muted-foreground">Sua função atual permite apenas visualizar.</p>
            )}
          </div>
        </Block>

        <div className="space-y-3">
          <Block title="Assinatura e créditos">
            <div className="grid gap-3 sm:grid-cols-2">
              <Metric label="Workspaces" value={workspaces.length} />
              <Metric label="Sua função" value={active.role} />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm"><Link to="/planos">Ver planos</Link></Button>
              <Button asChild variant="outline" size="sm"><Link to="/creditos">Comprar créditos</Link></Button>
            </div>
          </Block>

          {canTransfer && (
            <Block title="Transferir propriedade">
              <p className="text-xs text-muted-foreground">
                A pessoa precisa já ser membro deste workspace. Você passa a ser administrador.
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input value={transferTo} onChange={(e) => setTransferTo(e.target.value)} placeholder="ID da pessoa (membro)" className="sm:flex-1" />
                <Button
                  variant="outline"
                  disabled={busy || !transferTo.trim()}
                  onClick={() => {
                    if (!window.confirm("Transferir a propriedade deste workspace?")) return;
                    void run(() => transfer({ data: { workspaceId, toUserId: transferTo.trim() } }), "Propriedade transferida.");
                  }}
                >
                  Transferir
                </Button>
              </div>
            </Block>
          )}

          {canUpdate && (
            <Block title="Arquivar">
              <p className="text-xs text-muted-foreground">
                Arquivar mantém tudo salvo e apenas tira o workspace do dia a dia.
              </p>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => run(() => archive({ data: { workspaceId, archived: active.status === "active" } }), active.status === "active" ? "Workspace arquivado." : "Workspace reativado.")}
              >
                {active.status === "active" ? "Arquivar workspace" : "Reativar workspace"}
              </Button>
            </Block>
          )}

          {canDelete && (
            <Block title="Excluir workspace" className="border-destructive/40">
              <div className="flex items-start gap-2 text-xs text-muted-foreground">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                <span>Só é possível excluir um workspace sem projetos ativos. Esta ação não pode ser desfeita.</span>
              </div>
              <Input value={confirmName} onChange={(e) => setConfirmName(e.target.value)} placeholder={`Digite “${active.name}” para confirmar`} />
              <Button
                variant="destructive"
                disabled={busy || confirmName !== active.name}
                onClick={() => run(async () => {
                  await remove({ data: { workspaceId, confirmName } });
                  const next = workspaces.find((w) => w.id !== workspaceId);
                  if (next) select(next.id);
                }, "Workspace excluído.")}
              >
                Excluir definitivamente
              </Button>
            </Block>
          )}
        </div>
      </div>
    </Panel>
  );
}

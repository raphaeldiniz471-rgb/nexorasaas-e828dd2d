import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AsyncArea, Block, Panel, useRpcQuery } from "@/components/project-console/shared";
import { updateWorkspaceKnowledge, workspaceKnowledge } from "@/lib/workspace/resources.functions";
import { useWorkspace } from "@/lib/workspace/context";

export default function WorkspaceKnowledgePanel({ workspaceId }: { workspaceId: string }) {
  const qc = useQueryClient();
  const { allows } = useWorkspace();
  const q = useRpcQuery<any>(["workspace", workspaceId, "knowledge"], workspaceKnowledge, { workspaceId });
  const save = useServerFn(updateWorkspaceKnowledge);
  const canEdit = allows("knowledge.update");

  const [form, setForm] = useState({
    brandName: "", tone: "", audience: "", products: "", services: "", rules: "", permanentInstructions: "",
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const k = q.data?.knowledge;
    if (!k) return;
    setForm({
      brandName: k.brand_name ?? "", tone: k.tone ?? "", audience: k.audience ?? "",
      products: k.products ?? "", services: k.services ?? "", rules: k.rules ?? "",
      permanentInstructions: k.permanent_instructions ?? "",
    });
  }, [q.data]);

  async function submit() {
    setBusy(true);
    try {
      await save({ data: { workspaceId, ...form } });
      await qc.invalidateQueries({ predicate: (x) => x.queryKey[0] === "workspace" });
      toast.success("Conhecimento do workspace atualizado.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }

  const field = (key: keyof typeof form, label: string, hint?: string, long = false) => (
    <div className="space-y-1.5">
      <label className="text-xs font-medium">{label}</label>
      {long ? (
        <Textarea
          value={form[key]}
          onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
          disabled={!canEdit}
          rows={4}
        />
      ) : (
        <Input
          value={form[key]}
          onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
          disabled={!canEdit}
        />
      )}
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );

  return (
    <Panel
      title="IA e conhecimento"
      description="O que a IA do Nexora deve saber sempre ao criar algo neste workspace."
      actions={canEdit ? <Button onClick={submit} disabled={busy}>Salvar</Button> : undefined}
    >
      <AsyncArea query={q}>
        {() => (
          <div className="grid gap-3 lg:grid-cols-2">
            <Block title="Identidade">
              {field("brandName", "Nome da marca")}
              {field("tone", "Tom de voz", "Ex.: direto, acolhedor, técnico.")}
              {field("audience", "Para quem você fala", undefined, true)}
            </Block>
            <Block title="Oferta">
              {field("products", "Produtos", undefined, true)}
              {field("services", "Serviços", undefined, true)}
            </Block>
            <Block title="Regras e instruções permanentes" className="lg:col-span-2">
              {field("rules", "Regras que a IA nunca deve quebrar", undefined, true)}
              {field("permanentInstructions", "Instruções permanentes", "Aplicadas em toda criação deste workspace.", true)}
              {!canEdit && <p className="text-[11px] text-muted-foreground">Sua função atual permite apenas visualizar.</p>}
            </Block>
          </div>
        )}
      </AsyncArea>
    </Panel>
  );
}

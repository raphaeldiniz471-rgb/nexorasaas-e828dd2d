import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AsyncArea, Block, EmptyState, Panel, useRpcQuery } from "@/components/project-console/shared";
import {
  deleteWorkspaceClient, deleteWorkspaceLibraryItem, listWorkspaceClients,
  listWorkspaceLibrary, saveWorkspaceClient, saveWorkspaceLibraryItem, workspaceFiles,
} from "@/lib/workspace/resources.functions";
import { useWorkspace } from "@/lib/workspace/context";

const TABS = [
  { id: "library", label: "Biblioteca" },
  { id: "files", label: "Arquivos" },
  { id: "clients", label: "Clientes" },
] as const;

export default function WorkspaceLibraryPanel({ workspaceId }: { workspaceId: string }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("library");
  const qc = useQueryClient();
  const { allows } = useWorkspace();

  const lib = useRpcQuery<any>(["workspace", workspaceId, "library"], listWorkspaceLibrary, { workspaceId }, tab === "library");
  const files = useRpcQuery<any>(["workspace", workspaceId, "files"], workspaceFiles, { workspaceId }, tab === "files");
  const clients = useRpcQuery<any>(["workspace", workspaceId, "clients"], listWorkspaceClients, { workspaceId }, tab === "clients");

  const saveLib = useServerFn(saveWorkspaceLibraryItem);
  const delLib = useServerFn(deleteWorkspaceLibraryItem);
  const saveClient = useServerFn(saveWorkspaceClient);
  const delClient = useServerFn(deleteWorkspaceClient);

  const [libName, setLibName] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");

  async function run(fn: () => Promise<unknown>, ok: string) {
    try {
      await fn();
      await qc.invalidateQueries({ predicate: (x) => x.queryKey[0] === "workspace" });
      toast.success(ok);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível concluir.");
    }
  }

  return (
    <Panel title="Biblioteca, arquivos e clientes" description="Materiais reutilizáveis, mídias em uso e carteira de clientes deste workspace.">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Button key={t.id} size="sm" variant={tab === t.id ? "default" : "outline"} onClick={() => setTab(t.id)}>
            {t.label}
          </Button>
        ))}
      </div>

      {tab === "library" && (
        <>
          {allows("library.manage") && (
            <Block title="Novo item">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input value={libName} onChange={(e) => setLibName(e.target.value)} placeholder="Nome do bloco, paleta ou texto" className="sm:flex-1" />
                <Button
                  className="gap-2"
                  disabled={!libName.trim()}
                  onClick={() => run(async () => { await saveLib({ data: { workspaceId, name: libName, kind: "block" } }); setLibName(""); }, "Item salvo na biblioteca.")}
                >
                  <Plus className="h-4 w-4" /> Adicionar
                </Button>
              </div>
            </Block>
          )}
          <AsyncArea query={lib} isEmpty={(d: any) => !d.items.length} emptyLabel="A biblioteca deste workspace está vazia.">
            {(d: any) => (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {d.items.map((i: any) => (
                  <Block key={i.id}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{i.name}</div>
                        <div className="text-[11px] text-muted-foreground">{new Date(i.created_at).toLocaleDateString("pt-BR")}</div>
                      </div>
                      <Badge variant="outline" className="text-[10px]">{i.kind}</Badge>
                    </div>
                    {allows("library.manage") && (
                      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => run(() => delLib({ data: { workspaceId, id: i.id } }), "Item removido.")}>
                        <Trash2 className="mr-1 h-4 w-4" /> Remover
                      </Button>
                    )}
                  </Block>
                ))}
              </div>
            )}
          </AsyncArea>
        </>
      )}

      {tab === "files" && (
        <AsyncArea query={files} isEmpty={(d: any) => !d.covers.length && !d.assets.length} emptyLabel="Nenhuma mídia em uso pelos projetos deste workspace.">
          {(d: any) => (
            <div className="space-y-3">
              <Block title={`Capas em uso (${d.covers.length})`}>
                {d.covers.length === 0 ? (
                  <EmptyState>Nenhum projeto com capa definida.</EmptyState>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {d.covers.map((c: any) => (
                      <div key={c.id} className="overflow-hidden rounded-lg border border-border/50">
                        <img src={c.url} alt={`Capa do projeto ${c.name}`} loading="lazy" className="h-32 w-full object-cover" />
                        <div className="truncate p-2 text-xs">{c.name}</div>
                      </div>
                    ))}
                  </div>
                )}
              </Block>
              <Block title={`Arquivos salvos (${d.assets.length})`}>
                {d.assets.length === 0 ? <EmptyState>Nenhum arquivo salvo na biblioteca.</EmptyState> : (
                  <div className="space-y-2">
                    {d.assets.map((a: any) => (
                      <div key={a.id} className="rounded-lg border border-border/50 bg-muted/10 p-2 text-xs">{a.name}</div>
                    ))}
                  </div>
                )}
              </Block>
            </div>
          )}
        </AsyncArea>
      )}

      {tab === "clients" && (
        <>
          {allows("client.manage") && (
            <Block title="Novo cliente">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Nome" className="sm:flex-1" />
                <Input value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} placeholder="E-mail (opcional)" className="sm:flex-1" />
                <Button
                  className="gap-2"
                  disabled={!clientName.trim()}
                  onClick={() => run(async () => {
                    await saveClient({ data: { workspaceId, name: clientName, email: clientEmail || null } });
                    setClientName(""); setClientEmail("");
                  }, "Cliente cadastrado.")}
                >
                  <Plus className="h-4 w-4" /> Adicionar
                </Button>
              </div>
            </Block>
          )}
          <AsyncArea query={clients} isEmpty={(d: any) => !d.clients.length} emptyLabel="Nenhum cliente cadastrado neste workspace.">
            {(d: any) => (
              <div className="space-y-2">
                {d.clients.map((c: any) => (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/10 p-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{c.name}</div>
                      <div className="truncate text-[11px] text-muted-foreground">{c.email ?? "sem e-mail"} · {c.status}</div>
                    </div>
                    {allows("client.manage") && (
                      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => run(() => delClient({ data: { workspaceId, id: c.id } }), "Cliente removido.")}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </AsyncArea>
        </>
      )}
    </Panel>
  );
}

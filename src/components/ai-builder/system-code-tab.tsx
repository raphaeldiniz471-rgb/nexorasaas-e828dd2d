/**
 * NEXORA — ABA CÓDIGO (projetos System/SaaS).
 *
 * Lê os arquivos reais persistidos em `project_files` (gerados pelo Nexora
 * Codegen a partir do SystemSpec) e permite regenerar/baixar. O preview
 * continua sendo servido pelo SystemRenderEngine — esta aba é aditiva.
 */
import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, RefreshCw, FileCode2, Download, Copy, AlertTriangle, History, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  generateProjectCode,
  listProjectFiles,
  listProjectCodeBuilds,
  getCodeBuildStatus,
  rollbackCodeBuild,
} from "@/lib/project-codegen.functions";
import { editProjectCodeByChat } from "@/lib/code-chat-edit.functions";
import { Input } from "@/components/ui/input";

type FileRow = { id: string; path: string; language: string; content: string; bytes: number };

export function SystemCodeTab({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const listFn = useServerFn(listProjectFiles);
  const genFn = useServerFn(generateProjectCode);
  const buildsFn = useServerFn(listProjectCodeBuilds);
  const statusFn = useServerFn(getCodeBuildStatus);
  const rollbackFn = useServerFn(rollbackCodeBuild);
  const [selected, setSelected] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const editFn = useServerFn(editProjectCodeByChat);
  const [editPrompt, setEditPrompt] = useState("");
  const [editing, setEditing] = useState(false);

  const q = useQuery({
    queryKey: ["project-files", projectId],
    queryFn: () => listFn({ data: { projectId } }),
  });

  const statusQ = useQuery({
    queryKey: ["project-code-status", projectId],
    queryFn: () => statusFn({ data: { projectId } }),
  });

  const buildsQ = useQuery({
    queryKey: ["project-code-builds", projectId],
    queryFn: () => buildsFn({ data: { projectId } }),
  });

  const files = (q.data?.files ?? []) as FileRow[];
  const current = useMemo(
    () => files.find((f) => f.path === selected) ?? files[0] ?? null,
    [files, selected],
  );

  const refreshAll = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["project-files", projectId] }),
      qc.invalidateQueries({ queryKey: ["project-code-status", projectId] }),
      qc.invalidateQueries({ queryKey: ["project-code-builds", projectId] }),
    ]);
  };

  const rollback = async (buildVersion: number) => {
    const r = await rollbackFn({ data: { projectId, buildVersion } });
    if (!r.ok) toast.error(`Rollback falhou: ${r.reason ?? "desconhecido"}`);
    else toast.success(`Código restaurado para a build v${r.buildVersion}`);
    await refreshAll();
  };


  const generate = async () => {
    setGenerating(true);
    try {
      const r = await genFn({ data: { projectId } });
      if (!r.ok) {
        toast.error(`Falha na geração: ${r.reason ?? "desconhecida"}`);
      } else {
        toast.success(`Código gerado: ${r.fileCount} arquivos (build v${r.buildVersion})`);
      }
      await refreshAll();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao gerar código");
    } finally {
      setGenerating(false);
    }
  };

  /** Evolução do projeto por linguagem natural sobre o código real. */
  const runEdit = async () => {
    const prompt = editPrompt.trim();
    if (prompt.length < 2 || editing) return;
    setEditing(true);
    try {
      const r = await editFn({ data: { projectId, prompt } });
      if (r.status === "applied") {
        toast.success(r.message);
        setEditPrompt("");
        await refreshAll();
      } else {
        toast.error(r.message);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao editar o código");
    } finally {
      setEditing(false);
    }
  };

  const download = () => {
    if (!current) return;
    const blob = new Blob([current.content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = current.path.split("/").pop() ?? "arquivo.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (q.isLoading) {
    return (
      <div className="grid h-full place-items-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!files.length) {
    return (
      <div className="grid h-full place-items-center p-8 text-center">
        <div className="max-w-sm space-y-3">
          <FileCode2 className="mx-auto h-8 w-8 text-muted-foreground" />
          <h3 className="text-base font-semibold">Nenhum código gerado ainda</h3>
          <p className="text-sm text-muted-foreground">
            Gere o código-fonte real deste sistema a partir do blueprint do projeto.
          </p>
          <Button onClick={generate} disabled={generating}>
            {generating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            Gerar código
          </Button>
        </div>
      </div>
    );
  }

  const status = statusQ.data;
  const builds = buildsQ.data?.builds ?? [];
  const previous = builds.filter((b) => b.buildVersion !== q.data?.buildVersion && b.fileCount > 0);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {status?.stale && (
        <div className="flex items-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-600 dark:text-amber-400">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>
            Código defasado: gerado da versão {status.buildSpecVersion ?? "?"} do projeto, que já está na {status.specVersion ?? "?"}. Regenere para sincronizar.
          </span>
        </div>
      )}
      {status?.lastFailure && (
        <div className="border-b border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          Última geração falhou: {status.lastFailure.code}
          {status.lastFailure.detail ? ` — ${status.lastFailure.detail}` : ""}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 border-b bg-card/40 px-3 py-2">
        <span className="text-xs text-muted-foreground">
          build v{q.data?.buildVersion} · {files.length} arquivos
        </span>
        {previous.length > 0 && (
          <Button size="sm" variant="ghost" onClick={() => void rollback(previous[0]!.buildVersion)}>
            <History className="mr-2 h-3.5 w-3.5" />
            Voltar para v{previous[0]!.buildVersion}
          </Button>
        )}

        <div className="ml-auto flex gap-2">
          <Button size="sm" variant="outline" onClick={generate} disabled={generating}>
            {generating ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-2 h-3.5 w-3.5" />}
            Regenerar
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              if (current) void navigator.clipboard.writeText(current.content).then(() => toast.success("Copiado"));
            }}
          >
            <Copy className="mr-2 h-3.5 w-3.5" />
            Copiar
          </Button>
          <Button size="sm" variant="outline" onClick={download}>
            <Download className="mr-2 h-3.5 w-3.5" />
            Baixar
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b bg-card/20 px-3 py-2">
        <Wand2 className="h-3.5 w-3.5 shrink-0 text-primary" />
        <Input
          value={editPrompt}
          onChange={(e) => setEditPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void runEdit();
          }}
          placeholder='Evoluir pelo chat: mude a cor primária para #2563eb'
          className="h-8 min-w-[180px] flex-1 text-xs"
        />
        <Button size="sm" onClick={() => void runEdit()} disabled={editing || editPrompt.trim().length < 2}>
          {editing ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
          Aplicar
        </Button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="max-h-40 shrink-0 overflow-auto border-b bg-card/20 md:max-h-none md:w-64 md:border-b-0 md:border-r">
          <ul className="p-2 text-xs">
            {files.map((f) => (
              <li key={f.id}>
                <button
                  type="button"
                  onClick={() => setSelected(f.path)}
                  className={`w-full truncate rounded px-2 py-1.5 text-left transition ${
                    current?.path === f.path ? "bg-primary/10 text-primary" : "hover:bg-foreground/5"
                  }`}
                  title={f.path}
                >
                  {f.path}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="min-h-0 flex-1 overflow-auto bg-background">
          <pre className="whitespace-pre p-4 text-[11px] leading-relaxed">
            <code data-testid="code-content">{current?.content ?? ""}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}

/**
 * NEXORA — VISÃO DE CÓDIGO DO PROJETO.
 *
 * Abre o código real do projeto ativo:
 * - Projetos System/SaaS → arquivos reais persistidos (SystemCodeTab).
 * - Projetos HTML (sites) → código-fonte da versão atual com numeração de linhas.
 */
import { useMemo } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, Download, FileCode2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getProject } from "@/lib/ai-builder.functions";
import { SystemCodeTab } from "@/components/ai-builder/system-code-tab";

export function ProjectCodeView({ projectId }: { projectId: string | null }) {
  const getProjectFn = useServerFn(getProject);

  const project = useQuery({
    queryKey: ["ai-builder-project", projectId],
    queryFn: () => getProjectFn({ data: { id: projectId! } }),
    enabled: !!projectId,
  });

  const html = project.data?.current?.html ?? "";
  const hasSystemSpec = !!project.data?.systemSpec;
  const lines = useMemo(() => (html ? html.split("\n") : []), [html]);

  if (!projectId) {
    return (
      <div className="grid h-full place-items-center p-8 text-center text-sm text-muted-foreground">
        Abra ou crie um projeto para ver o código.
      </div>
    );
  }

  if (project.isLoading) {
    return (
      <div className="grid h-full place-items-center py-16">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (hasSystemSpec) return <SystemCodeTab projectId={projectId} />;

  if (!lines.length) {
    return (
      <div className="grid h-full place-items-center p-8 text-center">
        <div className="max-w-sm space-y-2">
          <FileCode2 className="mx-auto h-8 w-8 text-muted-foreground" />
          <h3 className="text-base font-semibold">Nenhum código ainda</h3>
          <p className="text-sm text-muted-foreground">Gere o projeto no chat para ver o código-fonte real.</p>
        </div>
      </div>
    );
  }

  const download = () => {
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "index.html";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-card/40 px-3 py-2">
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          <FileCode2 className="h-3.5 w-3.5" /> index.html · {lines.length} linhas
        </span>
        <div className="ml-auto flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => void navigator.clipboard.writeText(html).then(() => toast.success("Código copiado"))}
          >
            <Copy className="mr-2 h-3.5 w-3.5" /> Copiar
          </Button>
          <Button size="sm" variant="outline" onClick={download}>
            <Download className="mr-2 h-3.5 w-3.5" /> Baixar
          </Button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-background">
        <pre className="p-3 text-[11px] leading-relaxed">
          {lines.map((line, i) => (
            <div key={i} className="flex gap-3">
              <span className="w-10 shrink-0 select-none text-right text-muted-foreground/50">{i + 1}</span>
              <span className="whitespace-pre">{line}</span>
            </div>
          ))}
        </pre>
      </div>
    </div>
  );
}

export default ProjectCodeView;

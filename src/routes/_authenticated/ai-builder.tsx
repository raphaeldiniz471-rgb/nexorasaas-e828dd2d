import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Rocket, Sparkles, Send, Globe, Layout, Smartphone, PenSquare, ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { startProjectPipeline, getProject } from "@/lib/ai-builder.functions";
import { BuildCinematic } from "@/components/ai-builder/build-cinematic";
import { MobileSwipePanes } from "@/components/ai-builder/MobileSwipePanes";

export const Route = createFileRoute("/_authenticated/ai-builder")({
  validateSearch: (s: Record<string, unknown>) => ({ project: (s.project as string) || undefined }),
  component: AIBuilderPage,
});

function AIBuilderPage() {
  const navigate = useNavigate();
  const { project: projectId } = useSearch({ from: "/_authenticated/ai-builder" });

  const [prompt, setPrompt] = useState("");
  const [isBuilding, setIsBuilding] = useState(false);
  const [pane, setPane] = useState<1 | 2>(1);

  const fetchProject = useServerFn(getProject);
  const runPipeline = useServerFn(startProjectPipeline);

  const projectQuery = useQuery({
    queryKey: ["project", projectId],
    queryFn: () => fetchProject({ data: { id: projectId } }),
    enabled: !!projectId,
  });

  const buildMutation = useMutation({
    mutationFn: (vars: { data: { prompt: string } }) => runPipeline(vars),

    onSuccess: (data: any) => {
      setIsBuilding(true);
      if (data.projectId && !projectId) {
        navigate({ to: "/ai-builder", search: { project: data.projectId }, replace: true });
      }
    },
    onError: (err: any) => {
      toast.error(err.message || "Erro ao iniciar criação");
    }
  });

  const handleCreate = () => {
    if (!prompt.trim()) return;
    buildMutation.mutate({ data: { prompt } });
  };

  if (isBuilding) {
    return <BuildCinematic open={isBuilding} step={buildMutation.isPending ? 2 : 7} onExit={() => setIsBuilding(false)} />;
  }

  const ChatContent = (
    <div className="flex flex-col h-full bg-black/95 text-white">
      <header className="p-4 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => navigate({ to: "/dashboard" })}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="h-8 w-8 rounded-lg bg-primary grid place-items-center">
            <Rocket className="h-4 w-4 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold">Criador IA</h1>
            <p className="text-[10px] text-muted-foreground">Nexora Native Engine</p>
          </div>
        </div>
        <Badge variant="outline" className="text-[10px] border-white/20">v2.0 SOBERANO</Badge>
      </header>

      <div className="flex-1 overflow-y-auto p-6 space-y-8 max-w-2xl mx-auto w-full">
        {!projectId && (
          <div className="space-y-4 text-center py-12">
            <h2 className="text-4xl font-black tracking-tighter italic uppercase">O que vamos construir?</h2>
            <p className="text-muted-foreground text-sm">Descreva sua ideia e a Nexora materializará tudo para você.</p>
          </div>
        )}

        <Card className="bg-white/5 border-white/10 p-4 space-y-4">
          <Textarea 
            placeholder="Ex: Uma landing page premium para uma agência de marketing focada em performance..."
            className="min-h-[120px] bg-transparent border-none focus-visible:ring-0 text-lg resize-none p-0"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          <div className="flex justify-between items-center">
            <div className="flex gap-2">
              <Badge variant="secondary" className="bg-white/10 text-[10px] cursor-pointer hover:bg-white/20">SaaS</Badge>
              <Badge variant="secondary" className="bg-white/10 text-[10px] cursor-pointer hover:bg-white/20">Site</Badge>
              <Badge variant="secondary" className="bg-white/10 text-[10px] cursor-pointer hover:bg-white/20">CRM</Badge>
            </div>
            <Button 
              size="sm" 
              className="gap-2 rounded-full" 
              onClick={handleCreate}
              disabled={buildMutation.isPending || !prompt.trim()}
            >
              {buildMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              Criar Projeto
            </Button>
          </div>
        </Card>

        {projectId && (
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" className="border-white/10 bg-white/5 h-20 flex-col gap-2">
              <Layout className="h-4 w-4" />
              <span className="text-[10px] uppercase font-bold">Seções</span>
            </Button>
            <Button variant="outline" className="border-white/10 bg-white/5 h-20 flex-col gap-2">
              <PenSquare className="h-4 w-4" />
              <span className="text-[10px] uppercase font-bold">Copy</span>
            </Button>
          </div>
        )}
      </div>
    </div>
  );

  const PreviewContent = (
    <div className="h-full bg-zinc-900 flex flex-col items-center justify-center p-8 text-center space-y-4">
      <Globe className="h-12 w-12 text-white/20" />
      <div>
        <h3 className="text-white font-medium">Aguardando geração</h3>
        <p className="text-sm text-muted-foreground max-w-xs">Inicie a criação para visualizar o preview em tempo real.</p>
      </div>
    </div>
  );

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-black">
      {/* Desktop Layout */}
      <div className="hidden lg:flex w-full h-full">
        <div className="w-[400px] xl:w-[480px] border-r border-white/10 shrink-0">
          {ChatContent}
        </div>
        <div className="flex-1 bg-zinc-950 relative">
          <div className="absolute top-4 right-4 flex items-center gap-2 z-10">
             <Button variant="outline" size="sm" className="bg-black/50 border-white/10 text-white gap-2">
               <Smartphone className="h-4 w-4" /> Mobile
             </Button>
             <Button size="sm" className="bg-white text-black hover:bg-white/90">Publicar</Button>
          </div>
          {PreviewContent}
        </div>
      </div>

      {/* Mobile Layout */}
      <div className="lg:hidden w-full h-full">
        <MobileSwipePanes 
          pane={pane}
          onChange={setPane}
          chat={ChatContent}
          preview={PreviewContent}
        />
        {pane === 1 && (
          <Button 
            className="fixed bottom-6 right-6 rounded-full shadow-2xl h-12 px-6 gap-2"
            onClick={() => setPane(2)}
          >
            <Sparkles className="h-4 w-4" /> Visualizar
          </Button>
        )}
      </div>
    </div>
  );
}

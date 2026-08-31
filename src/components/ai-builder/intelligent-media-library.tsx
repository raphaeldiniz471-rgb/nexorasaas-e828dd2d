import { useState, useRef, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Upload,
  Search,
  Grid,
  Heart,
  History,
  Replace,
  Plus,
  Eye,
  Copy,
  Trash2,
  Loader2,
  Filter,
  MoreVertical,
  Check,
  Layout,
  Star,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { listSiteMedia, uploadSiteMedia, deleteSiteMedia } from "@/lib/site-media.functions";
import { getIntelligentSuggestions, replaceProjectImages, addImageAsSection, applyHeroBackground, type NexoraImage } from "@/lib/intelligent-media.functions";
import { HERO_BACKGROUNDS, type HeroBackground } from "@/lib/hero-backgrounds";
import { auditExternalAiCalls } from "@/lib/forensic-audit";


export function IntelligentMediaLibrary({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const [tab, setTab] = useState<"library" | "backgrounds" | "uploads" | "history">("library");
  const [applyingBg, setApplyingBg] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<string>("All");
  const [selectedImage, setSelectedImage] = useState<NexoraImage | any | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [replaceDialogOpen, setReplaceDialogOpen] = useState(false);
  const [replacing, setReplacing] = useState(false);

  const getSuggestionsFn = useServerFn(getIntelligentSuggestions);
  const listMediaFn = useServerFn(listSiteMedia);
  const uploadFn = useServerFn(uploadSiteMedia);
  const deleteFn = useServerFn(deleteSiteMedia);
  const replaceFn = useServerFn(replaceProjectImages);
  const addAsSectionFn = useServerFn(addImageAsSection);
  const applyBackgroundFn = useServerFn(applyHeroBackground);

  const handleApplyBackground = async (bg: HeroBackground) => {
    setApplyingBg(bg.id);
    const toastId = toast.loading("Aplicando fundo no seu site...");
    try {
      await applyBackgroundFn({ data: { projectId, backgroundId: bg.id } });
      toast.success("Fundo aplicado no topo do site", { id: toastId });
      await qc.invalidateQueries({ queryKey: ["ai-builder-project", projectId] });
      await qc.invalidateQueries({ queryKey: ["active-system-spec", projectId] });
    } catch (e: any) {
      toast.error(e?.message === "HERO_SECTION_NOT_FOUND" ? "Este projeto ainda não tem um topo (hero) para receber o fundo." : "Não foi possível aplicar o fundo", { id: toastId });
    } finally {
      setApplyingBg(null);
    }
  };



  const suggestions = useQuery({
    queryKey: ["intelligent-media", projectId],
    queryFn: () => getSuggestionsFn({ data: { projectId } }),
  });

  const uploads = useQuery({
    queryKey: ["site-media", ""],
    queryFn: () => listMediaFn({ data: { folder: "" } }),
  });

  const onUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    const toastId = toast.loading("Enviando arquivos...");
    try {
      for (const f of Array.from(files)) {
        const base64 = await new Promise<string>((res, rej) => {
          const r = new FileReader();
          r.onload = () => res(String(r.result).split(",")[1] || "");
          r.onerror = rej;
          r.readAsDataURL(f);
        });
        await uploadFn({ data: { name: f.name, folder: "", contentType: f.type, base64 } });
      }
      qc.invalidateQueries({ queryKey: ["site-media"] });
      toast.success("Upload concluído", { id: toastId });
    } catch (e) {
      toast.error("Erro no upload", { id: toastId });
    }
  };

  const handleReplace = async (mode: "all" | "section") => {
    if (!selectedImage) return;
    setReplacing(true);
    try {
      await replaceFn({
        data: {
          projectId,
          newUrl: selectedImage.url,
          mode,
          oldUrl: undefined, // Em uma implementação real, poderíamos pegar a URL que o usuário quer substituir
        },
      });
      toast.success(mode === "all" ? "Substituído em todo o projeto" : "Substituído na seção");
      setReplaceDialogOpen(false);
      qc.invalidateQueries({ queryKey: ["ai-builder-project", projectId] });
    } catch (e) {
      toast.error("Falha na substituição");
    } finally {
      setReplacing(false);
    }
  };

  const handleAddAsSection = async (imgUrl: string) => {
    const toastId = toast.loading("Adicionando nova seção...");
    console.log("[FORENSIC_AUDIT] Iniciando handleAddAsSection para:", imgUrl);
    
    // Inicia auditoria de rede no frontend
    await auditExternalAiCalls();
    
    try {
      const result = await addAsSectionFn({ data: { projectId, imageUrl: imgUrl } });
      console.log("[FORENSIC_AUDIT] Resultado da adição:", result);
      
      if (!result?.success) {
        toast.error("A seção não pôde ser criada no momento.", { id: toastId });
        return;
      }

      // [VERIFICAÇÃO PÓS-SUCESSO]
      // Validar se a query de projeto realmente contém a nova versão/componente?
      // Isso seria o ideal, mas invalidar e forçar o refetch já é um bom passo.

      toast.success("Nova seção adicionada com sucesso!", { id: toastId });
      
      // Força a atualização do cache do projeto para refletir a nova seção
      await qc.invalidateQueries({ queryKey: ["ai-builder-project", projectId] });
      await qc.invalidateQueries({ queryKey: ["active-system-spec", projectId] });
      await qc.refetchQueries({ queryKey: ["ai-builder-project", projectId] });
      await qc.refetchQueries({ queryKey: ["active-system-spec", projectId] });
    } catch (e: any) {
      console.error("[FORENSIC_AUDIT] Erro capturado no componente:", e);
      const errorMessage = e.message || "Erro desconhecido ao processar a seção";
      
      if (errorMessage.includes("Anthropic") || errorMessage.includes("credit balance")) {
        toast.error("🚨 FALHA NA SOBERANIA: Chamada à Anthropic detectada!", {
          id: toastId,
          description: "A auditoria forense bloqueou ou detectou uma chamada externa proibida."
        });
      } else {
        toast.error(`Falha ao adicionar seção: ${errorMessage}`, { 
          id: toastId,
          description: "Verifique o console para detalhes técnicos." 
        });
      }
    }
  };

  const filteredLibrary = (suggestions.data?.suggestions ?? []).filter((img) => {

    const matchesSearch = img.description.toLowerCase().includes(search.toLowerCase()) || 
                          img.tags.some(t => t.toLowerCase().includes(search.toLowerCase()));
    const matchesFilter = filter === "All" || img.category === filter || img.tags.includes(filter);
    return matchesSearch && matchesFilter;
  });

  const categories = Array.from(new Set((suggestions.data?.suggestions ?? []).map(img => img.category)));

  return (
    <div className="flex h-full flex-col bg-background p-4">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Mídia Inteligente</h2>
          <p className="text-muted-foreground">Biblioteca premium personalizada para o seu nicho: <span className="font-medium text-foreground">{suggestions.data?.niche}</span></p>
        </div>
        <div className="flex gap-2">
           <input
            id="media-upload"
            type="file"
            multiple
            accept="image/*"
            className="hidden"
            onChange={(e) => onUpload(e.target.files)}
          />
          <Button onClick={() => document.getElementById("media-upload")?.click()}>
            <Upload className="mr-2 h-4 w-4" /> Enviar
          </Button>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v: any) => setTab(v)} className="flex-1 overflow-hidden flex flex-col">
        <div className="flex items-center justify-between mb-4 border-b pb-1">
          <TabsList className="bg-transparent gap-4">
            <TabsTrigger value="library" className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-2">
              <Star className="h-4 w-4 mr-2" /> Biblioteca Nexora
            </TabsTrigger>
            <TabsTrigger value="backgrounds" className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-2">
              <Layout className="h-4 w-4 mr-2" /> Fundos
            </TabsTrigger>
            <TabsTrigger value="uploads" className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-2">
              <Grid className="h-4 w-4 mr-2" /> Meus Uploads
            </TabsTrigger>
            <TabsTrigger value="history" className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-2">
              <History className="h-4 w-4 mr-2" /> Recentes
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Pesquisar imagens..."
                className="pl-9 h-9 w-full sm:w-[200px] lg:w-[300px]"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-9">
                  <Filter className="mr-2 h-4 w-4" /> {filter}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setFilter("All")}>Todas</DropdownMenuItem>
                {categories.map(cat => (
                  <DropdownMenuItem key={cat} onClick={() => setFilter(cat)}>{cat}</DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <TabsContent value="library" className="flex-1 overflow-y-auto mt-0">
          {suggestions.isLoading ? (
            <div className="flex flex-col h-60 items-center justify-center gap-4">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-xs text-muted-foreground animate-pulse">Auditando e carregando biblioteca inteligente...</p>
            </div>
          ) : filteredLibrary.length === 0 ? (
            <div className="flex flex-col h-60 items-center justify-center text-center p-8 border-2 border-dashed rounded-xl">
              <X className="h-10 w-10 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold">Nenhuma imagem encontrada</h3>
              <p className="text-sm text-muted-foreground max-w-xs">
                Não conseguimos carregar imagens para o nicho "{suggestions.data?.niche}". 
                Verifique sua conexão ou tente outro termo de busca.
              </p>
              <Button variant="outline" className="mt-4" onClick={() => suggestions.refetch()}>
                Tentar Novamente
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {filteredLibrary.map((img, i) => (
                <ImageCard 
                  key={`${img.url}-${i}`} 
                  img={img} 
                  onPreview={() => { setSelectedImage(img); setPreviewOpen(true); }}
                  onReplace={() => { setSelectedImage(img); setReplaceDialogOpen(true); }}
                  onAddAsSection={() => handleAddAsSection(img.url)}

                />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="backgrounds" className="flex-1 overflow-y-auto mt-0">
          <p className="mb-4 text-sm text-muted-foreground">
            Fundos cinematográficos para o topo do site. A imagem é fixa; o nome, a chamada e os botões
            são escritos pela Nexora a partir do prompt do usuário.
          </p>
          <div className="grid gap-6 md:grid-cols-2">
            {HERO_BACKGROUNDS.map((bg) => (
              <div key={bg.id} className="overflow-hidden rounded-2xl border bg-card">
                <div className="relative aspect-[16/9]">
                  <img src={bg.url} alt={bg.label} className="absolute inset-0 h-full w-full object-cover" />
                  <div className="absolute inset-0" style={{ background: bg.overlay }} />
                  <div className={`absolute inset-0 flex flex-col justify-center gap-2 p-6 ${bg.textSide === "right" ? "items-end text-right" : "items-start text-left"}`}>
                    <span className="text-[9px] uppercase tracking-[0.3em] text-white/70">nome • do • prompt</span>
                    <span className="max-w-[60%] text-2xl font-semibold leading-tight text-white">
                      Título gerado pelo prompt
                    </span>
                    <span className="max-w-[55%] text-[11px] leading-snug text-white/70">
                      Subtítulo com a proposta do negócio, escrito a partir do que o usuário pediu.
                    </span>
                    <span className="mt-2 rounded-full bg-white/90 px-3 py-1 text-[10px] font-medium text-black">
                      Chamada principal
                    </span>
                  </div>
                </div>
                <div className="flex items-start justify-between gap-3 p-4">
                  <div>
                    <div className="font-medium">{bg.label}</div>
                    <p className="mt-1 text-xs text-muted-foreground">{bg.description}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {bg.niches.slice(0, 4).map((n) => (
                        <Badge key={n} variant="secondary" className="text-[10px]">{n}</Badge>
                      ))}
                    </div>
                  </div>
                  <Button size="sm" disabled={applyingBg === bg.id} onClick={() => handleApplyBackground(bg)}>
                    {applyingBg === bg.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                    Usar fundo
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>


        <TabsContent value="uploads" className="flex-1 overflow-y-auto mt-0">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {(uploads.data?.items ?? []).map((img: any, i: number) => (
              <ImageCard 
                key={i} 
                img={{
                  url: img.url,
                  description: img.name,
                  category: "Upload",
                  tags: [],
                }} 
                onPreview={() => { setSelectedImage(img); setPreviewOpen(true); }}
                onReplace={() => { setSelectedImage(img); setReplaceDialogOpen(true); }}
                onDelete={async () => {
                   if (confirm(`Excluir ${img.name}?`)) {
                    await deleteFn({ data: { path: img.path } });
                    qc.invalidateQueries({ queryKey: ["site-media"] });
                  }
                }}
              />
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Preview Dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden bg-background/95 backdrop-blur-sm">
          <div className="relative aspect-video w-full bg-muted">
            <img src={selectedImage?.url} className="h-full w-full object-contain" alt="" />
            <Button 
              variant="ghost" 
              size="icon" 
              className="absolute top-2 right-2 rounded-full bg-black/20 hover:bg-black/40 text-foreground"
              onClick={() => setPreviewOpen(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-xl font-bold">{selectedImage?.description}</h3>
                <div className="flex gap-2 mt-1">
                  <Badge variant="secondary">{selectedImage?.category}</Badge>
                  {selectedImage?.tags?.map((t: string) => (
                    <Badge key={t} variant="outline" className="text-[10px]">{t}</Badge>
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => {
                   navigator.clipboard.writeText(selectedImage?.url);
                   toast.success("URL copiada");
                }}>
                  <Copy className="h-4 w-4 mr-2" /> Copiar URL
                </Button>
                <Button onClick={() => setReplaceDialogOpen(true)}>
                  <Replace className="h-4 w-4 mr-2" /> Substituir Imagem
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Replace Dialog */}
      <Dialog open={replaceDialogOpen} onOpenChange={setReplaceDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Substituir Imagem</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground mb-4">
              Como você deseja aplicar esta imagem no seu projeto?
            </p>
            <div className="grid gap-3">
              <Button 
                variant="outline" 
                className="justify-start h-auto py-3 px-4" 
                onClick={() => handleReplace("all")}
                disabled={replacing}
              >
                <div className="text-left">
                  <div className="font-semibold flex items-center">
                    <Layout className="h-4 w-4 mr-2" /> Todo o projeto
                  </div>
                  <div className="text-xs text-muted-foreground">Localiza e substitui todas as ocorrências desta imagem.</div>
                </div>
              </Button>
              <Button 
                variant="outline" 
                className="justify-start h-auto py-3 px-4" 
                onClick={() => handleReplace("section")}
                disabled={replacing}
              >
                <div className="text-left">
                  <div className="font-semibold flex items-center">
                    <Grid className="h-4 w-4 mr-2" /> Apenas nesta seção
                  </div>
                  <div className="text-xs text-muted-foreground">Substitui a imagem selecionada apenas no bloco atual.</div>
                </div>
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setReplaceDialogOpen(false)}>Cancelar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ImageCard({ img, onPreview, onReplace, onAddAsSection, onDelete }: { 
  img: any; 
  onPreview: () => void; 
  onReplace: () => void;
  onAddAsSection?: () => void;
  onDelete?: () => void;
}) {
  const [showReplaceOptions, setShowReplaceOptions] = useState(false);


  return (
    <div className="group relative overflow-hidden rounded-xl border bg-card transition-all hover:shadow-lg hover:border-primary/50">
      <div className="aspect-[4/3] w-full bg-muted overflow-hidden">
        <img src={img.url} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" alt="" />
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
          <Button size="icon" variant="secondary" className="h-8 w-8 rounded-full" onClick={onPreview} title="Visualizar">
            <Eye className="h-4 w-4" />
          </Button>
          <Button size="icon" className="h-8 w-8 rounded-full" onClick={onReplace} title="Substituir">
            <Replace className="h-4 w-4" />
          </Button>
          {onAddAsSection && (
            <Button size="icon" variant="secondary" className="h-8 w-8 rounded-full bg-primary/90 text-primary-foreground hover:bg-primary" onClick={onAddAsSection} title="Adicionar como Nova Seção">
              <Plus className="h-4 w-4" />
            </Button>
          )}
          {onDelete && (

            <Button size="icon" variant="destructive" className="h-8 w-8 rounded-full" onClick={onDelete} title="Excluir">
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
      <div className="p-3">
        <div className="truncate text-xs font-medium mb-1">{img.description}</div>
        <div className="flex items-center justify-between gap-1 mb-2">
          <Badge variant="outline" className="text-[9px] py-0 h-4 border-muted-foreground/30">{img.category}</Badge>
          <div className="flex gap-1">
             <Button 
              variant="outline" 
              size="sm" 
              className="h-6 px-1.5 text-[9px] gap-1"
              onClick={onAddAsSection}
            >
              <Plus className="h-3 w-3" /> Adicionar
            </Button>
            <Button 
              variant="secondary" 
              size="sm" 
              className="h-6 px-1.5 text-[9px] gap-1"
              onClick={onReplace}
            >
              <Replace className="h-3 w-3" /> Substituir
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

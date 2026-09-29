import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Download, MonitorPlay, Plus, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { exportPresentation, getPresentation, savePresentation } from "@/lib/slides/slides.functions";
import type { PresentationModel, SlidePage } from "@/lib/slides/model";

export const Route = createFileRoute("/_authenticated/apresentacoes/$id")({
  head: () => ({ meta: [
    { title: "Editor de apresentações — Nexora" },
    { name: "description", content: "Edite, apresente e exporte os slides criados pelo Assistente Nexora." },
    { property: "og:title", content: "Editor de apresentações — Nexora" },
    { property: "og:description", content: "Apresentações visuais, editáveis e versionadas." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: PresentationEditor,
});

function SlideCanvas({ slide, presenting = false }: { slide: SlidePage; presenting?: boolean }) {
  return (
    <div className={`relative aspect-video w-full overflow-hidden bg-card text-card-foreground ${presenting ? "h-screen max-h-screen" : "border border-border shadow-2xl"}`}>
      {slide.image && <img src={slide.image.url} alt={slide.image.title} className="absolute inset-0 h-full w-full object-cover opacity-35" />}
      <div className="absolute inset-0 bg-gradient-to-r from-background via-background/90 to-background/20" />
      <div className="relative flex h-full max-w-[78%] flex-col justify-center p-[7%]">
        <p className="mb-3 text-[clamp(10px,1.1vw,15px)] font-semibold uppercase text-primary">{slide.eyebrow}</p>
        <h2 className="text-[clamp(24px,4.2vw,64px)] font-semibold leading-[1.05]">{slide.title}</h2>
        {slide.body && <p className="mt-5 max-w-3xl text-[clamp(12px,1.45vw,22px)] leading-relaxed text-muted-foreground">{slide.body}</p>}
        {slide.bullets?.length ? <ul className="mt-5 space-y-2 text-[clamp(12px,1.35vw,20px)]">{slide.bullets.map((item, index) => <li key={`${item}-${index}`} className="flex gap-3"><span className="text-primary">—</span><span>{item}</span></li>)}</ul> : null}
      </div>
      {slide.image && <p className="absolute bottom-3 right-4 max-w-[45%] truncate text-[9px] text-muted-foreground">{slide.image.author || slide.image.title} · {slide.image.license || "fonte vinculada"}</p>}
    </div>
  );
}

function PresentationEditor() {
  const { id } = Route.useParams();
  const get = useServerFn(getPresentation); const save = useServerFn(savePresentation); const exportDeck = useServerFn(exportPresentation);
  const query = useQuery({ queryKey: ["presentation", id], queryFn: () => get({ data: { id } }) });
  const [model, setModel] = useState<PresentationModel | null>(null); const [selected, setSelected] = useState(0); const [presenting, setPresenting] = useState(false); const [saving, setSaving] = useState(false);
  useEffect(() => { if (query.data?.model) setModel(query.data.model); }, [query.data?.deck.current_version]);
  const slide = model?.slides[selected];
  const audit = query.data?.version?.audit as { score?: number; issues?: string[] } | undefined;
  const update = (patch: Partial<SlidePage>) => setModel((current) => current ? { ...current, slides: current.slides.map((item, index) => index === selected ? { ...item, ...patch } : item) } : current);
  const filename = useMemo(() => (model?.title ?? "apresentacao").replace(/[^a-zA-Z0-9À-ÿ _-]/g, ""), [model?.title]);

  async function persist() { if (!model) return; setSaving(true); try { const result = await save({ data: { id, model, note: "Edição no workspace" } }); toast.success(`Versão ${result.version} salva.`); query.refetch(); } catch (error) { toast.error((error as Error).message); } finally { setSaving(false); } }
  async function download(format: "pdf" | "pptx") { try { const file = await exportDeck({ data: { id, format } }); if (!file.base64) throw new Error("Arquivo indisponível"); const bin = atob(file.base64); const bytes = Uint8Array.from(bin, (char) => char.charCodeAt(0)); const url = URL.createObjectURL(new Blob([bytes], { type: file.mimeType })); const anchor = document.createElement("a"); anchor.href = url; anchor.download = `${filename}.${format}`; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 3000); } catch { toast.error("Não consegui preparar o arquivo agora."); } }
  function addSlide() { if (!model) return; const next: SlidePage = { id: `slide_${Date.now()}`, layout: "statement", eyebrow: "NOVA IDEIA", title: "Novo slide", body: "Escreva aqui a mensagem principal." }; setModel({ ...model, slides: [...model.slides, next] }); setSelected(model.slides.length); }
  function removeSlide() { if (!model || model.slides.length <= 1) return; setModel({ ...model, slides: model.slides.filter((_, index) => index !== selected) }); setSelected(Math.max(0, selected - 1)); }

  if (query.isLoading || !model || !slide) return <div className="grid h-dvh place-items-center text-sm text-muted-foreground">Carregando apresentação…</div>;
  if (presenting) return <div className="fixed inset-0 z-50 grid place-items-center bg-background" onClick={() => setSelected((selected + 1) % model.slides.length)}><SlideCanvas slide={slide} presenting /><Button variant="secondary" size="icon" aria-label="Fechar apresentação" className="absolute right-4 top-4" onClick={(event) => { event.stopPropagation(); setPresenting(false); }}><X /></Button><p className="absolute bottom-4 left-4 text-xs text-muted-foreground">{selected + 1} / {model.slides.length}</p></div>;

  return <div className="flex h-dvh min-h-0 flex-col bg-background">
    <header className="flex h-14 shrink-0 items-center gap-2 border-b px-3">
      <Button asChild variant="ghost" size="icon" aria-label="Voltar ao Assistente"><Link to="/assistente"><ArrowLeft /></Link></Button>
      <Input value={model.title} onChange={(event) => setModel({ ...model, title: event.target.value })} className="max-w-md border-0 bg-transparent text-base font-semibold shadow-none" />
      <span className="hidden text-xs text-muted-foreground md:inline">{audit?.score ? `Qualidade ${audit.score}/100` : "Versionada"}</span>
      <div className="ml-auto flex gap-1"><Button variant="ghost" size="sm" onClick={() => download("pdf")}><Download className="mr-1 h-4 w-4" />PDF</Button><Button variant="ghost" size="sm" onClick={() => download("pptx")}><Download className="mr-1 h-4 w-4" />PPTX</Button><Button variant="secondary" size="sm" onClick={() => setPresenting(true)}><MonitorPlay className="mr-1 h-4 w-4" />Apresentar</Button><Button size="sm" onClick={persist} disabled={saving}><Save className="mr-1 h-4 w-4" />{saving ? "Salvando" : "Salvar"}</Button></div>
    </header>
    <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[190px_minmax(0,1fr)_280px]">
      <aside className="flex gap-2 overflow-x-auto border-b p-3 md:block md:space-y-3 md:overflow-y-auto md:border-b-0 md:border-r">
        {model.slides.map((item, index) => <button key={item.id} onClick={() => setSelected(index)} className={`w-36 shrink-0 text-left md:w-full ${selected === index ? "opacity-100" : "opacity-55"}`}><div className={`aspect-video overflow-hidden border bg-card p-2 text-[8px] ${selected === index ? "border-primary" : "border-border"}`}><p className="line-clamp-2 font-semibold">{item.title}</p></div><p className="mt-1 text-xs text-muted-foreground">{index + 1}</p></button>)}
        <Button variant="outline" size="sm" onClick={addSlide} className="shrink-0"><Plus className="mr-1 h-4 w-4" />Slide</Button>
      </aside>
      <main className="grid min-h-0 place-items-center overflow-auto p-4 md:p-8"><div className="w-full max-w-5xl"><SlideCanvas slide={slide} /></div></main>
      <aside className="space-y-4 overflow-y-auto border-t p-4 md:border-l md:border-t-0">
        <div><label className="text-xs font-medium text-muted-foreground">Marcador</label><Input value={slide.eyebrow ?? ""} onChange={(event) => update({ eyebrow: event.target.value })} /></div>
        <div><label className="text-xs font-medium text-muted-foreground">Título</label><Textarea value={slide.title} onChange={(event) => update({ title: event.target.value })} rows={3} /></div>
        <div><label className="text-xs font-medium text-muted-foreground">Texto</label><Textarea value={slide.body ?? ""} onChange={(event) => update({ body: event.target.value })} rows={6} /></div>
        <div><label className="text-xs font-medium text-muted-foreground">Notas do apresentador</label><Textarea value={slide.speakerNotes ?? ""} onChange={(event) => update({ speakerNotes: event.target.value })} rows={4} /></div>
        <Button variant="destructive" size="sm" onClick={removeSlide} disabled={model.slides.length <= 1}><Trash2 className="mr-1 h-4 w-4" />Excluir slide</Button>
      </aside>
    </div>
  </div>;
}
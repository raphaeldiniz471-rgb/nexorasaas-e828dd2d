import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Sparkles, Film, Instagram, Copy, Download, Image as ImageIcon, Video } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { generateCreatives } from "@/lib/creatives-ai.functions";

export const Route = createFileRoute("/_authenticated/criativos")({
  component: CriativosPage,
  head: () => ({ meta: [{ title: "Criativos · Nexora" }] }),
});

type CopyResult = Awaited<ReturnType<typeof generateCreatives>>;
type Aspect = "1:1" | "9:16" | "16:9" | "4:5";
type GeneratedImage = { dataUrl: string; caption: string };

function CriativosPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <header>
        <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-violet-300">
          <Sparkles className="h-3 w-3" /> Cérebro de Criativos Nexora
        </div>
        <h1 className="mt-2 text-3xl font-semibold">Criativos IA — Fotos & Vídeos ultrarrealistas</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Copy, imagens fotorrealistas em alta resolução e storyboards de vídeo prontos para postar. 100% Nexora.
        </p>
      </header>

      <Tabs defaultValue="foto" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="foto"><ImageIcon className="h-4 w-4 mr-1" /> Foto</TabsTrigger>
          <TabsTrigger value="video"><Video className="h-4 w-4 mr-1" /> Vídeo</TabsTrigger>
          <TabsTrigger value="copy"><Sparkles className="h-4 w-4 mr-1" /> Copy</TabsTrigger>
        </TabsList>

        <TabsContent value="foto" className="mt-4">
          <VisualPanel mode="photo" />
        </TabsContent>
        <TabsContent value="video" className="mt-4">
          <VisualPanel mode="video" />
        </TabsContent>
        <TabsContent value="copy" className="mt-4">
          <CopyPanel />
        </TabsContent>
      </Tabs>
    </main>
  );
}

function VisualPanel({ mode }: { mode: "photo" | "video" }) {
  const [prompt, setPrompt] = useState("");
  const [aspect, setAspect] = useState<Aspect>(mode === "video" ? "9:16" : "1:1");
  const [frames, setFrames] = useState(mode === "video" ? 4 : 1);
  const [loading, setLoading] = useState(false);
  const [images, setImages] = useState<GeneratedImage[]>([]);

  const submit = async () => {
    if (!prompt.trim() || prompt.trim().length < 5) {
      toast.error("Descreva o criativo com pelo menos 5 caracteres.");
      return;
    }
    setLoading(true);
    setImages([]);
    try {
      const { data: s } = await supabase.auth.getSession();
      const token = s.session?.access_token;
      if (!token) throw new Error("Sessão expirada. Faça login novamente.");
      const res = await fetch("/api/creative-image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          prompt,
          aspect,
          frames: mode === "video" ? frames : 1,
        }),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        if (res.status === 402) throw new Error("Créditos insuficientes. Recarregue em /creditos.");
        throw new Error(txt || `Erro ${res.status}`);
      }
      const json = (await res.json()) as { images: GeneratedImage[] };
      setImages(json.images);
      toast.success(
        mode === "video"
          ? `${json.images.length} cenas do storyboard geradas!`
          : "Criativo gerado com sucesso!",
      );
    } catch (e) {
      toast.error((e as Error).message || "Falha ao gerar");
    } finally {
      setLoading(false);
    }
  };

  const download = (img: GeneratedImage, idx: number) => {
    const a = document.createElement("a");
    a.href = img.dataUrl;
    a.download = `nexora-${mode}-${Date.now()}-${idx + 1}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <Card className="p-5 space-y-4">
      <div>
        <label className="text-sm font-medium">
          {mode === "photo" ? "Descreva a foto que você quer" : "Descreva o vídeo/reel que você quer"}
        </label>
        <Textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={
            mode === "photo"
              ? "Ex: Foto profissional de uma jovem empreendedora sorrindo, segurando um notebook, escritório moderno com plantas ao fundo, luz natural quente, look casual chique preto e bege…"
              : "Ex: Reel de lançamento de curso de inglês — mulher em casa aprendendo com o app, close no notebook, momento de vitória levantando o café, cena final no aeroporto viajando…"
          }
          className="mt-1 min-h-[140px]"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="text-sm font-medium">Formato</label>
          <div className="mt-1 grid grid-cols-4 gap-1">
            {(["1:1", "9:16", "16:9", "4:5"] as Aspect[]).map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setAspect(a)}
                className={`rounded-md border px-2 py-2 text-xs transition ${aspect === a ? "border-violet-400 bg-violet-500/20" : "border-white/10"}`}
              >
                {a}
              </button>
            ))}
          </div>
        </div>
        {mode === "video" && (
          <div>
            <label className="text-sm font-medium">Cenas do storyboard</label>
            <Input
              type="number"
              min={2}
              max={6}
              value={frames}
              onChange={(e) => setFrames(Math.max(2, Math.min(6, Number(e.target.value) || 2)))}
              className="mt-1"
            />
          </div>
        )}
        <div className="flex items-end">
          <div className="text-xs text-muted-foreground">
            Custo: <span className="text-violet-300 font-semibold">{(mode === "video" ? frames : 1) * 2} créditos</span>
            <br />Ultra HD fotorrealista · pronto para postar
          </div>
        </div>
      </div>

      <Button
        onClick={submit}
        disabled={loading || !prompt.trim()}
        className="w-full bg-gradient-to-r from-violet-500 to-sky-400 text-black hover:opacity-90"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Sparkles className="h-4 w-4 mr-2" />}
        {loading
          ? mode === "video"
            ? `Gerando ${frames} cenas… (pode levar 1-2 min)`
            : "Gerando imagem ultrarrealista…"
          : mode === "photo"
            ? "Gerar foto ultrarrealista"
            : "Gerar storyboard do vídeo"}
      </Button>

      {images.length > 0 && (
        <div className={`grid gap-3 ${images.length === 1 ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"}`}>
          {images.map((img, i) => (
            <div key={i} className="space-y-2">
              <div className="relative rounded-xl overflow-hidden border border-white/10 bg-black/40">
                <img src={img.dataUrl} alt={img.caption} className="w-full h-auto" />
                {mode === "video" && (
                  <Badge className="absolute top-2 left-2 bg-black/70 border border-white/20">
                    Cena {i + 1}
                  </Badge>
                )}
              </div>
              {mode === "video" && (
                <p className="text-xs text-muted-foreground line-clamp-2">{img.caption}</p>
              )}
              <Button size="sm" variant="outline" onClick={() => download(img, i)} className="w-full">
                <Download className="h-3 w-3 mr-1" /> Baixar PNG
              </Button>
            </div>
          ))}
          {mode === "video" && (
            <div className="md:col-span-2 rounded-lg border border-violet-500/30 bg-violet-500/5 p-3 text-xs text-violet-200">
              💡 Baixe todas as cenas e monte o reel no editor de sua preferência (CapCut, Reels nativo, InShot). Cada frame já está em resolução profissional pronta para exportar em 4K.
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function CopyPanel() {
  const run = useServerFn(generateCreatives);
  const [product, setProduct] = useState("");
  const [tone, setTone] = useState("");
  const [variations, setVariations] = useState(3);
  const [platforms, setPlatforms] = useState<("tiktok" | "instagram")[]>(["tiktok", "instagram"]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CopyResult | null>(null);

  const togglePlatform = (p: "tiktok" | "instagram") =>
    setPlatforms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));

  const submit = async () => {
    if (!product.trim() || platforms.length === 0) return;
    setLoading(true);
    setResult(null);
    try {
      const r = await run({ data: { product, tone: tone || undefined, variations, platforms } });
      setResult(r);
      toast.success(`${r.creatives.length} criativos gerados!`);
    } catch (e) {
      toast.error((e as Error).message || "Falha ao gerar criativos");
    } finally {
      setLoading(false);
    }
  };

  const copy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copiado!");
  };

  return (
    <div className="space-y-4">
      <Card className="p-5 space-y-4">
        <div>
          <label className="text-sm font-medium">Produto / Oferta</label>
          <Textarea
            value={product}
            onChange={(e) => setProduct(e.target.value)}
            placeholder="Ex: Curso online de inglês fluente em 6 meses, aulas ao vivo 3x/semana, professor nativo, garantia de 30 dias…"
            className="mt-1 min-h-[120px]"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="text-sm font-medium">Tom (opcional)</label>
            <Input value={tone} onChange={(e) => setTone(e.target.value)} placeholder="urgente, premium…" className="mt-1" />
          </div>
          <div>
            <label className="text-sm font-medium">Variações por plataforma</label>
            <Input
              type="number"
              min={1}
              max={6}
              value={variations}
              onChange={(e) => setVariations(Math.max(1, Math.min(6, Number(e.target.value) || 1)))}
              className="mt-1"
            />
          </div>
          <div>
            <label className="text-sm font-medium">Plataformas</label>
            <div className="mt-1 flex gap-2">
              <button
                type="button"
                onClick={() => togglePlatform("tiktok")}
                className={`flex-1 rounded-md border px-3 py-2 text-sm transition ${platforms.includes("tiktok") ? "border-violet-400 bg-violet-500/20" : "border-white/10"}`}
              >
                <Film className="inline h-4 w-4 mr-1" /> TikTok
              </button>
              <button
                type="button"
                onClick={() => togglePlatform("instagram")}
                className={`flex-1 rounded-md border px-3 py-2 text-sm transition ${platforms.includes("instagram") ? "border-violet-400 bg-violet-500/20" : "border-white/10"}`}
              >
                <Instagram className="inline h-4 w-4 mr-1" /> Instagram
              </button>
            </div>
          </div>
        </div>
        <Button
          onClick={submit}
          disabled={loading || !product.trim() || platforms.length === 0}
          className="w-full bg-gradient-to-r from-violet-500 to-sky-400 text-black hover:opacity-90"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Sparkles className="h-4 w-4 mr-2" />}
          {loading ? "Gerando criativos…" : "Gerar criativos"}
        </Button>
      </Card>

      {result && (
        <div className="space-y-4">
          <Card className="p-5">
            <div className="text-xs uppercase tracking-wider text-violet-300 mb-2">Conceito</div>
            <div className="grid md:grid-cols-3 gap-3 text-sm">
              <div><span className="text-muted-foreground">Big Idea:</span> {result.bigIdea}</div>
              <div><span className="text-muted-foreground">Público:</span> {result.audience}</div>
              <div><span className="text-muted-foreground">Ângulo:</span> {result.angle}</div>
            </div>
          </Card>

          <div className="grid md:grid-cols-2 gap-4">
            {result.creatives.map((c, i) => (
              <Card key={i} className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="capitalize">
                    {c.platform === "tiktok" ? <Film className="h-3 w-3 mr-1" /> : <Instagram className="h-3 w-3 mr-1" />}
                    {c.platform} · {c.format}
                  </Badge>
                  <Button size="sm" variant="ghost" onClick={() => copy(formatCreative(c))}>
                    <Copy className="h-3 w-3" />
                  </Button>
                </div>
                <div>
                  <div className="text-xs uppercase text-muted-foreground">Hook</div>
                  <div className="text-sm font-medium">{c.hook}</div>
                </div>
                <div>
                  <div className="text-xs uppercase text-muted-foreground mb-1">Roteiro</div>
                  <ol className="space-y-2 text-sm">
                    {c.script.map((s, idx) => (
                      <li key={idx} className="border-l-2 border-violet-400/40 pl-3">
                        <div className="text-xs text-muted-foreground">{s.scene}</div>
                        <div>🎙️ {s.narration}</div>
                        {s.onScreenText && <div className="text-violet-300 text-xs">📝 {s.onScreenText}</div>}
                      </li>
                    ))}
                  </ol>
                </div>
                <div>
                  <div className="text-xs uppercase text-muted-foreground">Legenda</div>
                  <pre className="whitespace-pre-wrap text-sm font-sans">{c.caption}</pre>
                </div>
                <div>
                  <div className="text-xs uppercase text-muted-foreground">CTA</div>
                  <div className="text-sm font-semibold text-violet-300">{c.cta}</div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {c.hashtags.map((h) => (
                    <span key={h} className="text-xs text-sky-300">#{h}</span>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function formatCreative(c: CopyResult["creatives"][number]) {
  return `[${c.platform.toUpperCase()} - ${c.format}]
HOOK: ${c.hook}

ROTEIRO:
${c.script.map((s, i) => `${i + 1}. ${s.scene}\n   Narração: ${s.narration}\n   Tela: ${s.onScreenText}`).join("\n")}

LEGENDA:
${c.caption}

CTA: ${c.cta}

${c.hashtags.map((h) => `#${h}`).join(" ")}`;
}

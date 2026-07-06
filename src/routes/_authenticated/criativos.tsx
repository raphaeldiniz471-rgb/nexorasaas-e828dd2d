import { createFileRoute } from "@tanstack/react-router";
import { useState, useRef, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Sparkles, Film, Instagram, Copy, Download, Image as ImageIcon, Video, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { generateCreatives } from "@/lib/creatives-ai.functions";

export const Route = createFileRoute("/_authenticated/criativos")({
  component: CriativosPage,
  head: () => ({ meta: [{ title: "Nexora Creative Engine" }] }),
});

type CopyResult = Awaited<ReturnType<typeof generateCreatives>>;
type Aspect = "1:1" | "9:16" | "16:9" | "4:5";
type Scene = { dataUrl: string; caption: string; narration: string };
type EngineCopy = {
  title: string; headline: string; subheadline: string; description: string;
  caption: string; cta: string; hashtags: string[];
};

const DURATIONS = [5, 10, 15, 20, 30, 45, 60];

function CriativosPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <header className="rounded-2xl border border-violet-500/30 bg-gradient-to-br from-violet-950/60 via-black/40 to-sky-950/40 p-6">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-violet-300">
          <Sparkles className="h-3 w-3" /> Nexora Creative Engine
        </div>
        <h1 className="mt-2 text-3xl font-semibold">Estúdio Criativo Nexora</h1>
        <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
          Uma engine proprietária da Nexora para criar imagens, vídeos, reels, stories, anúncios e copy de marketing em segundos — com identidade, qualidade e performance nível SaaS mundial.
        </p>
      </header>

      <Tabs defaultValue="foto" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="foto"><ImageIcon className="h-4 w-4 mr-1" /> Imagem</TabsTrigger>
          <TabsTrigger value="video"><Video className="h-4 w-4 mr-1" /> Vídeo</TabsTrigger>
          <TabsTrigger value="copy"><Sparkles className="h-4 w-4 mr-1" /> Copy</TabsTrigger>
        </TabsList>

        <TabsContent value="foto" className="mt-4"><PhotoPanel /></TabsContent>
        <TabsContent value="video" className="mt-4"><VideoPanel /></TabsContent>
        <TabsContent value="copy" className="mt-4"><CopyPanel /></TabsContent>
      </Tabs>
    </main>
  );
}

/* ============================= FOTO ============================= */
/* ============================= IMAGEM ============================= */
function PhotoPanel() {
  const [prompt, setPrompt] = useState("");
  const [aspect, setAspect] = useState<Aspect>("1:1");
  const [quality, setQuality] = useState<"HD" | "FullHD" | "2K" | "4K" | "8K">("4K");
  const [niche, setNiche] = useState("");
  const [platform, setPlatform] = useState("");
  const [audience, setAudience] = useState("");
  const [offer, setOffer] = useState("");
  const [cta, setCta] = useState("");
  const [style, setStyle] = useState("");
  const [loading, setLoading] = useState(false);
  const [images, setImages] = useState<Scene[]>([]);
  const [copyOut, setCopyOut] = useState<EngineCopy | null>(null);

  const submit = async () => {
    if (prompt.trim().length < 5) return toast.error("Descreva o criativo com pelo menos 5 caracteres.");
    setLoading(true); setImages([]); setCopyOut(null);
    try {
      const { data: s } = await supabase.auth.getSession();
      const token = s.session?.access_token;
      if (!token) throw new Error("Sessão Nexora expirada.");
      const res = await fetch("/api/creative-image", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          prompt, aspect, mode: "photo", quality,
          niche: niche || undefined, platform: platform || undefined,
          audience: audience || undefined, offer: offer || undefined,
          cta: cta || undefined, style: style || undefined,
        }),
      });
      if (!res.ok) {
        if (res.status === 402) throw new Error("Créditos insuficientes.");
        throw new Error((await res.text()) || "A Nexora Creative Engine falhou. Tente novamente.");
      }
      const json = (await res.json()) as { images: Scene[]; copy?: EngineCopy };
      setImages(json.images);
      if (json.copy) setCopyOut(json.copy);
      toast.success("Criativo gerado pela Nexora Creative Engine!");
    } catch (e) { toast.error((e as Error).message); }
    finally { setLoading(false); }
  };

  return (
    <Card className="p-5 space-y-4">
      <label className="text-sm font-medium">Descreva o criativo</label>
      <Textarea value={prompt} onChange={(e) => setPrompt(e.target.value)}
        placeholder="Ex: Jovem empreendedora sorrindo com notebook, escritório moderno, luz natural quente…"
        className="min-h-[100px]" />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div><label className="text-xs font-medium">Nicho</label>
          <Input value={niche} onChange={(e) => setNiche(e.target.value)} placeholder="Ex: infoproduto, e-commerce…" className="mt-1" /></div>
        <div><label className="text-xs font-medium">Plataforma</label>
          <Input value={platform} onChange={(e) => setPlatform(e.target.value)} placeholder="Instagram, TikTok, Meta Ads…" className="mt-1" /></div>
        <div><label className="text-xs font-medium">Público-alvo</label>
          <Input value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="Ex: mulheres 25-40, empreendedoras" className="mt-1" /></div>
        <div><label className="text-xs font-medium">Oferta</label>
          <Input value={offer} onChange={(e) => setOffer(e.target.value)} placeholder="Ex: Curso 12x R$97" className="mt-1" /></div>
        <div><label className="text-xs font-medium">CTA</label>
          <Input value={cta} onChange={(e) => setCta(e.target.value)} placeholder="Ex: Quero começar hoje" className="mt-1" /></div>
        <div><label className="text-xs font-medium">Estilo visual</label>
          <Input value={style} onChange={(e) => setStyle(e.target.value)} placeholder="cinematográfico, minimal, vibrante…" className="mt-1" /></div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium">Formato</label>
          <div className="mt-1 grid grid-cols-4 gap-1">
            {(["1:1", "9:16", "16:9", "4:5"] as Aspect[]).map((a) => (
              <button key={a} type="button" onClick={() => setAspect(a)}
                className={`rounded-md border px-2 py-2 text-xs ${aspect === a ? "border-violet-400 bg-violet-500/20" : "border-white/10"}`}>{a}</button>
            ))}
          </div>
        </div>
        <div>
          <label className="text-xs font-medium">Qualidade</label>
          <div className="mt-1 grid grid-cols-5 gap-1">
            {(["HD", "FullHD", "2K", "4K", "8K"] as const).map((q) => (
              <button key={q} type="button" onClick={() => setQuality(q)}
                className={`rounded-md border px-1 py-2 text-xs ${quality === q ? "border-violet-400 bg-violet-500/20" : "border-white/10"}`}>{q}</button>
            ))}
          </div>
        </div>
      </div>

      <Button onClick={submit} disabled={loading || !prompt.trim()}
        className="w-full bg-gradient-to-r from-violet-500 to-sky-400 text-black hover:opacity-90">
        {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Sparkles className="h-4 w-4 mr-2" />}
        {loading ? "Nexora Creative Engine gerando…" : "Gerar com a Nexora Creative Engine (2 créditos)"}
      </Button>

      {images[0] && (
        <div className="space-y-2">
          <img src={images[0].dataUrl} alt="" className="w-full rounded-xl border border-white/10" />
          <Button size="sm" variant="outline" onClick={() => downloadDataUrl(images[0].dataUrl, `nexora-${Date.now()}.png`)}>
            <Download className="h-3 w-3 mr-1" /> Baixar imagem
          </Button>
        </div>
      )}

      {copyOut && (
        <Card className="p-4 border-violet-500/30 bg-violet-950/20 space-y-2">
          <div className="text-[11px] uppercase tracking-wider text-violet-300">Copy Nexora</div>
          <div className="text-lg font-semibold">{copyOut.headline}</div>
          <div className="text-sm text-muted-foreground">{copyOut.subheadline}</div>
          <pre className="whitespace-pre-wrap text-sm font-sans">{copyOut.caption}</pre>
          <div className="text-sm"><span className="text-muted-foreground">CTA:</span> <span className="text-violet-300 font-medium">{copyOut.cta}</span></div>
          <div className="flex flex-wrap gap-1">{copyOut.hashtags.map((h) => <span key={h} className="text-xs text-sky-300">#{h}</span>)}</div>
          <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(`${copyOut.caption}\n\nCTA: ${copyOut.cta}\n\n${copyOut.hashtags.map((h) => `#${h}`).join(" ")}`); toast.success("Copy copiada!"); }}>
            <Copy className="h-3 w-3 mr-1" /> Copiar copy
          </Button>
        </Card>
      )}
    </Card>
  );
}

/* ============================= VÍDEO ============================= */
function VideoPanel() {
  const [prompt, setPrompt] = useState("");
  const [aspect, setAspect] = useState<Aspect>("9:16");
  const [duration, setDuration] = useState(15);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceURI, setVoiceURI] = useState<string>("");
  const [rate, setRate] = useState(1.0);
  const [pitch, setPitch] = useState(1.0);
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState("");
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Carrega vozes PT-BR do sistema operacional (nativas)
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const load = () => {
      const all = window.speechSynthesis.getVoices();
      const pt = all.filter((v) => v.lang.toLowerCase().startsWith("pt"));
      const sorted = pt.sort((a, b) => (a.lang.includes("BR") ? -1 : 1) - (b.lang.includes("BR") ? -1 : 1));
      setVoices(sorted);
      if (sorted[0] && !voiceURI) setVoiceURI(sorted[0].voiceURI);
    };
    load();
    window.speechSynthesis.onvoiceschanged = load;
    return () => { window.speechSynthesis.onvoiceschanged = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cost = Math.max(2, Math.min(6, framesFromDuration(duration))) * 2;

  const generate = async () => {
    if (prompt.trim().length < 5) return toast.error("Descreva com pelo menos 5 caracteres.");
    if (voices.length === 0) return toast.error("Nenhuma voz PT-BR encontrada no seu sistema. Instale um pacote de voz PT-BR nas configurações do sistema operacional.");
    setLoading(true); setScenes([]); setVideoUrl(null);
    try {
      const { data: s } = await supabase.auth.getSession();
      const token = s.session?.access_token;
      if (!token) throw new Error("Sessão expirada.");

      setPhase("Escrevendo roteiro e gerando cenas ultrarrealistas…");
      const res = await fetch("/api/creative-image", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ prompt, aspect, mode: "video", duration }),
      });
      if (!res.ok) {
        if (res.status === 402) throw new Error("Créditos insuficientes.");
        throw new Error((await res.text()) || `Erro ${res.status}`);
      }
      const json = (await res.json()) as { images: Scene[]; duration: number };
      setScenes(json.images);

      setPhase("Montando vídeo com legendas queimadas em sincronia…");
      const perScene = Math.max(2, json.duration / json.images.length);
      const url = await composeVideo({
        scenes: json.images,
        secondsPerScene: perScene,
        canvas: canvasRef.current!,
      });
      setVideoUrl(url);
      toast.success("Vídeo pronto! Clique em 'Reproduzir com dublagem' para ouvir.");
    } catch (e) { toast.error((e as Error).message); }
    finally { setLoading(false); setPhase(""); }
  };

  const playWithNarration = () => {
    if (!scenes.length) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const voice = voices.find((v) => v.voiceURI === voiceURI) ?? voices[0];
    scenes.forEach((sc) => {
      if (!sc.narration.trim()) return;
      const u = new SpeechSynthesisUtterance(sc.narration);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = rate;
      u.pitch = pitch;
      synth.speak(u);
    });
  };

  const stopNarration = () => window.speechSynthesis.cancel();

  const [w, h] = aspectToSize(aspect);

  return (
    <Card className="p-5 space-y-4">
      <label className="text-sm font-medium">Descreva o vídeo/reel</label>
      <Textarea value={prompt} onChange={(e) => setPrompt(e.target.value)}
        placeholder="Ex: Reel de lançamento do meu curso de inglês — mulher estudando no app, momento de vitória, cena final no aeroporto…"
        className="min-h-[120px]" />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div>
          <label className="text-xs font-medium">Formato</label>
          <div className="mt-1 grid grid-cols-4 gap-1">
            {(["1:1", "9:16", "16:9", "4:5"] as Aspect[]).map((a) => (
              <button key={a} type="button" onClick={() => setAspect(a)}
                className={`rounded-md border px-1 py-2 text-xs ${aspect === a ? "border-violet-400 bg-violet-500/20" : "border-white/10"}`}>{a}</button>
            ))}
          </div>
        </div>
        <div>
          <label className="text-xs font-medium">Duração</label>
          <select value={duration} onChange={(e) => setDuration(Number(e.target.value))}
            className="mt-1 w-full rounded-md border border-white/10 bg-black/40 px-2 py-2 text-sm">
            {DURATIONS.map((d) => <option key={d} value={d}>{d} segundos</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium">Voz PT-BR (nativa do sistema)</label>
          <select value={voiceURI} onChange={(e) => setVoiceURI(e.target.value)}
            className="mt-1 w-full rounded-md border border-white/10 bg-black/40 px-2 py-2 text-sm">
            {voices.length === 0 && <option value="">Nenhuma voz PT-BR instalada</option>}
            {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium">Velocidade {rate.toFixed(2)}x · Tom {pitch.toFixed(2)}</label>
          <Input type="range" min={0.7} max={1.3} step={0.05} value={rate}
            onChange={(e) => setRate(Number(e.target.value))} className="mt-2" />
          <Input type="range" min={0.6} max={1.4} step={0.05} value={pitch}
            onChange={(e) => setPitch(Number(e.target.value))} className="mt-1" />
        </div>
      </div>

      <div className="text-xs text-muted-foreground">
        Custo: <span className="text-violet-300 font-semibold">{cost} créditos</span> · dublagem nativa do sistema (grátis, ilimitada) · vídeo montado no navegador com legendas queimadas
      </div>

      <Button onClick={generate} disabled={loading || !prompt.trim()}
        className="w-full bg-gradient-to-r from-violet-500 to-sky-400 text-black hover:opacity-90">
        {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Video className="h-4 w-4 mr-2" />}
        {loading ? phase || "Gerando…" : "Gerar vídeo completo"}
      </Button>

      <canvas ref={canvasRef} width={w} height={h} className="hidden" />

      {videoUrl && (
        <div className="space-y-2">
          <video src={videoUrl} controls loop playsInline className="w-full rounded-xl border border-violet-500/40 bg-black" />
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={playWithNarration} className="bg-violet-500 hover:bg-violet-600">
              <Volume2 className="h-4 w-4 mr-2" /> Reproduzir com dublagem
            </Button>
            <Button variant="outline" onClick={stopNarration}>Parar narração</Button>
          </div>
          <Button variant="outline" className="w-full"
            onClick={() => downloadUrl(videoUrl, `nexora-video-${Date.now()}.webm`)}>
            <Download className="h-4 w-4 mr-2" /> Baixar vídeo (WebM com legendas)
          </Button>
          <p className="text-xs text-muted-foreground">
            🎙️ Dublagem 100% Nexora usando as vozes PT-BR nativas do seu sistema operacional. As legendas ficam gravadas no vídeo baixado; para incluir a voz no arquivo final, grave a tela enquanto reproduz com dublagem (OBS, CapCut ou gravador de tela do celular).
          </p>
        </div>
      )}

      {scenes.length > 0 && !videoUrl && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mt-2">
          {scenes.map((s, i) => (
            <div key={i} className="rounded-lg overflow-hidden border border-white/10">
              <img src={s.dataUrl} className="w-full aspect-square object-cover" alt="" />
              <div className="p-2 text-[10px] text-muted-foreground line-clamp-2">🎙️ {s.narration}</div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function framesFromDuration(d: number) {
  if (d <= 5) return 2; if (d <= 10) return 3; if (d <= 15) return 4;
  if (d <= 20) return 5; return 6;
}
function aspectToSize(a: Aspect): [number, number] {
  if (a === "9:16") return [720, 1280];
  if (a === "16:9") return [1280, 720];
  if (a === "4:5") return [1024, 1280];
  return [1024, 1024];
}

async function composeVideo(opts: {
  scenes: Scene[];
  secondsPerScene: number;
  canvas: HTMLCanvasElement;
}): Promise<string> {
  const { scenes, secondsPerScene, canvas } = opts;
  const ctx = canvas.getContext("2d")!;
  const imgs = await Promise.all(scenes.map((s) => loadImage(s.dataUrl)));

  const stream = canvas.captureStream(30);
  const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
    ? "video/webm;codecs=vp9"
    : "video/webm";
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
  });

  recorder.start();
  const dur = secondsPerScene * 1000;

  for (let i = 0; i < imgs.length; i++) {
    const img = imgs[i];
    const narration = scenes[i].narration;
    const sceneStart = performance.now();
    await new Promise<void>((resolve) => {
      const draw = () => {
        const t = (performance.now() - sceneStart) / dur;
        if (t >= 1) return resolve();
        const zoom = 1 + 0.08 * t;
        const cw = canvas.width, ch = canvas.height;
        const iw = img.width, ih = img.height;
        const scale = Math.max(cw / iw, ch / ih) * zoom;
        const dw = iw * scale, dh = ih * scale;
        const dx = (cw - dw) / 2 + (i % 2 === 0 ? -1 : 1) * 20 * t;
        const dy = (ch - dh) / 2;
        ctx.fillStyle = "#000"; ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(img, dx, dy, dw, dh);

        // Legenda queimada
        if (narration) drawSubtitle(ctx, narration, cw, ch);

        // Fade in/out
        const fade = t < 0.08 ? t / 0.08 : t > 0.92 ? (1 - t) / 0.08 : 1;
        if (fade < 1) {
          ctx.fillStyle = `rgba(0,0,0,${1 - fade})`;
          ctx.fillRect(0, 0, cw, ch);
        }
        requestAnimationFrame(draw);
      };
      draw();
    });
  }

  await new Promise((r) => setTimeout(r, 300));
  recorder.stop();
  const blob = await done;
  return URL.createObjectURL(blob);
}

function drawSubtitle(ctx: CanvasRenderingContext2D, text: string, cw: number, ch: number) {
  const fontSize = Math.max(24, Math.round(cw * 0.038));
  ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const maxWidth = cw * 0.86;
  const lines = wrapText(ctx, text, maxWidth);
  const lineH = fontSize * 1.25;
  const totalH = lines.length * lineH;
  const startY = ch - totalH - fontSize;
  // Fundo semi-transparente
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  const padX = fontSize * 0.6, padY = fontSize * 0.35;
  ctx.fillRect((cw - maxWidth) / 2 - padX, startY - lineH / 2 - padY, maxWidth + padX * 2, totalH + padY * 2);
  // Texto
  ctx.fillStyle = "#fff";
  ctx.shadowColor = "rgba(0,0,0,0.9)";
  ctx.shadowBlur = 4;
  lines.forEach((ln, i) => ctx.fillText(ln, cw / 2, startY + i * lineH));
  ctx.shadowBlur = 0;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current); current = w;
    } else current = test;
  }
  if (current) lines.push(current);
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
function downloadDataUrl(dataUrl: string, name: string) {
  const a = document.createElement("a");
  a.href = dataUrl; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
}
function downloadUrl(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
}

/* ============================= COPY ============================= */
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
    setLoading(true); setResult(null);
    try {
      const r = await run({ data: { product, tone: tone || undefined, variations, platforms } });
      setResult(r); toast.success(`${r.creatives.length} criativos gerados!`);
    } catch (e) { toast.error((e as Error).message || "Falha"); }
    finally { setLoading(false); }
  };
  const copy = (t: string) => { navigator.clipboard.writeText(t); toast.success("Copiado!"); };

  return (
    <div className="space-y-4">
      <Card className="p-5 space-y-4">
        <label className="text-sm font-medium">Produto / Oferta</label>
        <Textarea value={product} onChange={(e) => setProduct(e.target.value)}
          placeholder="Ex: Curso online de inglês fluente em 6 meses…" className="min-h-[120px]" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div><label className="text-sm font-medium">Tom (opcional)</label>
            <Input value={tone} onChange={(e) => setTone(e.target.value)} placeholder="urgente, premium…" className="mt-1" /></div>
          <div><label className="text-sm font-medium">Variações</label>
            <Input type="number" min={1} max={6} value={variations}
              onChange={(e) => setVariations(Math.max(1, Math.min(6, Number(e.target.value) || 1)))} className="mt-1" /></div>
          <div><label className="text-sm font-medium">Plataformas</label>
            <div className="mt-1 flex gap-2">
              <button type="button" onClick={() => togglePlatform("tiktok")}
                className={`flex-1 rounded-md border px-3 py-2 text-sm ${platforms.includes("tiktok") ? "border-violet-400 bg-violet-500/20" : "border-white/10"}`}>
                <Film className="inline h-4 w-4 mr-1" /> TikTok</button>
              <button type="button" onClick={() => togglePlatform("instagram")}
                className={`flex-1 rounded-md border px-3 py-2 text-sm ${platforms.includes("instagram") ? "border-violet-400 bg-violet-500/20" : "border-white/10"}`}>
                <Instagram className="inline h-4 w-4 mr-1" /> Instagram</button>
            </div></div>
        </div>
        <Button onClick={submit} disabled={loading || !product.trim() || platforms.length === 0}
          className="w-full bg-gradient-to-r from-violet-500 to-sky-400 text-black hover:opacity-90">
          {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Sparkles className="h-4 w-4 mr-2" />}
          {loading ? "Gerando…" : "Gerar criativos"}
        </Button>
      </Card>
      {result && (
        <div className="space-y-4">
          <Card className="p-5"><div className="text-xs uppercase tracking-wider text-violet-300 mb-2">Conceito</div>
            <div className="grid md:grid-cols-3 gap-3 text-sm">
              <div><span className="text-muted-foreground">Big Idea:</span> {result.bigIdea}</div>
              <div><span className="text-muted-foreground">Público:</span> {result.audience}</div>
              <div><span className="text-muted-foreground">Ângulo:</span> {result.angle}</div>
            </div></Card>
          <div className="grid md:grid-cols-2 gap-4">
            {result.creatives.map((c, i) => (
              <Card key={i} className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="capitalize">
                    {c.platform === "tiktok" ? <Film className="h-3 w-3 mr-1" /> : <Instagram className="h-3 w-3 mr-1" />}
                    {c.platform} · {c.format}
                  </Badge>
                  <Button size="sm" variant="ghost" onClick={() => copy(fmt(c))}><Copy className="h-3 w-3" /></Button>
                </div>
                <div><div className="text-xs uppercase text-muted-foreground">Hook</div><div className="text-sm font-medium">{c.hook}</div></div>
                <div><div className="text-xs uppercase text-muted-foreground mb-1">Roteiro</div>
                  <ol className="space-y-2 text-sm">{c.script.map((s, idx) => (
                    <li key={idx} className="border-l-2 border-violet-400/40 pl-3">
                      <div className="text-xs text-muted-foreground">{s.scene}</div>
                      <div>🎙️ {s.narration}</div>
                      {s.onScreenText && <div className="text-violet-300 text-xs">📝 {s.onScreenText}</div>}
                    </li>))}</ol></div>
                <div><div className="text-xs uppercase text-muted-foreground">Legenda</div>
                  <pre className="whitespace-pre-wrap text-sm font-sans">{c.caption}</pre></div>
                <div><div className="text-xs uppercase text-muted-foreground">CTA</div>
                  <div className="text-sm font-semibold text-violet-300">{c.cta}</div></div>
                <div className="flex flex-wrap gap-1">{c.hashtags.map((h) => <span key={h} className="text-xs text-sky-300">#{h}</span>)}</div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
function fmt(c: CopyResult["creatives"][number]) {
  return `[${c.platform.toUpperCase()} - ${c.format}]\nHOOK: ${c.hook}\n\nROTEIRO:\n${c.script.map((s, i) => `${i + 1}. ${s.scene}\n   Narração: ${s.narration}\n   Tela: ${s.onScreenText}`).join("\n")}\n\nLEGENDA:\n${c.caption}\n\nCTA: ${c.cta}\n\n${c.hashtags.map((h) => `#${h}`).join(" ")}`;
}

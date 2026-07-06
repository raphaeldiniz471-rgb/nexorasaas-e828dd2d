import { createFileRoute } from "@tanstack/react-router";
import { useState, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Sparkles, Film, Instagram, Copy, Download, Image as ImageIcon, Video, Play } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { generateCreatives } from "@/lib/creatives-ai.functions";

export const Route = createFileRoute("/_authenticated/criativos")({
  component: CriativosPage,
  head: () => ({ meta: [{ title: "Criativos · Nexora" }] }),
});

type CopyResult = Awaited<ReturnType<typeof generateCreatives>>;
type Aspect = "1:1" | "9:16" | "16:9" | "4:5";
type Scene = { dataUrl: string; caption: string; narration: string };

const VOICES: Array<{ id: string; label: string; desc: string }> = [
  { id: "nova", label: "Nova", desc: "Feminina jovem, energética" },
  { id: "shimmer", label: "Shimmer", desc: "Feminina suave, acolhedora" },
  { id: "coral", label: "Coral", desc: "Feminina profissional" },
  { id: "sage", label: "Sage", desc: "Feminina madura, confiante" },
  { id: "ballad", label: "Ballad", desc: "Feminina emocional" },
  { id: "alloy", label: "Alloy", desc: "Neutra versátil" },
  { id: "echo", label: "Echo", desc: "Masculina jovem" },
  { id: "onyx", label: "Onyx", desc: "Masculina grave, autoridade" },
  { id: "ash", label: "Ash", desc: "Masculina natural" },
  { id: "verse", label: "Verse", desc: "Masculina expressiva" },
  { id: "fable", label: "Fable", desc: "Narrador de história" },
];

const DURATIONS = [5, 10, 15, 20, 30, 45, 60];

function CriativosPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <header>
        <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-violet-300">
          <Sparkles className="h-3 w-3" /> Cérebro de Criativos Nexora
        </div>
        <h1 className="mt-2 text-3xl font-semibold">Criativos IA — Foto & Vídeo autônomos</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Fotos ultrarrealistas e vídeos completos com dublagem PT-BR — 100% Nexora, sem depender de nenhuma outra IA.
        </p>
      </header>

      <Tabs defaultValue="foto" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="foto"><ImageIcon className="h-4 w-4 mr-1" /> Foto</TabsTrigger>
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
function PhotoPanel() {
  const [prompt, setPrompt] = useState("");
  const [aspect, setAspect] = useState<Aspect>("1:1");
  const [loading, setLoading] = useState(false);
  const [images, setImages] = useState<Scene[]>([]);

  const submit = async () => {
    if (prompt.trim().length < 5) return toast.error("Descreva com pelo menos 5 caracteres.");
    setLoading(true); setImages([]);
    try {
      const { data: s } = await supabase.auth.getSession();
      const token = s.session?.access_token;
      if (!token) throw new Error("Sessão expirada.");
      const res = await fetch("/api/creative-image", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ prompt, aspect, mode: "photo" }),
      });
      if (!res.ok) {
        if (res.status === 402) throw new Error("Créditos insuficientes.");
        throw new Error((await res.text()) || `Erro ${res.status}`);
      }
      const json = (await res.json()) as { images: Scene[] };
      setImages(json.images);
      toast.success("Foto gerada!");
    } catch (e) { toast.error((e as Error).message); }
    finally { setLoading(false); }
  };

  return (
    <Card className="p-5 space-y-4">
      <label className="text-sm font-medium">Descreva a foto</label>
      <Textarea value={prompt} onChange={(e) => setPrompt(e.target.value)}
        placeholder="Ex: Jovem empreendedora sorrindo com notebook, escritório moderno, luz natural quente…"
        className="min-h-[120px]" />
      <div>
        <label className="text-sm font-medium">Formato</label>
        <div className="mt-1 grid grid-cols-4 gap-1 max-w-xs">
          {(["1:1", "9:16", "16:9", "4:5"] as Aspect[]).map((a) => (
            <button key={a} type="button" onClick={() => setAspect(a)}
              className={`rounded-md border px-2 py-2 text-xs ${aspect === a ? "border-violet-400 bg-violet-500/20" : "border-white/10"}`}>{a}</button>
          ))}
        </div>
      </div>
      <Button onClick={submit} disabled={loading || !prompt.trim()}
        className="w-full bg-gradient-to-r from-violet-500 to-sky-400 text-black hover:opacity-90">
        {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Sparkles className="h-4 w-4 mr-2" />}
        {loading ? "Gerando…" : "Gerar foto ultrarrealista (2 créditos)"}
      </Button>
      {images[0] && (
        <div className="space-y-2">
          <img src={images[0].dataUrl} alt="" className="w-full rounded-xl border border-white/10" />
          <Button size="sm" variant="outline" onClick={() => downloadDataUrl(images[0].dataUrl, `nexora-foto-${Date.now()}.png`)}>
            <Download className="h-3 w-3 mr-1" /> Baixar PNG
          </Button>
        </div>
      )}
    </Card>
  );
}

/* ============================= VÍDEO ============================= */
function VideoPanel() {
  const [prompt, setPrompt] = useState("");
  const [aspect, setAspect] = useState<Aspect>("9:16");
  const [duration, setDuration] = useState(15);
  const [voice, setVoice] = useState("nova");
  const [speed, setSpeed] = useState(1.0);
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState("");
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const cost = Math.max(2, Math.min(6, framesFromDuration(duration))) * 2;

  const generate = async () => {
    if (prompt.trim().length < 5) return toast.error("Descreva com pelo menos 5 caracteres.");
    setLoading(true); setScenes([]); setVideoUrl(null);
    try {
      const { data: s } = await supabase.auth.getSession();
      const token = s.session?.access_token;
      if (!token) throw new Error("Sessão expirada.");

      // 1. Roteiro + storyboard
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

      // 2. Dublagem PT-BR de cada cena
      setPhase("Dublando narração em português brasileiro…");
      const audios: HTMLAudioElement[] = [];
      const durations: number[] = [];
      for (let i = 0; i < json.images.length; i++) {
        const sc = json.images[i];
        if (!sc.narration.trim()) {
          audios.push(null as unknown as HTMLAudioElement);
          durations.push(json.duration / json.images.length);
          continue;
        }
        const ttsRes = await fetch("/api/creative-tts", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ text: sc.narration, voice, speed }),
        });
        if (!ttsRes.ok) throw new Error(`Dublagem cena ${i + 1} falhou`);
        const blob = await ttsRes.blob();
        const url = URL.createObjectURL(blob);
        const a = new Audio(url);
        await new Promise<void>((r) => { a.addEventListener("loadedmetadata", () => r(), { once: true }); a.load(); });
        audios.push(a);
        durations.push(Math.max(a.duration, 1.2));
      }

      // 3. Montagem do vídeo (Canvas + Audio + MediaRecorder)
      setPhase("Montando o vídeo final em alta resolução…");
      const url = await composeVideo({
        scenes: json.images, audios, durations, aspect, canvas: canvasRef.current!,
      });
      setVideoUrl(url);
      toast.success("Vídeo pronto!");
    } catch (e) { toast.error((e as Error).message); }
    finally { setLoading(false); setPhase(""); }
  };

  const [w, h] = aspectToSize(aspect);

  return (
    <Card className="p-5 space-y-4">
      <label className="text-sm font-medium">Descreva o vídeo/reel que você quer</label>
      <Textarea value={prompt} onChange={(e) => setPrompt(e.target.value)}
        placeholder="Ex: Reel de lançamento do meu curso de inglês em 6 meses — mulher estudando no app, momento de vitória, cena final no aeroporto viajando…"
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
          <label className="text-xs font-medium">Voz PT-BR</label>
          <select value={voice} onChange={(e) => setVoice(e.target.value)}
            className="mt-1 w-full rounded-md border border-white/10 bg-black/40 px-2 py-2 text-sm">
            {VOICES.map((v) => <option key={v.id} value={v.id}>{v.label} — {v.desc}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium">Velocidade: {speed.toFixed(2)}x</label>
          <Input type="range" min={0.7} max={1.3} step={0.05} value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))} className="mt-2" />
        </div>
      </div>

      <div className="text-xs text-muted-foreground">
        Custo: <span className="text-violet-300 font-semibold">{cost} créditos</span> · dublagem grátis · vídeo montado direto no navegador
      </div>

      <Button onClick={generate} disabled={loading || !prompt.trim()}
        className="w-full bg-gradient-to-r from-violet-500 to-sky-400 text-black hover:opacity-90">
        {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Video className="h-4 w-4 mr-2" />}
        {loading ? phase || "Gerando…" : "Gerar vídeo completo com dublagem"}
      </Button>

      <canvas ref={canvasRef} width={w} height={h} className="hidden" />

      {videoUrl && (
        <div className="space-y-2">
          <video src={videoUrl} controls autoPlay loop className="w-full rounded-xl border border-violet-500/40 bg-black" />
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1"
              onClick={() => downloadUrl(videoUrl, `nexora-video-${Date.now()}.webm`)}>
              <Download className="h-4 w-4 mr-2" /> Baixar vídeo (WebM)
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            💡 WebM pode ser postado direto no Reels/TikTok. Se seu editor exigir MP4, converta em capcut.com ou cloudconvert.com em 10 segundos.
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
  audios: HTMLAudioElement[];
  durations: number[];
  aspect: Aspect;
  canvas: HTMLCanvasElement;
}): Promise<string> {
  const { scenes, audios, durations, canvas } = opts;
  const ctx = canvas.getContext("2d")!;

  // Pré-carrega imagens
  const imgs = await Promise.all(scenes.map((s) => loadImage(s.dataUrl)));

  // MediaStream do canvas + áudio
  const videoStream = canvas.captureStream(30);
  const audioCtx = new AudioContext();
  const dest = audioCtx.createMediaStreamDestination();
  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
    ? "video/webm;codecs=vp9,opus"
    : "video/webm";
  const recorder = new MediaRecorder(combinedStream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
  });

  recorder.start();
  const startedAt = performance.now();

  for (let i = 0; i < imgs.length; i++) {
    const img = imgs[i];
    const dur = durations[i] * 1000;
    const audio = audios[i];
    // Roteia áudio para o MediaStreamDestination
    if (audio) {
      audio.currentTime = 0;
      const src = audioCtx.createMediaElementSource(audio);
      src.connect(dest);
      src.connect(audioCtx.destination); // preview
      audio.play().catch(() => {});
    }

    const sceneStart = performance.now();
    await new Promise<void>((resolve) => {
      const draw = () => {
        const t = (performance.now() - sceneStart) / dur;
        if (t >= 1) return resolve();
        // Ken Burns: zoom lento + pan
        const zoom = 1 + 0.08 * t;
        const cw = canvas.width, ch = canvas.height;
        const iw = img.width, ih = img.height;
        const scale = Math.max(cw / iw, ch / ih) * zoom;
        const dw = iw * scale, dh = ih * scale;
        const dx = (cw - dw) / 2 + (i % 2 === 0 ? -1 : 1) * 20 * t;
        const dy = (ch - dh) / 2;
        ctx.fillStyle = "#000"; ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(img, dx, dy, dw, dh);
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

  // Garante flush final
  await new Promise((r) => setTimeout(r, 300));
  recorder.stop();
  const blob = await done;
  audioCtx.close().catch(() => {});
  console.log(`[nexora-video] renderizado em ${((performance.now() - startedAt) / 1000).toFixed(1)}s`);
  return URL.createObjectURL(blob);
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

import { createFileRoute } from "@tanstack/react-router";
import { useState, useRef, useEffect } from "react";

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

/** Nexora Creative Engine — chamada síncrona (sem fila). */
async function runCreativeJob(
  token: string,
  body: unknown,
  onPhase?: (msg: string) => void,
): Promise<{
  images: Scene[];
  duration: number;
  copy?: EngineCopy;
  audio?: { dataUrl: string; mime: string } | null;
  script?: string;
}> {
  onPhase?.("Renderizando cenas ultrarrealistas…");
  const res = await fetch("/api/creative-image", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    if (res.status === 402) throw new Error("Créditos insuficientes.");
    throw new Error((await res.text()) || `Erro ${res.status}`);
  }
  const data = (await res.json()) as {
    status: "done";
    result: {
      images: Scene[];
      duration: number;
      copy?: EngineCopy;
      audio?: { dataUrl: string; mime: string } | null;
      script?: string;
    };
  };
  return data.result;
}



export function CriativosPage() {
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
  const eta = useEta(loading, 18);


  const submit = async () => {
    if (prompt.trim().length < 5) return toast.error("Descreva o criativo com pelo menos 5 caracteres.");
    setLoading(true); setImages([]); setCopyOut(null);
    try {
      const { data: s } = await supabase.auth.getSession();
      const token = s.session?.access_token;
      if (!token) throw new Error("Sessão Nexora expirada.");
      const json = await runCreativeJob(token, {
        prompt, aspect, mode: "photo", quality,
        niche: niche || undefined, platform: platform || undefined,
        audience: audience || undefined, offer: offer || undefined,
        cta: cta || undefined, style: style || undefined,
      });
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
        {loading ? `Nexora Creative Engine gerando… ~${eta}s` : "Gerar com a Nexora Creative Engine (2 créditos)"}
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
type NexoraVoice = "alloy" | "echo" | "fable" | "onyx" | "nova" | "shimmer";
const NEXORA_VOICES: { id: NexoraVoice; label: string }[] = [
  { id: "nova", label: "Nova · feminina moderna" },
  { id: "shimmer", label: "Shimmer · feminina suave" },
  { id: "alloy", label: "Alloy · neutra" },
  { id: "fable", label: "Fable · narrativa" },
  { id: "echo", label: "Echo · masculina" },
  { id: "onyx", label: "Onyx · masculina grave" },
];

function VideoPanel() {
  const [prompt, setPrompt] = useState("");
  const [aspect, setAspect] = useState<Aspect>("9:16");
  const [duration, setDuration] = useState(15);
  const [voice, setVoice] = useState<NexoraVoice>("nova");
  const [offer, setOffer] = useState("");
  const [cta, setCta] = useState("");
  const [audience, setAudience] = useState("");
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState("");
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoExt, setVideoExt] = useState<"mp4" | "webm">("mp4");
  const [copyOut, setCopyOut] = useState<EngineCopy | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const etaBase = Math.max(20, framesFromDuration(duration) * 10 + duration + 6);
  const eta = useEta(loading, etaBase);

  const cost = framesFromDuration(duration) * 2;


  const generate = async () => {
    if (prompt.trim().length < 5) return toast.error("Descreva com pelo menos 5 caracteres.");
    setLoading(true); setVideoUrl(null); setCopyOut(null);
    try {
      const { data: s } = await supabase.auth.getSession();
      const token = s.session?.access_token;
      if (!token) throw new Error("Sessão expirada.");

      setPhase("Escrevendo roteiro e gerando cenas ultrarrealistas…");
      const json = await runCreativeJob(
        token,
        {
          prompt, aspect, mode: "video", duration, voice,
          offer: offer || undefined,
          cta: cta || undefined,
          audience: audience || undefined,
        },
        setPhase,
      );
      if (json.copy) setCopyOut(json.copy);


      setPhase("Montando vídeo profissional com voz e legendas em sincronia…");
      const { url, ext } = await composeVideo({
        scenes: json.images,
        targetDuration: duration,
        audioDataUrl: json.audio?.dataUrl ?? null,
        script: json.script ?? "",
        canvas: canvasRef.current!,
      });
      setVideoUrl(url);
      setVideoExt(ext);
      toast.success("Vídeo profissional Nexora pronto!");
    } catch (e) { toast.error((e as Error).message); }
    finally { setLoading(false); setPhase(""); }
  };


  const [w, h] = aspectToSize(aspect);

  return (
    <Card className="p-5 space-y-4">
      <label className="text-sm font-medium">Descreva o vídeo/reel</label>
      <Textarea value={prompt} onChange={(e) => setPrompt(e.target.value)}
        placeholder="Ex: Reel de lançamento do meu curso de inglês — mulher estudando no app, momento de vitória, cena final no aeroporto…"
        className="min-h-[120px]" />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div><label className="text-xs font-medium">Público-alvo</label>
          <Input value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="Ex: mulheres 25-40" className="mt-1" /></div>
        <div><label className="text-xs font-medium">Oferta</label>
          <Input value={offer} onChange={(e) => setOffer(e.target.value)} placeholder="Ex: Curso 12x R$97" className="mt-1" /></div>
        <div><label className="text-xs font-medium">CTA</label>
          <Input value={cta} onChange={(e) => setCta(e.target.value)} placeholder="Ex: Comece hoje" className="mt-1" /></div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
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
          <label className="text-xs font-medium">Voz Nexora (PT-BR)</label>
          <select value={voice} onChange={(e) => setVoice(e.target.value as NexoraVoice)}
            className="mt-1 w-full rounded-md border border-white/10 bg-black/40 px-2 py-2 text-sm">
            {NEXORA_VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
          </select>
        </div>
      </div>

      <div className="text-xs text-muted-foreground">
        Custo: <span className="text-violet-300 font-semibold">{cost} créditos</span> · voz Nexora sintetizada, legendas queimadas e trilha em um único vídeo final.
      </div>

      <Button onClick={generate} disabled={loading || !prompt.trim()}
        className="w-full bg-gradient-to-r from-violet-500 to-sky-400 text-black hover:opacity-90">
        {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Video className="h-4 w-4 mr-2" />}
        {loading ? `${phase || "Gerando…"} ~${eta}s` : `Gerar vídeo profissional (~${etaBase}s)`}
      </Button>

      <canvas ref={canvasRef} width={w} height={h} className="hidden" />

      {videoUrl && (
        <div className="space-y-2">
          <video src={videoUrl} controls className="w-full rounded-xl border border-white/10" />
          <Button variant="outline" className="w-full"
            onClick={() => downloadUrl(videoUrl, `nexora-video-${Date.now()}.${videoExt}`)}>
            <Download className="h-4 w-4 mr-2" /> Baixar vídeo ({videoExt.toUpperCase()})
          </Button>
        </div>

      )}

      {copyOut && (
        <Card className="p-4 border-violet-500/30 bg-violet-950/20 space-y-2">
          <div className="text-[11px] uppercase tracking-wider text-violet-300">Descrição pronta para postar</div>
          <pre className="whitespace-pre-wrap text-sm font-sans">{copyOut.caption}</pre>
          <div className="text-sm"><span className="text-muted-foreground">CTA:</span> <span className="text-violet-300 font-medium">{copyOut.cta}</span></div>
          <div className="flex flex-wrap gap-1">{copyOut.hashtags.map((h) => <span key={h} className="text-xs text-sky-300">#{h}</span>)}</div>
          <Button size="sm" variant="ghost" onClick={() => {
            navigator.clipboard.writeText(`${copyOut.caption}\n\nCTA: ${copyOut.cta}\n\n${copyOut.hashtags.map((h) => `#${h}`).join(" ")}`);
            toast.success("Descrição copiada!");
          }}>
            <Copy className="h-3 w-3 mr-1" /> Copiar descrição + hashtags
          </Button>
        </Card>
      )}
    </Card>
  );
}

function useEta(active: boolean, base: number) {
  const [left, setLeft] = useState(base);
  useEffect(() => {
    if (!active) { setLeft(base); return; }
    setLeft(base);
    const id = setInterval(() => setLeft((s) => (s > 1 ? s - 1 : 1)), 1000);
    return () => clearInterval(id);
  }, [active, base]);
  return left;
}


function framesFromDuration(d: number) {
  return Math.max(2, Math.min(15, Math.ceil(d / 4)));
}
function aspectToSize(a: Aspect): [number, number] {
  if (a === "9:16") return [720, 1280];
  if (a === "16:9") return [1280, 720];
  if (a === "4:5") return [1024, 1280];
  return [1024, 1024];
}

async function composeVideo(opts: {
  scenes: Scene[];
  targetDuration: number;
  audioDataUrl: string | null;
  script?: string;
  canvas: HTMLCanvasElement;
}): Promise<{ url: string; ext: "mp4" | "webm" }> {

  const { scenes, targetDuration, audioDataUrl, script, canvas } = opts;
  const ctx = canvas.getContext("2d", { alpha: false })!;

  // Narração: prioridade 1 = áudio pronto (dataUrl); prioridade 2 = SpeechSynthesis
  // nativa do navegador (Cérebro Nexora, zero IA externa, zero créditos).
  let audioEl: HTMLAudioElement | null = null;
  const totalSeconds = targetDuration;
  const audioTracks: MediaStreamTrack[] = [];
  const audioCtx = audioDataUrl
    ? new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    : null;

  if (audioDataUrl && audioCtx) {
    audioEl = new Audio();
    audioEl.src = audioDataUrl;
    audioEl.crossOrigin = "anonymous";
    await new Promise<void>((resolve, reject) => {
      audioEl!.onloadedmetadata = () => resolve();
      audioEl!.onerror = () => reject(new Error("Falha ao carregar voz"));
    });
    const voiceDuration = Number.isFinite(audioEl.duration) && audioEl.duration > 0 ? audioEl.duration : totalSeconds;
    audioEl.playbackRate = Math.max(0.25, Math.min(4, voiceDuration / totalSeconds));
    await audioCtx.resume().catch(() => {});
    const source = audioCtx.createMediaElementSource(audioEl);
    const dest = audioCtx.createMediaStreamDestination();
    source.connect(dest);
    source.connect(audioCtx.destination);
    dest.stream.getAudioTracks().forEach((t) => audioTracks.push(t));
  }

  const videoStream = canvas.captureStream(30);
  const combined = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...audioTracks,
  ]);

  // Prefere MP4 quando o navegador suportar; senão WebM
  const candidates: Array<{ mime: string; ext: "mp4" | "webm" }> = [
    { mime: "video/mp4;codecs=avc1.42E01F,mp4a.40.2", ext: "mp4" },
    { mime: "video/mp4;codecs=avc1.640028,mp4a.40.2", ext: "mp4" },
    { mime: "video/mp4", ext: "mp4" },
    { mime: "video/webm;codecs=vp9,opus", ext: "webm" },
    { mime: "video/webm;codecs=vp8,opus", ext: "webm" },
    { mime: "video/webm", ext: "webm" },
  ];
  let picked: { mime: string; ext: "mp4" | "webm" } | null = null;
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mime)) { picked = c; break; }
  }
  if (!picked) throw new Error("Seu navegador não suporta gravação de vídeo. Use Chrome atualizado.");
  const recorder = new MediaRecorder(combined, { mimeType: picked.mime, videoBitsPerSecond: 6_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: picked!.mime }));
  });


  const imgs: HTMLImageElement[] = [];
  for (const scene of scenes) imgs.push(await loadImage(scene.dataUrl));
  recorder.start(250);
  if (audioEl) { try { await audioEl.play(); } catch { /* ignore */ } }

  // Narração pelo Cérebro Nexora usando a voz nativa do navegador (SpeechSynthesis).
  // Zero IA externa, zero créditos. Voz PT-BR quando disponível.
  // Para embutir a dublagem no MP4, pedimos captura de áudio da própria aba
  // (getDisplayMedia com preferCurrentTab). Se o usuário negar, o vídeo sai
  // sem voz (mas com legendas queimadas em cena).
  let speechUtt: SpeechSynthesisUtterance | null = null;
  let tabAudioStream: MediaStream | null = null;
  if (!audioEl && script && typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      const nav = navigator as Navigator & {
        mediaDevices: MediaDevices & {
          getDisplayMedia: (c: DisplayMediaStreamOptions & { preferCurrentTab?: boolean; selfBrowserSurface?: string }) => Promise<MediaStream>;
        };
      };
      tabAudioStream = await nav.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
        preferCurrentTab: true,
        selfBrowserSurface: "include",
      }).catch(() => null);
      if (tabAudioStream) {
        tabAudioStream.getVideoTracks().forEach((t) => { try { t.stop(); } catch { /* noop */ } });
        tabAudioStream.getAudioTracks().forEach((t) => combined.addTrack(t));
      }
      window.speechSynthesis.cancel();
      speechUtt = new SpeechSynthesisUtterance(script);
      const voices = window.speechSynthesis.getVoices();
      const pt = voices.find((v) => /pt[-_]BR/i.test(v.lang)) || voices.find((v) => /^pt/i.test(v.lang));
      if (pt) speechUtt.voice = pt;
      speechUtt.lang = "pt-BR";
      speechUtt.rate = Math.max(0.8, Math.min(1.4, (script.split(/\s+/).length / 2.6) / totalSeconds));
      speechUtt.pitch = 1;
      window.speechSynthesis.speak(speechUtt);
    } catch { /* ignore */ }
  }

  const secondsPerScene = totalSeconds / scenes.length;
  const startedAt = performance.now();

  await new Promise<void>((resolve) => {
    const draw = () => {
        const elapsed = (performance.now() - startedAt) / 1000;
        if (elapsed >= totalSeconds) return resolve();
        const i = Math.min(scenes.length - 1, Math.floor(elapsed / secondsPerScene));
        const t = (elapsed - i * secondsPerScene) / secondsPerScene;
        const img = imgs[i];
        const narration = scenes[i].narration;
        const zoom = 1 + 0.08 * t;
        const cw = canvas.width, ch = canvas.height;
        const iw = img.width, ih = img.height;
        const scale = Math.max(cw / iw, ch / ih) * zoom;
        const dw = iw * scale, dh = ih * scale;
        const dx = (cw - dw) / 2 + (i % 2 === 0 ? -1 : 1) * 20 * t;
        const dy = (ch - dh) / 2;
        ctx.fillStyle = "#000"; ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(img, dx, dy, dw, dh);
        if (narration) drawSubtitle(ctx, narration, cw, ch);
        const fade = t < 0.08 ? t / 0.08 : t > 0.92 ? (1 - t) / 0.08 : 1;
        if (fade < 1) {
          ctx.fillStyle = `rgba(0,0,0,${1 - fade})`;
          ctx.fillRect(0, 0, cw, ch);
        }
        requestAnimationFrame(draw);
      };
      draw();
  });

  recorder.stop();
  if (audioEl) { audioEl.pause(); }
  if (speechUtt && typeof window !== "undefined" && "speechSynthesis" in window) {
    try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
  }
  if (tabAudioStream) { tabAudioStream.getTracks().forEach((t) => { try { t.stop(); } catch { /* noop */ } }); }
  const blob = await done;
  return { url: URL.createObjectURL(blob), ext: picked.ext };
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

import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";

import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Sparkles, Film, Instagram, Copy, Download, Image as ImageIcon, Video } from "lucide-react";
import { toast } from "sonner";

import { generateCreatives } from "@/lib/creatives-ai.functions";
import { enqueueRenderJob, tickRenderJob } from "@/lib/render-queue.functions";

export const Route = createFileRoute("/_authenticated/criativos")({
  component: CriativosPage,
  head: () => ({ meta: [{ title: "Nexora Creative Engine" }] }),
});

type CopyResult = Awaited<ReturnType<typeof generateCreatives>>;
type Aspect = "1:1" | "9:16" | "16:9" | "4:5";
type Scene = { dataUrl: string; caption: string; narration: string };

const DURATIONS = [5, 10, 15, 20, 30, 45, 60];

type JobState =
  | "QUEUED"
  | "GENERATING_SCENES"
  | "GENERATING_AUDIO"
  | "RENDERING"
  | "UPLOADING"
  | "FINISHED"
  | "FAILED";

const STATE_LABEL: Record<JobState, string> = {
  QUEUED: "Lendo sua descrição e definindo a direção de arte…",
  GENERATING_SCENES: "Compondo cenas nativas…",
  GENERATING_AUDIO: "Sintetizando narração nativa…",
  RENDERING: "Compondo a cena e a arte final…",
  UPLOADING: "Finalizando…",
  FINISHED: "Pronto",
  FAILED: "Falhou",
};




export function CriativosPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <header className="rounded-2xl border border-violet-500/30 bg-gradient-to-br from-violet-950/60 via-black/40 to-sky-950/40 p-6">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-violet-300">
          <Sparkles className="h-3 w-3" /> Nexora Creative Engine
        </div>
        <h1 className="mt-2 text-3xl font-semibold">Estúdio Criativo Nexora</h1>
        <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
          Motor híbrido art-directed: a Nexora lê nicho, plataforma, público, oferta, CTA e estilo, aplica as referências de qualidade treinadas e compõe a peça em segundos — com cena fotográfica real quando disponível e fallback nativo garantido.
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
  const enqueue = useServerFn(enqueueRenderJob);
  const fetchJob = useServerFn(tickRenderJob);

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
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobState, setJobState] = useState<JobState | null>(null);
  const [progress, setProgress] = useState(0);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!jobId) return;
    let stopped = false;
    const tick = async () => {
      try {
        const j = await fetchJob({ data: { id: jobId } });
        if (stopped) return;
        setJobState(j.state as JobState);
        setProgress(j.progress ?? 0);
        if (j.state === "FINISHED") {
          setImageUrl(j.video_url ?? null);
          setLoading(false);
          toast.success("Imagem Nexora pronta!");
          return;
        }
        if (j.state === "FAILED") {
          setLoading(false);
          toast.error(j.error || "O motor Nexora falhou.");
          return;
        }
      } catch (e) {
        if (stopped) return;
        toast.error((e as Error).message);
        setLoading(false);
        return;
      }
      if (!stopped) setTimeout(tick, 400);
    };
    tick();
    return () => { stopped = true; };
  }, [jobId, fetchJob]);

  const submit = async () => {
    if (prompt.trim().length < 5) return toast.error("Descreva o criativo com pelo menos 5 caracteres.");
    setLoading(true);
    setImageUrl(null);
    setJobId(null);
    setJobState(null);
    setProgress(0);
    try {
      const job = await enqueue({
        data: {
          prompt, aspect, mode: "photo", quality,
          niche: niche || undefined, platform: platform || undefined,
          audience: audience || undefined, offer: offer || undefined,
          cta: cta || undefined, style: style || undefined,
        },
      });
      setJobId(job.id);
      setJobState(job.state as JobState);
      setProgress(job.progress ?? 0);
      toast.success("Compondo imagem no motor nativo Nexora…");
    } catch (e) {
      setLoading(false);
      toast.error((e as Error).message);
    }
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
        {loading
          ? `${jobState ? STATE_LABEL[jobState] : "Enfileirando…"} ${progress ? `· ${progress}%` : ""}`
          : "Gerar imagem agora (motor art-directed · 2 créditos)"}
      </Button>

      {jobId && jobState && jobState !== "FINISHED" && jobState !== "FAILED" && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Job: <code className="text-violet-300">{jobId.slice(0, 8)}</code></span>
            <Badge variant="outline">{jobState}</Badge>
          </div>
          <div className="h-2 w-full rounded-full bg-white/5 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-violet-500 to-sky-400 transition-all"
              style={{ width: `${Math.max(5, progress)}%` }} />
          </div>
        </div>
      )}

      {imageUrl && (
        <div className="space-y-2">
          <img src={imageUrl} alt="" className="w-full rounded-xl border border-white/10" />
          <Button size="sm" variant="outline" onClick={() => downloadUrl(imageUrl, `nexora-${Date.now()}.${imageUrl.split("?")[0]?.endsWith(".svg") ? "svg" : "png"}`)}>
            <Download className="h-3 w-3 mr-1" /> Baixar imagem
          </Button>
        </div>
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
  const enqueue = useServerFn(enqueueRenderJob);
  const fetchJob = useServerFn(tickRenderJob);

  const [prompt, setPrompt] = useState("");
  const [aspect, setAspect] = useState<Aspect>("9:16");
  const [duration, setDuration] = useState(15);
  const [voice, setVoice] = useState<NexoraVoice>("nova");
  const [offer, setOffer] = useState("");
  const [cta, setCta] = useState("");
  const [audience, setAudience] = useState("");
  const [niche, setNiche] = useState("");
  const [loading, setLoading] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobState, setJobState] = useState<JobState | null>(null);
  const [progress, setProgress] = useState(0);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [clips, setClips] = useState<string[]>([]);
  const [clipIndex, setClipIndex] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  const cost = 4;

  // Polling do job
  useEffect(() => {
    if (!jobId) return;
    let stopped = false;
    const tick = async () => {
      try {
        const j = await fetchJob({ data: { id: jobId } });
        if (stopped) return;
        setJobState(j.state as JobState);
        setProgress(j.progress ?? 0);
        if (j.state === "FINISHED") {
          {
            const list = Array.isArray(j.segment_urls) ? (j.segment_urls as string[]) : [];
            setClips(list);
            setClipIndex(0);
            setVideoUrl(list[0] ?? j.video_url ?? null);
            setAudioUrl((j as { audio_url?: string | null }).audio_url ?? null);
          }
          setLoading(false);
          toast.success("Vídeo profissional Nexora pronto!");
          return;
        }
        if (j.state === "FAILED") {
          setLoading(false);
          toast.error(j.error || "O motor Nexora falhou.");
          return;
        }
      } catch (e) {
        if (stopped) return;
        toast.error((e as Error).message);
        setLoading(false);
        return;
      }
      if (!stopped) setTimeout(tick, 500);
    };
    tick();
    return () => { stopped = true; };
  }, [jobId, fetchJob]);

  const generate = async () => {
    if (prompt.trim().length < 5) return toast.error("Descreva com pelo menos 5 caracteres.");
    setLoading(true);
    setVideoUrl(null);
    setAudioUrl(null);
    setJobId(null);
    setJobState(null);
    setProgress(0);
    try {
      const job = await enqueue({
        data: {
          prompt,
          aspect,
          duration,
          voice,
          niche: niche || undefined,
          cta: cta || undefined,
        },
      });
      setJobId(job.id);
      setJobState(job.state as JobState);
      setProgress(job.progress ?? 0);
      toast.success("Compondo vídeo no motor nativo Nexora…");
    } catch (e) {
      setLoading(false);
      toast.error((e as Error).message);
    }
  };

  return (
    <Card className="p-5 space-y-4">
      <label className="text-sm font-medium">Descreva o vídeo/reel</label>
      <Textarea value={prompt} onChange={(e) => setPrompt(e.target.value)}
        placeholder="Ex: Reel de lançamento do meu curso de inglês — mulher estudando no app, momento de vitória, cena final no aeroporto…"
        className="min-h-[120px]" />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div><label className="text-xs font-medium">Nicho</label>
          <Input value={niche} onChange={(e) => setNiche(e.target.value)} placeholder="Ex: infoproduto, e-commerce" className="mt-1" /></div>
        <div><label className="text-xs font-medium">Público-alvo</label>
          <Input value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="Ex: mulheres 25-40" className="mt-1" /></div>
        <div><label className="text-xs font-medium">Oferta</label>
          <Input value={offer} onChange={(e) => setOffer(e.target.value)} placeholder="Ex: Curso 12x R$97" className="mt-1" /></div>
        <div className="md:col-span-3"><label className="text-xs font-medium">CTA</label>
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
        Custo: <span className="text-violet-300 font-semibold">{cost} créditos</span> · composição dirigida pela descrição do criativo + referências de qualidade treinadas, com cena real quando disponível e fallback nativo — entrega em segundos.
      </div>

      <Button onClick={generate} disabled={loading || !prompt.trim()}
        className="w-full bg-gradient-to-r from-violet-500 to-sky-400 text-black hover:opacity-90">
        {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Video className="h-4 w-4 mr-2" />}
        {loading
          ? `${jobState ? STATE_LABEL[jobState] : "Enfileirando…"} ${progress ? `· ${progress}%` : ""}`
          : "Gerar vídeo agora (motor art-directed Nexora)"}
      </Button>

      {jobId && jobState && jobState !== "FINISHED" && jobState !== "FAILED" && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Job: <code className="text-violet-300">{jobId.slice(0, 8)}</code></span>
            <Badge variant="outline">{jobState}</Badge>
          </div>
          <div className="h-2 w-full rounded-full bg-white/5 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-violet-500 to-sky-400 transition-all"
              style={{ width: `${Math.max(5, progress)}%` }} />
          </div>
        </div>
      )}

      {videoUrl && (
        <div className="space-y-2">
          {(clips[clipIndex] ?? videoUrl).split("?")[0]?.endsWith(".svg") ? (
            <img
              key={clips[clipIndex] ?? videoUrl}
              src={clips[clipIndex] ?? videoUrl}
              alt=""
              className="w-full rounded-xl border border-white/10"
            />
          ) : (
            <video
              key={clips[clipIndex] ?? videoUrl}
              src={clips[clipIndex] ?? videoUrl}
              controls
              autoPlay={clipIndex > 0}
              onEnded={() => setClipIndex((i) => (i + 1 < clips.length ? i + 1 : i))}
              className="w-full rounded-xl border border-white/10"
            />
          )}
          {clips.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>Sequência contínua · clipe {clipIndex + 1}/{clips.length}</span>
              {clips.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setClipIndex(i)}
                  className={`h-6 min-w-6 rounded-md border px-2 ${i === clipIndex ? "border-violet-400 text-violet-300" : "border-white/10"}`}
                >{i + 1}</button>
              ))}
            </div>
          )}
          {audioUrl && (
            <div className="space-y-2 rounded-xl border border-white/10 bg-black/30 p-3">
              <div className="text-xs text-muted-foreground">
                Narração nativa Nexora · voz <span className="text-violet-300">{voice}</span>
              </div>
              <audio src={audioUrl} controls className="w-full" />
              <Button variant="ghost" size="sm" className="w-full"
                onClick={() => downloadUrl(audioUrl, `nexora-voz-${Date.now()}.mp3`)}>
                <Download className="h-4 w-4 mr-2" /> Baixar narração (MP3)
              </Button>
            </div>
          )}
          <Button variant="outline" className="w-full"
            onClick={() => (clips.length ? clips : [videoUrl]).forEach((u, i) =>
              u && downloadUrl(u, `nexora-video-${Date.now()}-${i + 1}.mp4`))}>
            <Download className="h-4 w-4 mr-2" /> Baixar vídeo (MP4)
          </Button>
        </div>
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
  return Math.max(2, Math.min(8, Math.ceil(d / 6) + 1));
}
function aspectToSize(a: Aspect): [number, number] {
  if (a === "9:16") return [1080, 1920];
  if (a === "16:9") return [1920, 1080];
  if (a === "4:5") return [1080, 1350];
  return [1080, 1080];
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

  // Narração embutida no arquivo final; nada toca fora do vídeo.
  let audioSource: AudioBufferSourceNode | null = null;
  const totalSeconds = targetDuration;
  const audioTracks: MediaStreamTrack[] = [];
  const audioCtx = audioDataUrl
    ? new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    : null;

  if (audioDataUrl && audioCtx) {
    const voiceBuffer = await fetch(audioDataUrl).then((r) => r.arrayBuffer()).then((b) => audioCtx.decodeAudioData(b));
    await audioCtx.resume().catch(() => {});
    audioSource = audioCtx.createBufferSource();
    audioSource.buffer = voiceBuffer;
    audioSource.playbackRate.value = Math.max(0.25, Math.min(4, voiceBuffer.duration / totalSeconds));
    const dest = audioCtx.createMediaStreamDestination();
    audioSource.connect(dest);
    dest.stream.getAudioTracks().forEach((t) => audioTracks.push(t));
  }

  const videoStream = canvas.captureStream(30);
  const combined = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...audioTracks,
  ]);

  // WebM/Opus primeiro: captura áudio do canvas com mais estabilidade que MP4 no MediaRecorder.
  const candidates: Array<{ mime: string; ext: "mp4" | "webm" }> = [
    { mime: "video/webm;codecs=vp9,opus", ext: "webm" },
    { mime: "video/webm;codecs=vp8,opus", ext: "webm" },
    { mime: "video/webm", ext: "webm" },
    { mime: "video/mp4;codecs=avc1.42E01F,mp4a.40.2", ext: "mp4" },
    { mime: "video/mp4;codecs=avc1.640028,mp4a.40.2", ext: "mp4" },
    { mime: "video/mp4", ext: "mp4" },
  ];
  let picked: { mime: string; ext: "mp4" | "webm" } | null = null;
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mime)) { picked = c; break; }
  }
  if (!picked) throw new Error("Seu navegador não suporta gravação de vídeo. Use Chrome atualizado.");
  const recorder = new MediaRecorder(combined, { mimeType: picked.mime, videoBitsPerSecond: 12_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: picked!.mime }));
  });


  const imgs: HTMLImageElement[] = [];
  for (const scene of scenes) imgs.push(await loadImage(scene.dataUrl));
  recorder.start(250);
  if (audioSource) audioSource.start();

  const secondsPerScene = totalSeconds / scenes.length;
  const startedAt = performance.now();

  await new Promise<void>((resolve) => {
    let ended = false;
    const finish = () => { if (!ended) { ended = true; resolve(); } };
    window.setTimeout(finish, totalSeconds * 1000);
    const draw = () => {
        const elapsed = (performance.now() - startedAt) / 1000;
        if (elapsed >= totalSeconds || ended) return finish();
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
  if (audioSource) { try { audioSource.stop(); } catch { /* ignore */ } }

  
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

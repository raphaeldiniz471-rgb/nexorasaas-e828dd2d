import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Sparkles, Film, Instagram, Copy } from "lucide-react";
import { toast } from "sonner";
import { generateCreatives } from "@/lib/creatives-ai.functions";

export const Route = createFileRoute("/_authenticated/criativos")({
  component: CriativosPage,
  head: () => ({ meta: [{ title: "Criativos · Nexora" }] }),
});

type Result = Awaited<ReturnType<typeof generateCreatives>>;

function CriativosPage() {
  const run = useServerFn(generateCreatives);
  const [product, setProduct] = useState("");
  const [tone, setTone] = useState("");
  const [variations, setVariations] = useState(3);
  const [platforms, setPlatforms] = useState<("tiktok" | "instagram")[]>(["tiktok", "instagram"]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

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
    <main className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <header>
        <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-violet-300">
          <Sparkles className="h-3 w-3" /> Cérebro de Criativos
        </div>
        <h1 className="mt-2 text-3xl font-semibold">Criativos TikTok & Instagram</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Gere roteiros, hooks, copies, CTAs e hashtags prontos para postar. 1 crédito por geração.
        </p>
      </header>

      <Card className="p-5 space-y-4">
        <div>
          <label className="text-sm font-medium">Produto / Oferta</label>
          <Textarea
            value={product}
            onChange={(e) => setProduct(e.target.value)}
            placeholder="Ex: Curso online de inglês fluente em 6 meses, com aulas ao vivo 3x/semana, professor nativo, garantia de 30 dias…"
            className="mt-1 min-h-[120px]"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="text-sm font-medium">Tom (opcional)</label>
            <Input
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              placeholder="urgente, premium, descontraído…"
              className="mt-1"
            />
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
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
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
    </main>
  );
}

function formatCreative(c: Result["creatives"][number]) {
  return `[${c.platform.toUpperCase()} - ${c.format}]
HOOK: ${c.hook}

ROTEIRO:
${c.script.map((s, i) => `${i + 1}. ${s.scene}\n   Narração: ${s.narration}\n   Tela: ${s.onScreenText}`).join("\n")}

LEGENDA:
${c.caption}

CTA: ${c.cta}

${c.hashtags.map((h) => `#${h}`).join(" ")}`;
}

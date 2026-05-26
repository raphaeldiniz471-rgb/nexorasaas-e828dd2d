import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Sparkles, Wand2, Loader2, ArrowLeft, Pencil, Check, Rocket, Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { generateSite, type SiteSpec } from "@/lib/site-generator.functions";
import { SitePreview } from "@/components/SitePreview";

export const Route = createFileRoute("/gerador")({
  component: Gerador,
  head: () => ({
    meta: [
      { title: "Gerador de Sites com IA · Área do Aluno" },
      { name: "robots", content: "noindex" },
    ],
  }),
});

const SUGGESTIONS = [
  "Site premium para barbearia masculina",
  "Landing page para curso de inglês online",
  "Site institucional de clínica de estética",
  "SaaS de gestão financeira para autônomos",
  "Portfólio de fotógrafo de casamentos",
  "E-commerce de petshop premium",
];

function Gerador() {
  const navigate = useNavigate();
  const [authed, setAuthed] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [site, setSite] = useState<SiteSpec | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);
  const run = useServerFn(generateSite);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) navigate({ to: "/auth" });
      else setAuthed(true);
    });
  }, [navigate]);

  const generate = async (p: string) => {
    if (!p.trim()) return;
    setLoading(true);
    setSite(null);
    setPublishedSlug(null);
    try {
      const spec = await run({ data: { prompt: p } });
      setSite(spec);
      toast.success("Site gerado!");
    } catch (e) {
      console.error(e);
      toast.error("Falha ao gerar. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  const publish = async () => {
    if (!site) return;
    setPublishing(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user.id;
      if (!uid) throw new Error("Sessão expirada");
      const slug =
        site.brand.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) +
        "-" + Math.random().toString(36).slice(2, 7);
      const { error } = await supabase.from("published_sites").insert({
        slug, user_id: uid, spec: site as never,
      });
      if (error) throw error;
      setPublishedSlug(slug);
      toast.success("Site publicado!");
    } catch (e) {
      console.error(e);
      toast.error("Falha ao publicar.");
    } finally {
      setPublishing(false);
    }
  };

  if (!authed) {
    return (
      <main className="grid min-h-screen place-items-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </main>
    );
  }

  return (
    <main className="relative min-h-screen bg-background text-foreground">
      <div className="pointer-events-none fixed inset-0 bg-grid opacity-[0.04]" />
      <div className="pointer-events-none fixed top-0 left-1/2 h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-violet-600/10 blur-[140px]" />

      <header className="relative z-10 border-b border-white/5 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link to="/area" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Área do Aluno
          </Link>
          <div className="flex items-center gap-2 text-sm font-semibold">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-sky-400 text-black">
              <Wand2 className="h-4 w-4" />
            </span>
            Gerador de Sites com IA
          </div>
        </div>
      </header>

      <section className="relative z-10 mx-auto max-w-4xl px-6 pt-12">
        <div className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            <Sparkles className="h-3 w-3 text-violet-300" /> IA Premium
          </span>
          <h1 className="mt-5 text-balance text-3xl font-semibold tracking-tight sm:text-5xl">
            Descreva uma ideia. <span className="text-gradient">Receba um site de milhões.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm text-muted-foreground">
            Identidade visual, copy, layout e estrutura geradas com qualidade de agência. Sem aparência de IA.
          </p>
        </div>

        <div className="card-premium mt-8 rounded-3xl p-3">
          <Textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ex: crie um site premium para barbearia masculina em São Paulo, foco em corte e barba"
            className="min-h-[110px] resize-none border-0 bg-transparent text-base placeholder:text-muted-foreground/60 focus-visible:ring-0"
            disabled={loading}
          />
          <div className="flex items-center justify-between gap-3 border-t border-white/5 px-3 pt-3">
            <span className="text-[11px] text-muted-foreground">{prompt.length}/500</span>
            <Button
              onClick={() => generate(prompt)}
              disabled={loading || !prompt.trim()}
              className="bg-gradient-to-r from-violet-500 to-sky-400 text-black hover:opacity-90"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              {loading ? "Gerando..." : "Gerar site"}
            </Button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => { setPrompt(s); generate(s); }}
              disabled={loading}
              className="rounded-full border border-white/10 bg-white/[0.02] px-3 py-1.5 text-xs text-muted-foreground transition hover:border-white/20 hover:text-foreground disabled:opacity-40"
            >
              {s}
            </button>
          ))}
        </div>
      </section>

      {loading && (
        <div className="relative z-10 mx-auto mt-16 max-w-4xl px-6 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-violet-300" />
          <p className="mt-3 text-sm text-muted-foreground">Designer sênior + copywriter trabalhando...</p>
        </div>
      )}

      {site && (
        <section className="relative z-10 mx-auto mt-16 max-w-7xl px-6 pb-16">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-muted-foreground">Pré-visualização</h2>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setEditMode(!editMode)}
                className="border-white/10 bg-white/[0.02]"
              >
                {editMode ? <><Check className="h-4 w-4" /> Concluir</> : <><Pencil className="h-4 w-4" /> Editar</>}
              </Button>
              <Button
                size="sm"
                onClick={publish}
                disabled={publishing}
                className="bg-gradient-to-r from-violet-500 to-sky-400 text-black hover:opacity-90"
              >
                {publishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />}
                {publishing ? "Publicando..." : "Publicar site"}
              </Button>
            </div>
          </div>

          {publishedSlug && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.04] p-4">
              <div className="min-w-0">
                <div className="text-xs uppercase tracking-wider text-emerald-300">Site publicado</div>
                <a
                  href={`/s/${publishedSlug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="block truncate text-sm font-medium text-foreground hover:underline"
                >
                  {typeof window !== "undefined" ? window.location.origin : ""}/s/{publishedSlug}
                </a>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/s/${publishedSlug}`);
                    toast.success("Link copiado!");
                  }}
                  className="border-white/10 bg-white/[0.02]"
                >
                  <Copy className="h-4 w-4" /> Copiar link
                </Button>
                <a href={`/s/${publishedSlug}`} target="_blank" rel="noreferrer">
                  <Button size="sm" className="bg-white text-black hover:bg-white/90">
                    <ExternalLink className="h-4 w-4" /> Abrir
                  </Button>
                </a>
              </div>
            </div>
          )}

          <div className="overflow-hidden rounded-3xl border border-white/10 shadow-2xl">
            <SitePreview spec={site} editMode={editMode} onChange={setSite} />
          </div>
        </section>
      )}
    </main>
  );
}

/* ===== Live Preview ===== */

function SitePreview({ spec, editMode, onChange }: { spec: SiteSpec; editMode: boolean; onChange: (s: SiteSpec) => void }) {
  const p = spec.palette;
  const fontUrl = `https://fonts.googleapis.com/css2?family=${spec.font.replace(/ /g, "+")}:wght@400;500;600;700;800&display=swap`;

  const set = (patch: Partial<SiteSpec>) => onChange({ ...spec, ...patch });

  const E = ({ value, onSet, className, as = "span" }: { value: string; onSet: (v: string) => void; className?: string; as?: "span" | "h1" | "h2" | "h3" | "p" | "div" }) => {
    const Tag = as as keyof React.JSX.IntrinsicElements;
    return (
      <Tag
        contentEditable={editMode}
        suppressContentEditableWarning
        onBlur={(e) => onSet((e.target as HTMLElement).innerText)}
        className={`${className ?? ""} ${editMode ? "outline-dashed outline-1 outline-white/30 focus:outline-violet-400" : ""}`}
      >
        {value}
      </Tag>
    );
  };

  return (
    <div style={{ background: p.bg, color: p.text, fontFamily: `'${spec.font}', system-ui, sans-serif` }}>
      <link rel="stylesheet" href={fontUrl} />

      {/* NAV */}
      <nav className="flex items-center justify-between px-8 py-5" style={{ borderBottom: `1px solid ${p.surface}` }}>
        <E value={spec.brand} onSet={(v) => set({ brand: v })} className="text-base font-bold tracking-tight" />
        <div className="hidden gap-7 text-sm md:flex" style={{ color: p.muted }}>
          <span>Recursos</span><span>Preços</span><span>Sobre</span><span>Contato</span>
        </div>
        <button className="rounded-full px-4 py-2 text-xs font-semibold" style={{ background: `linear-gradient(135deg, ${p.accent}, ${p.accent2})`, color: p.bg }}>
          {spec.hero.ctaPrimary}
        </button>
      </nav>

      {/* HERO */}
      <header className="relative overflow-hidden px-8 py-24 text-center">
        <div className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(60% 50% at 50% 0%, ${p.accent}22, transparent 70%)` }} />
        <div className="relative">
          <E value={spec.hero.eyebrow} onSet={(v) => set({ hero: { ...spec.hero, eyebrow: v } })} className="inline-block rounded-full px-3 py-1 text-[11px] uppercase tracking-[0.2em]" />
          <E as="h1" value={spec.hero.headline} onSet={(v) => set({ hero: { ...spec.hero, headline: v } })} className="mx-auto mt-6 max-w-3xl text-5xl font-bold leading-[1.05] tracking-tight md:text-6xl" />
          <E as="p" value={spec.hero.sub} onSet={(v) => set({ hero: { ...spec.hero, sub: v } })} className="mx-auto mt-6 max-w-xl text-base" />
          <div className="mt-9 flex justify-center gap-3">
            <button className="rounded-full px-6 py-3 text-sm font-semibold" style={{ background: `linear-gradient(135deg, ${p.accent}, ${p.accent2})`, color: p.bg, boxShadow: `0 10px 40px -10px ${p.accent}` }}>
              {spec.hero.ctaPrimary}
            </button>
            <button className="rounded-full border px-6 py-3 text-sm font-semibold" style={{ borderColor: p.surface, color: p.text }}>
              {spec.hero.ctaSecondary}
            </button>
          </div>
        </div>
      </header>

      {/* STATS */}
      <section className="grid grid-cols-3 gap-px px-8" style={{ background: p.surface }}>
        {spec.stats.map((s, i) => (
          <div key={i} className="px-6 py-10 text-center" style={{ background: p.bg }}>
            <div className="text-3xl font-bold md:text-4xl" style={{ color: p.accent }}>{s.value}</div>
            <div className="mt-2 text-xs uppercase tracking-wider" style={{ color: p.muted }}>{s.label}</div>
          </div>
        ))}
      </section>

      {/* FEATURES */}
      <section className="px-8 py-24">
        <div className="mx-auto max-w-6xl">
          <h2 className="max-w-2xl text-3xl font-bold tracking-tight md:text-4xl">Tudo o que você precisa, nada que você não precisa.</h2>
          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {spec.features.map((f, i) => (
              <div key={i} className="rounded-2xl border p-6 transition hover:-translate-y-1" style={{ background: p.surface, borderColor: `${p.text}11` }}>
                <div className="text-2xl">{f.icon}</div>
                <h3 className="mt-4 text-lg font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: p.muted }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="px-8 py-24" style={{ background: p.surface }}>
        <div className="mx-auto max-w-6xl">
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Quem usa, recomenda.</h2>
          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {spec.testimonials.map((t, i) => (
              <div key={i} className="rounded-2xl p-6" style={{ background: p.bg, border: `1px solid ${p.text}11` }}>
                <p className="text-sm leading-relaxed">"{t.quote}"</p>
                <div className="mt-4 text-sm font-semibold">{t.name}</div>
                <div className="text-xs" style={{ color: p.muted }}>{t.role}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section className="px-8 py-24">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-3xl font-bold tracking-tight md:text-4xl">Planos diretos ao ponto.</h2>
          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {spec.pricing.map((pl, i) => (
              <div key={i} className="rounded-2xl border p-7" style={{
                background: pl.highlight ? `linear-gradient(135deg, ${p.accent}1a, ${p.accent2}0a)` : p.surface,
                borderColor: pl.highlight ? p.accent : `${p.text}11`,
              }}>
                <div className="text-sm font-semibold" style={{ color: pl.highlight ? p.accent : p.muted }}>{pl.name}</div>
                <div className="mt-3 text-4xl font-bold">{pl.price}</div>
                <ul className="mt-6 space-y-2 text-sm" style={{ color: p.muted }}>
                  {pl.features.map((f, j) => <li key={j}>• {f}</li>)}
                </ul>
                <button className="mt-7 w-full rounded-full px-5 py-3 text-sm font-semibold" style={{
                  background: pl.highlight ? `linear-gradient(135deg, ${p.accent}, ${p.accent2})` : "transparent",
                  color: pl.highlight ? p.bg : p.text,
                  border: pl.highlight ? "none" : `1px solid ${p.text}22`,
                }}>Escolher {pl.name}</button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="px-8 py-24" style={{ background: p.surface }}>
        <div className="mx-auto max-w-3xl">
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Perguntas frequentes</h2>
          <div className="mt-10 space-y-4">
            {spec.faq.map((f, i) => (
              <details key={i} className="rounded-xl p-5" style={{ background: p.bg, border: `1px solid ${p.text}11` }}>
                <summary className="cursor-pointer text-sm font-semibold">{f.q}</summary>
                <p className="mt-3 text-sm leading-relaxed" style={{ color: p.muted }}>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-8 py-24 text-center">
        <div className="mx-auto max-w-2xl rounded-3xl p-12" style={{ background: `linear-gradient(135deg, ${p.accent}22, ${p.accent2}11)`, border: `1px solid ${p.accent}44` }}>
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">{spec.cta.headline}</h2>
          <p className="mx-auto mt-4 max-w-md text-sm" style={{ color: p.muted }}>{spec.cta.sub}</p>
          <button className="mt-8 rounded-full px-7 py-3 text-sm font-semibold" style={{ background: `linear-gradient(135deg, ${p.accent}, ${p.accent2})`, color: p.bg, boxShadow: `0 10px 40px -10px ${p.accent}` }}>
            {spec.cta.button}
          </button>
        </div>
      </section>

      <footer className="px-8 py-10 text-center text-xs" style={{ color: p.muted, borderTop: `1px solid ${p.surface}` }}>
        {spec.footer}
      </footer>
    </div>
  );
}

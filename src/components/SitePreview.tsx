import type { SiteSpec } from "@/lib/site-generator.functions";

export function SitePreview({
  spec,
  editMode = false,
  onChange,
}: {
  spec: SiteSpec;
  editMode?: boolean;
  onChange?: (s: SiteSpec) => void;
}) {
  const p = spec.palette;
  const fontUrl = `https://fonts.googleapis.com/css2?family=${spec.font.replace(/ /g, "+")}:wght@400;500;600;700;800&display=swap`;
  const set = (patch: Partial<SiteSpec>) => onChange?.({ ...spec, ...patch });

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

      <nav className="flex items-center justify-between px-8 py-5" style={{ borderBottom: `1px solid ${p.surface}` }}>
        <E value={spec.brand} onSet={(v) => set({ brand: v })} className="text-base font-bold tracking-tight" />
        <div className="hidden gap-7 text-sm md:flex" style={{ color: p.muted }}>
          <span>Recursos</span><span>Preços</span><span>Sobre</span><span>Contato</span>
        </div>
        <button className="rounded-full px-4 py-2 text-xs font-semibold" style={{ background: `linear-gradient(135deg, ${p.accent}, ${p.accent2})`, color: p.bg }}>
          {spec.hero.ctaPrimary}
        </button>
      </nav>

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

      <section className="grid grid-cols-3 gap-px px-8" style={{ background: p.surface }}>
        {spec.stats.map((s, i) => (
          <div key={i} className="px-6 py-10 text-center" style={{ background: p.bg }}>
            <div className="text-3xl font-bold md:text-4xl" style={{ color: p.accent }}>{s.value}</div>
            <div className="mt-2 text-xs uppercase tracking-wider" style={{ color: p.muted }}>{s.label}</div>
          </div>
        ))}
      </section>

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

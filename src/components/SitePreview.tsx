import { useEffect, useRef } from "react";
import type { SiteSpec } from "@/lib/site-generator.functions";
import { sanitizeImageUrl } from "@/lib/site-image-utils";

export function SitePreview({
  spec,
  editMode = false,
  onChange,
  showNexoraBadge = true,
}: {
  spec: SiteSpec;
  editMode?: boolean;
  onChange?: (s: SiteSpec) => void;
  showNexoraBadge?: boolean;
}) {
  const p = spec.palette;
  const fontUrl = `https://fonts.googleapis.com/css2?family=${spec.font.replace(/ /g, "+")}:wght@400;500;600;700;800;900&display=swap`;
  const set = (patch: Partial<SiteSpec>) => onChange?.({ ...spec, ...patch });
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const els = root.querySelectorAll<HTMLElement>("[data-reveal]");
    els.forEach((el) => {
      el.style.opacity = "0";
      el.style.transform = "translateY(24px)";
      el.style.transition =
        "opacity .9s cubic-bezier(.2,.7,.2,1), transform .9s cubic-bezier(.2,.7,.2,1)";
    });
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            const el = e.target as HTMLElement;
            const delay = Number(el.dataset.delay ?? 0);
            setTimeout(() => {
              el.style.opacity = "1";
              el.style.transform = "translateY(0)";
            }, delay);
            io.unobserve(el);
          }
        });
      },
      { threshold: 0.12 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [spec]);

  // Auto-detect & fix layout overflow (X/Y). Runs after paint and on resize.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const fix = () => {
      root.style.overflowX = "hidden";
      root.style.maxWidth = "100%";
      const rootW = root.clientWidth;
      const all = root.querySelectorAll<HTMLElement>("*");
      all.forEach((el) => {
        const cs = getComputedStyle(el);
        const tag = el.tagName;
        if (el.scrollWidth - el.clientWidth > 1 || el.getBoundingClientRect().width > rootW + 1) {
          el.style.maxWidth = "100%";
          el.style.boxSizing = "border-box";
          if (tag === "IMG" || tag === "VIDEO") {
            el.style.width = "100%";
            el.style.height = "auto";
            if (!(el as HTMLElement).style.objectFit) (el as HTMLElement).style.objectFit = "cover";
          } else {
            el.style.overflowWrap = "anywhere";
            el.style.wordBreak = "break-word";
          }
          if (cs.display.includes("flex")) el.style.flexWrap = "wrap";
        }
        if (
          (tag === "H1" || tag === "H2" || tag === "H3" || tag === "P" || tag === "SPAN") &&
          el.scrollHeight > el.clientHeight + 2 &&
          cs.overflow === "hidden"
        ) {
          el.style.overflow = "visible";
          el.style.height = "auto";
        }
      });
    };
    fix();
    const ro = new ResizeObserver(fix);
    ro.observe(root);
    window.addEventListener("resize", fix);
    const t = window.setTimeout(fix, 600);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fix);
      window.clearTimeout(t);
    };
  }, [spec]);

  const E = ({
    value,
    onSet,
    className,
    as = "span",
  }: {
    value: string;
    onSet: (v: string) => void;
    className?: string;
    as?: "span" | "h1" | "h2" | "h3" | "p" | "div";
  }) => {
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

  const glass = `linear-gradient(180deg, ${p.surface}cc, ${p.surface}66)`;
  const cardBorder = `1px solid ${p.text}14`;
  const accentGrad = `linear-gradient(135deg, ${p.accent}, ${p.accent2})`;
  const heroGlow = `radial-gradient(60% 50% at 50% 0%, ${p.accent}33, transparent 70%), radial-gradient(40% 40% at 80% 30%, ${p.accent2}22, transparent 70%), radial-gradient(40% 40% at 15% 70%, ${p.accent}1a, transparent 70%)`;
  const heroVariant = spec.style?.heroVariant ?? "center";
  const featuresVariant = spec.style?.featuresVariant ?? "grid";
  const testimonialsVariant = spec.style?.testimonialsVariant ?? "grid";
  const faqVariant = spec.style?.faqVariant ?? "accordion";
  const navVariant = spec.style?.navVariant ?? "split";
  const footerVariant = spec.style?.footerVariant ?? "minimal";
  const ctaVariant = spec.style?.ctaVariant ?? "card";
  const buttonShape = spec.style?.buttonShape ?? "pill";
  const accentStyle = spec.style?.accentStyle ?? "gradient";
  const btnRadius = buttonShape === "pill" ? "9999px" : buttonShape === "rounded" ? "14px" : "6px";
  const accentBg = accentStyle === "solid" ? p.accent : accentStyle === "outline" ? "transparent" : accentGrad;
  const accentBorder = accentStyle === "outline" ? `1px solid ${p.accent}` : "none";
  const accentColor = accentStyle === "outline" ? p.accent : p.bg;
  const contactHref =
    spec.contact.whatsapp || spec.contact.phone
      ? `https://wa.me/${(spec.contact.whatsapp || spec.contact.phone).replace(/\D/g, "")}`
      : spec.contact.email
        ? `mailto:${spec.contact.email}`
        : `mailto:contato@${spec.brand.toLowerCase().replace(/[^a-z0-9]+/g, "") || "site"}.com?subject=${encodeURIComponent("Contato via site - " + spec.brand)}`;
  const resolveHref = (link?: string | null, fallback: string = contactHref) => {
    const v = (link ?? "").trim();
    if (!v) return { href: fallback, external: false };
    if (/^(https?:)?\/\//i.test(v)) return { href: v, external: true };
    if (v.startsWith("#") || v.startsWith("/") || v.startsWith("mailto:") || v.startsWith("tel:") || v.startsWith("https://wa.me/")) {
      return { href: v, external: false };
    }
    return { href: `https://${v}`, external: true };
  };
  const extAttrs = (external: boolean) => external ? { target: "_blank", rel: "noopener noreferrer" } : {};

  const orderList = spec.style?.sectionOrder ?? ["hero", "gallery", "stats", "features", "testimonials", "faq", "cta", "footer"];
  const orderOf = (k: string) => {
    const i = orderList.indexOf(k);
    return i === -1 ? 999 : i;
  };

  return (
    <div
      ref={rootRef}
      data-nx-root="1"
      style={{
        background: p.bg,
        color: p.text,
        fontFamily: `'${spec.font}', system-ui, sans-serif`,
        backgroundImage: `radial-gradient(1200px 600px at 50% -200px, ${p.accent}18, transparent 60%)`,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <span id="top" />
      <link rel="stylesheet" href={fontUrl} />
      <style>{`
        @keyframes nx-float { 0%,100%{transform:translate3d(0,0,0)} 50%{transform:translate3d(0,-14px,0)} }
        @keyframes nx-pulse { 0%,100%{opacity:.55} 50%{opacity:.9} }
        @keyframes nx-grad { 0%,100%{background-position:0% 50%} 50%{background-position:100% 50%} }
        @keyframes nx-fadein { from{opacity:0;transform:translateY(14px)} to{opacity:1;transform:none} }
        .nx-grad-anim { background-size:200% 200%; animation: nx-grad 8s ease infinite; }
        .nx-float { animation: nx-float 7s ease-in-out infinite; }
        .nx-fadein { animation: nx-fadein .9s cubic-bezier(.2,.7,.2,1) both; }
        .nx-card { transition: transform .35s cubic-bezier(.2,.7,.2,1), box-shadow .35s, border-color .35s; }
        .nx-card:hover { transform: translateY(-6px); }
        .nx-btn { transition: transform .2s ease, box-shadow .3s ease, filter .2s ease; }
        .nx-btn:hover { transform: translateY(-2px); filter: brightness(1.08); }
        .nx-link { position: relative; }
        .nx-link::after { content:""; position:absolute; left:0; bottom:-4px; width:100%; height:1px; background:currentColor; transform:scaleX(0); transform-origin:right; transition:transform .35s ease; }
        .nx-link:hover::after { transform:scaleX(1); transform-origin:left; }
      `}</style>

      <nav
        className={`sticky top-0 z-50 flex items-center px-8 py-4 backdrop-blur-xl ${navVariant === "centered" ? "justify-center gap-8" : "justify-between"}`}
        style={{
          background: `${p.bg}${navVariant === "minimal" ? "cc" : "aa"}`,
          borderBottom: navVariant === "minimal" ? "none" : `1px solid ${p.text}10`,
          borderRadius: navVariant === "pill" ? "0 0 24px 24px" : undefined,
          order: -1,
        }}
      >
        <a href="#top" className="text-base font-bold tracking-tight" style={{ color: p.text }}>
          <E
            value={spec.brand}
            onSet={(v) => set({ brand: v })}
            className="text-base font-bold tracking-tight"
          />
        </a>
        {navVariant !== "minimal" && (
          <div className="hidden gap-7 text-sm md:flex" style={{ color: p.muted }}>
            <a href="#features" className="nx-link cursor-pointer">Recursos</a>
            <a href="#stats" className="nx-link cursor-pointer">Resultados</a>
            <a href="#testimonials" className="nx-link cursor-pointer">Depoimentos</a>
            <a href="#faq" className="nx-link cursor-pointer">FAQ</a>
            <a href="#cta" className="nx-link cursor-pointer">Contato</a>
          </div>
        )}
        {navVariant !== "centered" && (
          <a
            href="#cta"
            className="nx-btn nx-grad-anim px-4 py-2 text-xs font-semibold"
            style={{ background: accentBg, color: accentColor, border: accentBorder, borderRadius: btnRadius, boxShadow: `0 8px 24px -8px ${p.accent}` }}
          >
            {spec.hero.ctaPrimary}
          </a>
        )}
      </nav>


      {heroVariant === "split" ? (
        <header style={{ order: orderOf("hero") }} className={`relative overflow-hidden px-8 ${spec.style?.density === "compact" ? "py-14" : "py-24"}`}>
          <div className="pointer-events-none absolute inset-0" style={{ background: heroGlow }} />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
            <div className="nx-fadein">
              <E
                value={spec.hero.eyebrow}
                onSet={(v) => set({ hero: { ...spec.hero, eyebrow: v } })}
                className="inline-block rounded-full border px-3 py-1 text-[11px] uppercase tracking-[0.22em] backdrop-blur"
              />
              <E
                as="h1"
                value={spec.hero.headline}
                onSet={(v) => set({ hero: { ...spec.hero, headline: v } })}
                className="mt-6 text-5xl font-bold leading-[1.02] tracking-tight md:text-6xl"
              />
              <E
                as="p"
                value={spec.hero.sub}
                onSet={(v) => set({ hero: { ...spec.hero, sub: v } })}
                className="mt-5 max-w-md text-base md:text-lg"
              />
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="#cta" className="nx-btn nx-grad-anim rounded-full px-7 py-3.5 text-sm font-semibold" style={{ background: accentGrad, color: p.bg, boxShadow: `0 20px 60px -15px ${p.accent}` }}>{spec.hero.ctaPrimary}</a>
                <a href="#features" className="nx-btn rounded-full border px-7 py-3.5 text-sm font-semibold backdrop-blur" style={{ borderColor: `${p.text}22`, color: p.text, background: `${p.surface}55` }}>{spec.hero.ctaSecondary}</a>
              </div>
            </div>
            {spec.images?.hero && (
              <div className="relative overflow-hidden rounded-3xl border" style={{ borderColor: `${p.text}1f`, boxShadow: `0 40px 120px -30px ${p.accent}` }}>
                <img src={sanitizeImageUrl(spec.images.hero)} alt={spec.hero.headline} loading="lazy" className="h-[420px] w-full object-cover md:h-[540px]" />
              </div>
            )}
          </div>
        </header>
      ) : heroVariant === "bento" ? (
        <header style={{ order: orderOf("hero") }} className={`relative overflow-hidden px-8 ${spec.style?.density === "compact" ? "py-14" : "py-24"}`}>
          <div className="pointer-events-none absolute inset-0" style={{ background: heroGlow }} />
          <div className="relative mx-auto max-w-6xl nx-fadein">
            <E value={spec.hero.eyebrow} onSet={(v) => set({ hero: { ...spec.hero, eyebrow: v } })} className="inline-block rounded-full border px-3 py-1 text-[11px] uppercase tracking-[0.22em] backdrop-blur" />
            <E as="h1" value={spec.hero.headline} onSet={(v) => set({ hero: { ...spec.hero, headline: v } })} className="mt-6 max-w-4xl text-5xl font-bold leading-[1.02] tracking-tight md:text-7xl" />
            <E as="p" value={spec.hero.sub} onSet={(v) => set({ hero: { ...spec.hero, sub: v } })} className="mt-5 max-w-xl text-base md:text-lg" />
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#cta" className="nx-btn nx-grad-anim rounded-full px-7 py-3.5 text-sm font-semibold" style={{ background: accentGrad, color: p.bg, boxShadow: `0 20px 60px -15px ${p.accent}` }}>{spec.hero.ctaPrimary}</a>
              <a href="#features" className="nx-btn rounded-full border px-7 py-3.5 text-sm font-semibold backdrop-blur" style={{ borderColor: `${p.text}22`, color: p.text, background: `${p.surface}55` }}>{spec.hero.ctaSecondary}</a>
            </div>
            {spec.images?.hero && (
              <div className="mt-12 grid gap-4 md:grid-cols-3 md:grid-rows-2">
                <div className="relative overflow-hidden rounded-3xl border md:col-span-2 md:row-span-2" style={{ borderColor: `${p.text}1f`, boxShadow: `0 40px 120px -30px ${p.accent}` }}>
                  <img src={sanitizeImageUrl(spec.images.hero)} alt="" loading="lazy" className="h-full min-h-[320px] w-full object-cover" />
                </div>
                {(spec.images.gallery ?? []).slice(0, 2).map((src, i) => (
                  <div key={i} className="relative overflow-hidden rounded-2xl border" style={{ borderColor: `${p.text}1f` }}>
                    <img src={sanitizeImageUrl(src)} alt="" loading="lazy" className="h-full min-h-[150px] w-full object-cover" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </header>
      ) : (
      <header style={{ order: orderOf("hero") }} className={`relative overflow-hidden px-8 ${spec.style?.layout === "minimal" ? "text-left max-w-6xl mx-auto" : "text-center"} ${spec.style?.density === "compact" ? "py-16" : "py-28"}`}>
        <div className="pointer-events-none absolute inset-0" style={{ background: heroGlow }} />
        <div
          className="pointer-events-none absolute left-[10%] top-[20%] h-40 w-40 rounded-full blur-3xl nx-float"
          style={{ background: p.accent, opacity: 0.35 }}
        />
        <div
          className="pointer-events-none absolute right-[12%] top-[40%] h-52 w-52 rounded-full blur-3xl nx-float"
          style={{ background: p.accent2, opacity: 0.25, animationDelay: "1.5s" }}
        />
        <div className="relative nx-fadein">
          <E
            value={spec.hero.eyebrow}
            onSet={(v) => set({ hero: { ...spec.hero, eyebrow: v } })}
            className="inline-block rounded-full border px-3 py-1 text-[11px] uppercase tracking-[0.22em] backdrop-blur"
          />
          <E
            as="h1"
            value={spec.hero.headline}
            onSet={(v) => set({ hero: { ...spec.hero, headline: v } })}
            className="mx-auto mt-7 max-w-3xl text-5xl font-bold leading-[1.02] tracking-tight md:text-7xl"
          />
          <E
            as="p"
            value={spec.hero.sub}
            onSet={(v) => set({ hero: { ...spec.hero, sub: v } })}
            className="mx-auto mt-6 max-w-xl text-base md:text-lg"
          />
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <a
              href="#cta"
              className="nx-btn nx-grad-anim rounded-full px-7 py-3.5 text-sm font-semibold"
              style={{
                background: accentGrad,
                color: p.bg,
                boxShadow: `0 20px 60px -15px ${p.accent}`,
              }}
            >
              {spec.hero.ctaPrimary}
            </a>
            <a
              href="#features"
              className="nx-btn rounded-full border px-7 py-3.5 text-sm font-semibold backdrop-blur"
              style={{ borderColor: `${p.text}22`, color: p.text, background: `${p.surface}55` }}
            >
              {spec.hero.ctaSecondary}
            </a>
          </div>
          {spec.images?.hero && (
            <div
              className="relative mx-auto mt-16 max-w-5xl overflow-hidden rounded-3xl border"
              style={{ borderColor: `${p.text}1f`, boxShadow: `0 40px 120px -30px ${p.accent}` }}
            >
              <img
                src={sanitizeImageUrl(spec.images.hero)}
                alt={spec.hero.headline}
                loading="lazy"
                className="h-[380px] w-full object-cover md:h-[520px]"
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{ background: `linear-gradient(180deg, transparent 40%, ${p.bg}cc)` }}
              />
            </div>
          )}
        </div>
      </header>
      )}

      {spec.images?.gallery?.length ? (
        <section style={{ order: orderOf("gallery") }} className={`px-4 sm:px-8 ${spec.style?.density === "compact" ? "py-10" : "py-20"}`} data-reveal>
          <div className="mx-auto grid max-w-6xl auto-rows-[140px] grid-cols-2 gap-3 sm:auto-rows-[180px] sm:gap-4 md:grid-cols-4 md:auto-rows-[200px]">
            {spec.images.gallery.map((src, i) => {
              // padrão de mosaico: destaque a cada 5 imagens, alturas variadas
              const mod = i % 6;
              const spanClass =
                mod === 0 ? "row-span-2 col-span-2" :
                mod === 3 ? "md:row-span-2" :
                mod === 4 ? "md:col-span-2" :
                "";
              return (
                <div
                  key={i}
                  data-reveal
                  data-delay={i * 60}
                  className={`nx-card group relative overflow-hidden rounded-2xl border ${spanClass}`}
                  style={{ borderColor: `${p.text}14` }}
                >
                  <img
                    src={sanitizeImageUrl(src)}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{ background: `linear-gradient(180deg, transparent 55%, ${p.bg}aa)` }}
                  />
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <section id="stats" style={{ order: orderOf("stats") }} className="px-8" data-reveal>
        <div
          className="mx-auto grid max-w-6xl grid-cols-2 gap-px overflow-hidden rounded-2xl md:grid-cols-3"
          style={{ background: `${p.text}10`, border: cardBorder }}
        >
          {spec.stats.map((s, i) => (
            <div
              key={i}
              className="px-6 py-10 text-center backdrop-blur"
              style={{ background: glass }}
            >
              <div
                className="text-3xl font-bold md:text-5xl"
                style={{
                  background: accentGrad,
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  backgroundClip: "text",
                }}
              >
                {s.value}
              </div>
              <div className="mt-2 text-xs uppercase tracking-[0.18em]" style={{ color: p.muted }}>
                {s.label}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="features" style={{ order: orderOf("features") }} className={`px-8 ${spec.style?.density === "compact" ? "py-16" : "py-28"}`}>
        <div className="mx-auto max-w-6xl">
          <h2 data-reveal className="max-w-2xl text-3xl font-bold tracking-tight md:text-5xl">
            Tudo o que você precisa. Nada que você não precisa.
          </h2>
          {featuresVariant === "bento" ? (
            <div className="mt-14 grid auto-rows-[180px] grid-cols-2 gap-4 md:grid-cols-4">
              {spec.features.map((f, i) => {
                const big = i % 5 === 0;
                return (
                  <div
                    key={i}
                    data-reveal
                    data-delay={i * 70}
                    className={`nx-card relative overflow-hidden rounded-3xl border p-6 backdrop-blur ${big ? "md:col-span-2 md:row-span-2" : "md:col-span-1"}`}
                    style={{ background: glass, borderColor: `${p.text}14` }}
                  >
                    <div
                      className="grid h-11 w-11 place-items-center rounded-xl text-xl"
                      style={{ background: `linear-gradient(135deg, ${p.accent}33, ${p.accent2}22)`, border: `1px solid ${p.accent}33` }}
                    >
                      {f.icon}
                    </div>
                    <h3 className={`mt-4 font-semibold ${big ? "text-2xl" : "text-lg"}`}>{f.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed" style={{ color: p.muted }}>{f.desc}</p>
                    <div className="pointer-events-none absolute -bottom-10 -right-10 h-32 w-32 rounded-full blur-3xl" style={{ background: p.accent, opacity: 0.18 }} />
                  </div>
                );
              })}
            </div>
          ) : featuresVariant === "timeline" ? (
            <div className="relative mt-14 space-y-6 border-l-2 pl-8" style={{ borderColor: `${p.accent}55` }}>
              {spec.features.map((f, i) => (
                <div key={i} data-reveal data-delay={i * 70} className="relative">
                  <div className="absolute -left-[42px] grid h-9 w-9 place-items-center rounded-full text-sm font-bold" style={{ background: accentGrad, color: p.bg }}>{i + 1}</div>
                  <div className="nx-card rounded-2xl border p-6 backdrop-blur" style={{ background: glass, borderColor: `${p.text}14` }}>
                    <h3 className="text-lg font-semibold">{f.icon} {f.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed" style={{ color: p.muted }}>{f.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
          <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-3">
            {spec.features.map((f, i) => (
              <div
                key={i}
                data-reveal
                data-delay={i * 80}
                className="nx-card rounded-2xl border p-7 backdrop-blur"
                style={{ background: glass, borderColor: `${p.text}14` }}
              >
                <div
                  className="grid h-11 w-11 place-items-center rounded-xl text-xl"
                  style={{
                    background: `linear-gradient(135deg, ${p.accent}33, ${p.accent2}22)`,
                    border: `1px solid ${p.accent}33`,
                  }}
                >
                  {f.icon}
                </div>
                <h3 className="mt-5 text-lg font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: p.muted }}>
                  {f.desc}
                </p>
              </div>
            ))}
          </div>
          )}
        </div>
      </section>

      <section
        id="testimonials"
        className="relative px-8 py-28"
        style={{
          order: orderOf("testimonials"),
          background: `linear-gradient(180deg, ${p.surface}00, ${p.surface}aa, ${p.surface}00)`,
        }}
      >
        <div className="mx-auto max-w-6xl">
          <h2 data-reveal className="text-3xl font-bold tracking-tight md:text-5xl">
            Quem usa, recomenda.
          </h2>
          <div className={`mt-14 gap-6 ${testimonialsVariant === "masonry" ? "columns-1 md:columns-3 space-y-6" : testimonialsVariant === "wall" ? "grid grid-cols-1 md:grid-cols-2" : "grid grid-cols-1 md:grid-cols-3"}`}>
            {spec.testimonials.map((t, i) => (
              <div
                key={i}
                data-reveal
                data-delay={i * 80}
                className={`nx-card rounded-2xl backdrop-blur ${testimonialsVariant === "masonry" ? "break-inside-avoid mb-6 p-6" : testimonialsVariant === "wall" ? "p-10" : "p-7"}`}
                style={{
                  background: testimonialsVariant === "wall" && i % 2 === 0 ? `linear-gradient(135deg, ${p.accent}1a, ${p.accent2}11)` : glass,
                  border: cardBorder,
                }}
              >
                <div className="text-3xl leading-none" style={{ color: p.accent }}>"</div>
                <p className={`mt-2 leading-relaxed ${testimonialsVariant === "wall" ? "text-lg" : "text-sm"}`}>{t.quote}</p>
                <div className="mt-5 flex items-center gap-3">
                  <div className="grid h-9 w-9 place-items-center rounded-full text-xs font-bold" style={{ background: accentGrad, color: p.bg }}>{t.name.charAt(0)}</div>
                  <div>
                    <div className="text-sm font-semibold">{t.name}</div>
                    <div className="text-xs" style={{ color: p.muted }}>{t.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        id="faq"
        className="px-8 py-28"
        style={{ order: orderOf("faq"), background: `linear-gradient(180deg, ${p.surface}00, ${p.surface}99)` }}
      >
        <div className={`mx-auto ${faqVariant === "two-col" ? "max-w-6xl" : "max-w-3xl"}`}>
          <h2 data-reveal className="text-3xl font-bold tracking-tight md:text-5xl">
            Perguntas frequentes
          </h2>
          <div className={`mt-10 ${faqVariant === "two-col" ? "grid gap-4 md:grid-cols-2" : "space-y-3"}`}>
            {spec.faq.map((f, i) => (
              <details
                key={i}
                data-reveal
                data-delay={i * 60}
                className="nx-card group rounded-2xl p-5 backdrop-blur"
                style={{ background: glass, border: cardBorder }}
              >
                <summary className="cursor-pointer list-none text-sm font-semibold flex items-center justify-between">
                  <span>{f.q}</span>
                  <span
                    className="ml-4 text-lg transition-transform group-open:rotate-45"
                    style={{ color: p.accent }}
                  >
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed" style={{ color: p.muted }}>
                  {f.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section id="cta" style={{ order: orderOf("cta") }} className="px-8 py-28 text-center">
        <div
          data-reveal
          className="relative mx-auto max-w-3xl overflow-hidden rounded-3xl p-12 md:p-16"
          style={{
            background: `linear-gradient(135deg, ${p.accent}26, ${p.accent2}14, ${p.surface}cc)`,
            border: `1px solid ${p.accent}55`,
            boxShadow: `0 40px 100px -30px ${p.accent}`,
          }}
        >
          <div
            className="pointer-events-none absolute -top-20 left-1/2 h-60 w-60 -translate-x-1/2 rounded-full blur-3xl"
            style={{
              background: p.accent,
              opacity: 0.35,
              animation: "nx-pulse 4s ease-in-out infinite",
            }}
          />
          <div className="relative">
            <h2 className="text-3xl font-bold tracking-tight md:text-5xl">{spec.cta.headline}</h2>
            <p className="mx-auto mt-5 max-w-md text-sm md:text-base" style={{ color: p.muted }}>
              {spec.cta.sub}
            </p>
            {(() => { const { href, external } = resolveHref((spec.cta as any).link); return (
            <a
              href={href}
              {...extAttrs(external)}
              className="nx-btn nx-grad-anim mt-9 inline-block rounded-full px-8 py-4 text-sm font-semibold"
              style={{
                background: accentGrad,
                color: p.bg,
                boxShadow: `0 20px 60px -15px ${p.accent}`,
              }}
            >
              {spec.cta.button}
            </a>
            ); })()}
            {(spec.contact.phone || spec.contact.email || spec.contact.address) && (
              <div className="mt-6 space-y-1 text-sm" style={{ color: p.muted }}>
                {spec.contact.phone ? <div>{spec.contact.phone}</div> : null}
                {spec.contact.email ? <div>{spec.contact.email}</div> : null}
                {spec.contact.address ? <div>{spec.contact.address}</div> : null}
              </div>
            )}
          </div>
        </div>
      </section>

      {spec.sales?.problem && (
        <section id="problem" style={{ order: orderOf("problem") }} className="px-8 py-24" data-reveal>
          <div className="mx-auto max-w-5xl">
            <h2 className="max-w-3xl text-3xl font-bold tracking-tight md:text-5xl">{spec.sales.problem.headline}</h2>
            <div className="mt-10 grid gap-5 md:grid-cols-2">
              {spec.sales.problem.items.map((it, i) => (
                <div key={i} className="nx-card rounded-2xl border p-6 backdrop-blur" style={{ background: glass, borderColor: `${p.text}14` }}>
                  <div className="text-2xl" style={{ color: p.accent }}>✕</div>
                  <h3 className="mt-3 text-lg font-semibold">{it.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed" style={{ color: p.muted }}>{it.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {spec.sales?.solution && (
        <section id="solution" style={{ order: orderOf("solution") }} className="px-8 py-24" data-reveal>
          <div className="mx-auto max-w-6xl">
            <div className="max-w-3xl">
              <span className="inline-block rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em]" style={{ background: `${p.accent}1f`, color: p.accent }}>A solução</span>
              <h2 className="mt-4 text-3xl font-bold tracking-tight md:text-5xl">{spec.sales.solution.headline}</h2>
              {spec.sales.solution.sub && <p className="mt-4 text-base md:text-lg" style={{ color: p.muted }}>{spec.sales.solution.sub}</p>}
            </div>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {spec.sales.solution.items.map((it, i) => (
                <div key={i} className="nx-card rounded-2xl border p-7 backdrop-blur" style={{ background: glass, borderColor: `${p.text}14` }}>
                  <div className="grid h-11 w-11 place-items-center rounded-xl text-xl" style={{ background: `linear-gradient(135deg, ${p.accent}33, ${p.accent2}22)`, border: `1px solid ${p.accent}33` }}>{it.icon ?? "✓"}</div>
                  <h3 className="mt-5 text-lg font-semibold">{it.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed" style={{ color: p.muted }}>{it.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {spec.sales?.process && (
        <section id="process" style={{ order: orderOf("process") }} className="px-8 py-24" data-reveal>
          <div className="mx-auto max-w-5xl">
            <h2 className="text-3xl font-bold tracking-tight md:text-5xl">{spec.sales.process.headline}</h2>
            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {spec.sales.process.steps.map((s, i) => (
                <div key={i} className="nx-card relative rounded-2xl border p-7 backdrop-blur" style={{ background: glass, borderColor: `${p.text}14` }}>
                  <div className="grid h-10 w-10 place-items-center rounded-full text-sm font-bold" style={{ background: accentGrad, color: p.bg }}>{i + 1}</div>
                  <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed" style={{ color: p.muted }}>{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {spec.sales?.comparison && (
        <section id="comparison" style={{ order: orderOf("comparison") }} className="px-8 py-24" data-reveal>
          <div className="mx-auto max-w-5xl">
            <h2 className="text-3xl font-bold tracking-tight md:text-5xl">{spec.sales.comparison.headline}</h2>
            <div className="mt-10 overflow-hidden rounded-2xl border" style={{ borderColor: `${p.text}14`, background: glass }}>
              <div className="grid grid-cols-3 px-6 py-4 text-xs font-semibold uppercase tracking-[0.18em]" style={{ background: `${p.accent}14`, color: p.muted }}>
                <div>Critério</div>
                <div style={{ color: p.accent }}>{spec.sales.comparison.usLabel}</div>
                <div>{spec.sales.comparison.themLabel}</div>
              </div>
              {spec.sales.comparison.rows.map((r, i) => (
                <div key={i} className="grid grid-cols-3 px-6 py-4 text-sm" style={{ borderTop: `1px solid ${p.text}10` }}>
                  <div className="font-medium">{r.label}</div>
                  <div style={{ color: p.text }}>{r.us}</div>
                  <div style={{ color: p.muted }}>{r.them}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {spec.sales?.ctaMid && (
        <section id="ctaMid" style={{ order: orderOf("ctaMid") }} className="px-8 py-16 text-center" data-reveal>
          <div className="mx-auto max-w-3xl rounded-3xl border p-10" style={{ background: `linear-gradient(135deg, ${p.accent}1a, ${p.surface}cc)`, borderColor: `${p.accent}44` }}>
            <h3 className="text-2xl font-bold md:text-3xl">{spec.sales.ctaMid.headline}</h3>
            {(() => { const { href, external } = resolveHref((spec.sales!.ctaMid as any).link, "#offer"); return (
              <a href={href} {...extAttrs(external)} className="nx-btn nx-grad-anim mt-6 inline-block px-7 py-3.5 text-sm font-semibold" style={{ background: accentBg, color: accentColor, border: accentBorder, borderRadius: btnRadius, boxShadow: `0 20px 60px -15px ${p.accent}` }}>{spec.sales!.ctaMid!.button}</a>
            ); })()}
          </div>
        </section>
      )}

      {spec.sales?.bonuses && (
        <section id="bonuses" style={{ order: orderOf("bonuses") }} className="px-8 py-24" data-reveal>
          <div className="mx-auto max-w-5xl">
            <h2 className="text-3xl font-bold tracking-tight md:text-5xl">{spec.sales.bonuses.headline}</h2>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {spec.sales.bonuses.items.map((b, i) => (
                <div key={i} className="nx-card rounded-2xl border p-6 backdrop-blur" style={{ background: glass, borderColor: `${p.text}14` }}>
                  <div className="text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: p.accent }}>Bônus #{i + 1}</div>
                  <h3 className="mt-2 text-lg font-semibold">{b.title}</h3>
                  {b.value && <div className="mt-1 text-sm font-bold" style={{ color: p.accent2 }}>{b.value}</div>}
                  <p className="mt-2 text-sm leading-relaxed" style={{ color: p.muted }}>{b.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {spec.sales?.guarantee && (
        <section id="guarantee" style={{ order: orderOf("guarantee") }} className="px-8 py-20" data-reveal>
          <div className="mx-auto flex max-w-4xl flex-col items-center gap-6 rounded-3xl border p-10 text-center md:flex-row md:text-left" style={{ background: glass, borderColor: `${p.accent}44` }}>
            <div className="grid h-24 w-24 shrink-0 place-items-center rounded-full text-3xl font-black" style={{ background: accentGrad, color: p.bg }}>
              {spec.sales.guarantee.days}<span className="text-xs font-semibold tracking-wide">DIAS</span>
            </div>
            <div>
              <h3 className="text-2xl font-bold md:text-3xl">{spec.sales.guarantee.headline}</h3>
              <p className="mt-3 text-sm md:text-base" style={{ color: p.muted }}>{spec.sales.guarantee.sub}</p>
            </div>
          </div>
        </section>
      )}

      {spec.sales?.offer && (
        <section id="offer" style={{ order: orderOf("offer") }} className="px-8 py-24" data-reveal>
          <div className="mx-auto max-w-3xl overflow-hidden rounded-3xl border" style={{ borderColor: `${p.accent}55`, background: `linear-gradient(160deg, ${p.surface}f0, ${p.accent}14)`, boxShadow: `0 40px 100px -30px ${p.accent}` }}>
            <div className="p-10 text-center">
              <h2 className="text-3xl font-bold tracking-tight md:text-4xl">{spec.sales.offer.headline}</h2>
              <div className="mt-8 flex flex-wrap items-baseline justify-center gap-3">
                {spec.sales.offer.oldPrice && <span className="text-lg line-through" style={{ color: p.muted }}>{spec.sales.offer.oldPrice}</span>}
                <span className="text-5xl font-black md:text-6xl" style={{ background: accentGrad, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>{spec.sales.offer.price}</span>
              </div>
              {spec.sales.offer.installments && <p className="mt-2 text-sm" style={{ color: p.muted }}>{spec.sales.offer.installments}</p>}
              <ul className="mx-auto mt-8 max-w-md space-y-2 text-left text-sm">
                {spec.sales.offer.conditions.map((c, i) => (
                  <li key={i} className="flex items-start gap-2"><span style={{ color: p.accent }}>✓</span><span>{c}</span></li>
                ))}
              </ul>
              {(() => { const { href, external } = resolveHref((spec.sales!.offer as any).link); return (
                <a href={href} {...extAttrs(external)} className="nx-btn nx-grad-anim mt-9 inline-block px-9 py-4 text-base font-bold" style={{ background: accentGrad, color: p.bg, borderRadius: btnRadius, boxShadow: `0 24px 60px -15px ${p.accent}` }}>{spec.sales!.offer!.button}</a>
              ); })()}
            </div>
          </div>
        </section>
      )}

      {spec.sales?.urgency && (
        <section id="urgency" style={{ order: orderOf("urgency") }} className="px-8 py-12 text-center" data-reveal>
          <div className="mx-auto max-w-3xl rounded-2xl border p-6" style={{ borderColor: `${p.accent}55`, background: `${p.accent}10` }}>
            <div className="text-xs font-bold uppercase tracking-[0.22em]" style={{ color: p.accent }}>⏱ {spec.sales.urgency.headline}</div>
            <p className="mt-2 text-sm" style={{ color: p.muted }}>{spec.sales.urgency.sub}</p>
          </div>
        </section>
      )}

      <footer
        className="px-8 py-10 text-center text-xs"
        style={{ order: orderOf("footer"), color: p.muted, borderTop: `1px solid ${p.text}10` }}
      >
        <div>{spec.footer}</div>
      </footer>

      {spec.contact?.whatsapp && (
        <a
          href={`https://wa.me/${spec.contact.whatsapp.replace(/\D/g, "")}`}
          target="_blank"
          rel="noreferrer"
          aria-label="WhatsApp"
          className="nx-btn fixed bottom-20 right-4 z-[59] inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold shadow-2xl"
          style={{ background: "#25D366", color: "#062a14" }}
        >
          💬 WhatsApp
        </a>
      )}


      {showNexoraBadge && (
        <a
          href="https://nexorasaas.lovable.app"
          target="_blank"
          rel="noreferrer"
          className="nx-btn fixed bottom-4 right-4 z-[60] inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium shadow-2xl backdrop-blur-xl"
          style={{
            borderColor: `${p.text}22`,
            background: `${p.bg}cc`,
            color: p.text,
            boxShadow: `0 10px 30px -10px ${p.accent}`,
          }}
        >
          <span
            style={{
              background: accentGrad,
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}
          >
            ⚡
          </span>
          <span>Criado com</span>
          <span
            className="font-semibold"
            style={{
              background: accentGrad,
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}
          >
            Nexora AI
          </span>
        </a>
      )}
    </div>
  );
}

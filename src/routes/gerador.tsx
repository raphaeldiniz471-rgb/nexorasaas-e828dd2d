import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Sparkles,
  Wand2,
  Loader2,
  ArrowLeft,
  Pencil,
  Check,
  Rocket,
  Copy,
  ExternalLink,
  Globe,
  Paperclip,
  Plug,
  X,
} from "lucide-react";
import { IntegrationsDialog, type IntegrationConfig } from "@/components/IntegrationsDialog";


import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { generateSite, clarifySite, type SiteSpec } from "@/lib/site-generator.functions";
import { generateSiteLocal } from "@/lib/site-generator-local.functions";
import { publishGeneratedSite } from "@/lib/site-publish.functions";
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

function slugifySiteName(value?: string | null): string {
  return (value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function Gerador() {
  const SITE_URL =
    (import.meta.env.VITE_PUBLIC_URL as string | undefined) ?? "https://mynexora.org";
  const navigate = useNavigate();
  const [authed, setAuthed] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [site, setSite] = useState<SiteSpec | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);
  const run = useServerFn(generateSite);
  const runLocal = useServerFn(generateSiteLocal);
  const runPublish = useServerFn(publishGeneratedSite);
  const askClarify = useServerFn(clarifySite);
  const [localMode, setLocalMode] = useState(true);
  const [questions, setQuestions] = useState<{ q: string; options: string[] }[]>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[][]>([]);
  const [clarifying, setClarifying] = useState(false);
  const [customSlug, setCustomSlug] = useState("");
  type Reference = { kind: "image" | "video"; url: string; name: string };
  const [references, setReferences] = useState<Reference[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationConfig[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem("nx_integrations") ?? "[]");
    } catch {
      return [];
    }
  });
  const [integrationsOpen, setIntegrationsOpen] = useState(false);
  const updateIntegrations = (v: IntegrationConfig[]) => {
    setIntegrations(v);
    try {
      localStorage.setItem("nx_integrations", JSON.stringify(v));
    } catch {}
  };

  const addFiles = async (files: FileList | null) => {
    if (!files) return;
    const remaining = Math.max(0, 6 - references.length);
    const list = Array.from(files).slice(0, remaining);
    const next: Reference[] = [];
    for (const f of list) {
      const isImage = f.type.startsWith("image/");
      const isVideo = f.type.startsWith("video/");
      if (!isImage && !isVideo) continue;
      const limitMB = isImage ? 6 : 12;
      if (f.size > limitMB * 1024 * 1024) {
        toast.error(`${f.name} excede ${limitMB}MB.`);
        continue;
      }
      const url = await new Promise<string>((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result ?? ""));
        r.onerror = () => rej(r.error);
        r.readAsDataURL(f);
      });
      next.push({ kind: isImage ? "image" : "video", url, name: f.name });
    }
    if (next.length) setReferences((p) => [...p, ...next]);
  };


  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setCheckingAuth(false);
      navigate({ to: "/auth" });
    }, 2500);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setAuthed(false);
        setCheckingAuth(false);
        window.clearTimeout(timeout);
        navigate({ to: "/auth" });
      } else {
        setAuthed(true);
        setCheckingAuth(false);
        window.clearTimeout(timeout);
      }
    });

    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) {
        setAuthed(false);
        setCheckingAuth(false);
        window.clearTimeout(timeout);
        navigate({ to: "/auth" });
      } else {
        setAuthed(true);
        setCheckingAuth(false);
        window.clearTimeout(timeout);
      }
    });

    return () => {
      window.clearTimeout(timeout);
      subscription.unsubscribe();
    };
  }, [navigate]);

  const [savedId, setSavedId] = useState<string | null>(null);

  const generate = async (p: string) => {
    if (!p.trim()) return;
    setLoading(true);
    setSite(null);
    setPublishedSlug(null);
    setSavedId(null);
    try {
      const { validateSiteSpec, withRetry } = await import("@/lib/quality-agent");
      const raw = await withRetry(
        async (attempt) =>
          localMode
            ? await runLocal({ data: { prompt: p, seed: `${Date.now()}-${attempt}` } })
            : await run({ data: { prompt: p, references: references.length ? references.map(({ kind, url, name }) => ({ kind, url, name })) : undefined, integrations: integrations.length ? integrations.map((i) => ({ provider: i.provider, category: i.category, fields: Object.keys(i.fields) })) : undefined } }),
        {
          tries: 3,
          validate: (v) => validateSiteSpec(v).ok,
          onRetry: (i, err) => console.warn(`[QualityAgent] tentativa ${i} falhou`, err),
        },
      );
      const report = validateSiteSpec(raw);
      if (report.issues.length) console.warn("[QualityAgent] auto-correções:", report.issues);
      const spec = report.fixed;
      setSite(spec);
      setQuestions([]);
      setAnswers([]);
      setSelected([]);
      setCustomSlug(slugifySiteName(spec.brand));
      toast.success("Site gerado!");
      try {
        const { data: sess } = await supabase.auth.getSession();
        const uid = sess.session?.user.id;
        if (uid) {
          const { data: saved } = await supabase
            .from("generated_sites")
            .insert({ user_id: uid, prompt: p, spec: spec as never, brand: spec.brand })
            .select("id")
            .single();
          if (saved?.id) setSavedId(saved.id);
        }
      } catch (err) {
        console.error("save history", err);
      }
    } catch (e) {
      console.error(e);
      const msg = (e as Error).message || "";
      if (msg.startsWith("NO_CREDITS")) {
        toast.error(msg.replace(/^NO_CREDITS:/, ""), {
          action: { label: "Comprar créditos", onClick: () => navigate({ to: "/creditos" }) },
          duration: 8000,
        });
      } else {
        toast.error("Falha ao gerar. Tente novamente.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!prompt.trim()) return;
    if (!localMode && prompt.trim().length > 800 && questions.length === 0) {
      setClarifying(true);
      try {
        const res = await askClarify({ data: { prompt } });
        if (res.questions.length > 0) {
          setQuestions(res.questions);
          setAnswers(new Array(res.questions.length).fill(""));
          setSelected(res.questions.map(() => []));
          toast.info("Algumas perguntas para refinar o site.");
        } else {
          await generate(prompt);
        }
      } catch (e) {
        console.error(e);
        await generate(prompt);
      } finally {
        setClarifying(false);
      }
      return;
    }
    if (questions.length > 0) {
      const enriched = `${prompt}\n\nRespostas a perguntas de refinamento:\n${questions
        .map((item, i) => {
          const chips = (selected[i] ?? []).join(", ");
          const free = answers[i]?.trim() ?? "";
          const resp = [chips, free].filter(Boolean).join(" | ") || "(sem resposta)";
          return `- ${item.q}\n  Resposta: ${resp}`;
        })
        .join("\n")}`;
      await generate(enriched);
      return;
    }
    await generate(prompt);
  };

  const runOverflowTests = async (): Promise<{ pass: boolean; failures: string[] }> => {
    const root = document.querySelector<HTMLElement>('[data-nx-root="1"]');
    if (!root) return { pass: true, failures: [] };
    const wrapper = root.parentElement as HTMLElement | null;
    if (!wrapper) return { pass: true, failures: [] };
    const original = wrapper.style.cssText;
    const breakpoints = [
      { name: "mobile", w: 375 },
      { name: "tablet", w: 768 },
      { name: "desktop", w: 1280 },
    ];
    const failures: string[] = [];
    for (const bp of breakpoints) {
      wrapper.style.width = `${bp.w}px`;
      wrapper.style.maxWidth = `${bp.w}px`;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await new Promise((r) => setTimeout(r, 250));
      const overflowX = root.scrollWidth - root.clientWidth;
      let clipped = 0;
      root.querySelectorAll<HTMLElement>("h1,h2,h3,p,span,a,button").forEach((el) => {
        if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow === "hidden")
          clipped++;
      });
      if (overflowX > 2) failures.push(`${bp.name}: overflow-x ${overflowX}px`);
      if (clipped > 0) failures.push(`${bp.name}: ${clipped} elemento(s) com texto cortado`);
    }
    wrapper.style.cssText = original;
    await new Promise((r) => setTimeout(r, 50));
    return { pass: failures.length === 0, failures };
  };

  const publish = async () => {
    if (!site) return;
    setPublishing(true);
    try {
      const test = await runOverflowTests();
      if (!test.pass) {
        toast.error("Layout com problemas: " + test.failures.join(" • "), { duration: 8000 });
        setPublishing(false);
        return;
      }
      const slugBase =
        (customSlug.trim() || site.brand)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 40) || "site";
      const { slug } = await runPublish({ data: { spec: site as never, slug: slugBase } });
      setPublishedSlug(slug);
      if (savedId) {
        await supabase
          .from("generated_sites")
          .update({ published_slug: slug, spec: site as never })
          .eq("id", savedId);
      }
      toast.success("Site publicado!");
    } catch (e) {
      console.error(e);
      toast.error((e as Error).message || "Falha ao publicar. Tente outro nome de domínio.");
    } finally {
      setPublishing(false);
    }
  };

  if (checkingAuth || !authed) {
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
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 py-4">
          <Link
            to="/area"
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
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

      <section className="relative z-10 mx-auto max-w-4xl px-4 sm:px-6 pt-12">
        <div className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            <Sparkles className="h-3 w-3 text-violet-300" /> IA Premium
          </span>
          <h1 className="mt-5 text-balance text-3xl font-semibold tracking-tight sm:text-5xl">
            Descreva uma ideia. <span className="text-gradient">Receba um site de milhões.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm text-muted-foreground">
            Identidade visual, copy, layout e estrutura geradas com qualidade de agência. Sem
            aparência de IA.
          </p>
        </div>

        <div className="card-premium mt-8 rounded-3xl p-3">
          <Textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Descreva seu site com o máximo de detalhes (nicho, público, oferta, tom, cores, CTA...)"
            className="min-h-[160px] resize-y border-0 bg-transparent text-base placeholder:text-muted-foreground/60 focus-visible:ring-0"
            disabled={loading || clarifying}
          />
          {references.length > 0 && (
            <div className="flex flex-wrap gap-2 px-3 pt-3">
              {references.map((r, i) => (
                <div
                  key={i}
                  className="group relative h-16 w-16 overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]"
                  title={r.name}
                >
                  {r.kind === "image" ? (
                    <img src={r.url} alt={r.name} className="h-full w-full object-cover" />
                  ) : (
                    <video
                      src={r.url}
                      className="h-full w-full object-cover"
                      muted
                      playsInline
                    />
                  )}
                  <span className="absolute bottom-0 left-0 right-0 bg-black/60 px-1 py-0.5 text-center text-[9px] uppercase tracking-wider text-white/80">
                    {r.kind === "image" ? "img" : "vídeo"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setReferences((p) => p.filter((_, idx) => idx !== i))}
                    className="absolute right-0.5 top-0.5 rounded-full bg-black/70 p-0.5 text-white opacity-0 transition group-hover:opacity-100"
                    aria-label="Remover"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/5 px-3 pt-3 mt-3">
            <div className="flex items-center gap-2">
              <label
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.02] px-3 py-1.5 text-xs text-muted-foreground transition hover:border-white/20 hover:text-foreground"
                title="Anexar imagens ou vídeos como referência de design (máx. 6)"
              >
                <Paperclip className="h-3.5 w-3.5" />
                Fixar referência
                <input
                  type="file"
                  accept="image/*,video/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    addFiles(e.target.files);
                    e.target.value = "";
                  }}
                  disabled={loading || clarifying || references.length >= 6}
                />
              </label>
              <button
                type="button"
                onClick={() => setIntegrationsOpen(true)}
                disabled={loading || clarifying}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.02] px-3 py-1.5 text-xs text-muted-foreground transition hover:border-white/20 hover:text-foreground disabled:opacity-40"
                title="Conectar serviços externos (pagamentos, IA, banco, marketing, comunicação, automação)"
              >
                <Plug className="h-3.5 w-3.5" />
                Integrações
                {integrations.length > 0 && (
                  <span className="rounded-full bg-emerald-400/20 px-1.5 text-[10px] text-emerald-300">
                    {integrations.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setLocalMode((v) => !v)}
                disabled={loading || clarifying}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition ${localMode ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300" : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20 hover:text-foreground"}`}
                title="Modo local: usa apenas a biblioteca interna (1 crédito). Desligado usa IA externa (20 créditos)."
              >
                {localMode ? "⚡ Local · 1 crédito" : "🧠 IA · 20 créditos"}
              </button>
              <span className="text-[11px] text-muted-foreground">
                {references.length > 0
                  ? `${references.length}/6 fixada(s)`
                  : "Briefings detalhados são bem-vindos"}
              </span>
            </div>


            <Button
              onClick={handleSubmit}
              disabled={
                loading ||
                clarifying ||
                !prompt.trim() ||
                (questions.length > 0 &&
                  questions.some(
                    (_, index) => !(answers[index]?.trim() || (selected[index]?.length ?? 0) > 0),
                  ))
              }
              className="bg-gradient-to-r from-violet-500 to-sky-400 text-black hover:opacity-90"
            >
              {loading || clarifying ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Wand2 className="h-4 w-4" />
              )}
              {clarifying
                ? "Analisando..."
                : loading
                  ? "Gerando..."
                  : questions.length > 0
                    ? "Gerar com respostas"
                    : "Gerar site"}
            </Button>
          </div>
        </div>

        {questions.length > 0 && (
          <div className="card-premium mt-4 rounded-3xl p-5 space-y-3">
            <div className="text-xs uppercase tracking-wider text-violet-300">
              Refinamento da IA
            </div>
            {questions.map((item, i) => (
              <div key={i} className="space-y-2">
                <label className="block text-sm font-medium">{item.q}</label>
                {item.options.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {item.options.map((opt) => {
                      const active = selected[i]?.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setSelected((prev) =>
                              prev.map((arr, idx) => {
                                if (idx !== i) return arr;
                                return active ? arr.filter((o) => o !== opt) : [...arr, opt];
                              }),
                            )
                          }
                          className={`rounded-full border px-3 py-1 text-xs transition ${active ? "border-violet-400 bg-violet-500/20 text-white" : "border-white/10 bg-white/[0.02] text-muted-foreground hover:text-foreground"}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}
                <Textarea
                  value={answers[i] ?? ""}
                  onChange={(e) =>
                    setAnswers((prev) => prev.map((a, idx) => (idx === i ? e.target.value : a)))
                  }
                  className="min-h-[50px] bg-white/[0.02] border-white/10 text-sm"
                  placeholder="Detalhes adicionais (opcional)..."
                />
              </div>
            ))}
          </div>
        )}

        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => {
                setPrompt(s);
                setQuestions([]);
                setAnswers([]);
                generate(s);
              }}
              disabled={loading || clarifying}
              className="rounded-full border border-white/10 bg-white/[0.02] px-3 py-1.5 text-xs text-muted-foreground transition hover:border-white/20 hover:text-foreground disabled:opacity-40"
            >
              {s}
            </button>
          ))}
        </div>
      </section>

      {loading && (
        <div className="relative z-10 mx-auto mt-16 max-w-4xl px-4 sm:px-6 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-violet-300" />
          <p className="mt-3 text-sm text-muted-foreground">
            Designer sênior + copywriter trabalhando...
          </p>
        </div>
      )}

      {site && (
        <section className="relative z-10 mx-auto mt-16 max-w-7xl px-4 sm:px-6 pb-16">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-muted-foreground">Pré-visualização</h2>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setEditMode(!editMode)}
                className="border-white/10 bg-white/[0.02]"
              >
                {editMode ? (
                  <>
                    <Check className="h-4 w-4" /> Concluir
                  </>
                ) : (
                  <>
                    <Pencil className="h-4 w-4" /> Editar
                  </>
                )}
              </Button>
              <Button
                size="sm"
                onClick={publish}
                disabled={publishing}
                className="bg-gradient-to-r from-violet-500 to-sky-400 text-black hover:opacity-90"
              >
                {publishing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Rocket className="h-4 w-4" />
                )}
                {publishing ? "Publicando..." : "Publicar site"}
              </Button>
            </div>
          </div>

          {!publishedSlug && (
            <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.02] p-3">
              <Globe className="h-4 w-4 text-violet-300 shrink-0" />
              <span className="text-xs text-muted-foreground shrink-0">Seu domínio:</span>
              <Input
                value={customSlug}
                onChange={(e) =>
                  setCustomSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))
                }
                placeholder="meu-site"
                className="h-8 flex-1 min-w-[140px] bg-transparent border-white/10 text-sm"
              />
              <span className="text-xs text-muted-foreground truncate">/ URL pública</span>
            </div>
          )}

          {publishedSlug && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.04] p-4">
              <div className="min-w-0">
                <div className="text-xs uppercase tracking-wider text-emerald-300">
                  Site publicado
                </div>
                <a
                  href={`https://mynexora.org/s/${publishedSlug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="block truncate text-sm font-medium text-foreground hover:underline"
                >
                  https://mynexora.org/s/{publishedSlug}
                </a>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(`https://mynexora.org/s/${publishedSlug}`);
                    toast.success("Link copiado!");
                  }}
                  className="border-white/10 bg-white/[0.02]"
                >
                  <Copy className="h-4 w-4" /> Copiar link
                </Button>
                <a
                  href={`https://mynexora.org/s/${publishedSlug}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Button size="sm" className="bg-white text-black hover:bg-white/90">
                    <ExternalLink className="h-4 w-4" /> Abrir
                  </Button>
                </a>
              </div>
            </div>
          )}

          <div className="overflow-hidden rounded-3xl border border-white/10 shadow-2xl">
            <SitePreview
              spec={site}
              editMode={editMode}
              onChange={setSite}
              showNexoraBadge={false}
            />
          </div>
        </section>
      )}
      <IntegrationsDialog
        open={integrationsOpen}
        onOpenChange={setIntegrationsOpen}
        integrations={integrations}
        setIntegrations={updateIntegrations}
      />
    </main>
  );
}

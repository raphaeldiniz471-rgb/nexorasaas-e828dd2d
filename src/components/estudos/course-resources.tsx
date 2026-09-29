import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileText, Loader2, Map, PlayCircle, Presentation } from "lucide-react";
import { useState } from "react";
import { aulasCourseMaterials, aulasCourseVideos } from "@/lib/education/education.functions";

function ytId(url: string) {
  try { const u = new URL(url); return u.hostname === "youtu.be" ? u.pathname.slice(1) : u.searchParams.get("v"); } catch { return null; }
}

export function CourseVideos({ journeyId }: { journeyId: string }) {
  const fn = useServerFn(aulasCourseVideos);
  const q = useQuery({ queryKey: ["course-videos", journeyId], queryFn: () => fn({ data: { journeyId } }), staleTime: 10 * 60_000 });
  const [open, setOpen] = useState<string | null>(null);
  const vids = (q.data as any[]) ?? [];
  return (
    <section className="rounded-lg border bg-card p-4">
      <h2 className="font-medium">Vídeos essenciais do curso</h2>
      <p className="text-xs text-muted-foreground">Aulas do YouTube sobre os assuntos mais cobrados.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {q.isLoading && [0, 1, 2, 3].map((i) => <div key={i} className="aspect-video animate-pulse rounded-lg bg-muted" />)}
        {vids.map((v) => {
          const id = ytId(v.url);
          return (
            <article key={v.url} className="overflow-hidden rounded-lg border">
              {open === v.url && id ? (
                <iframe className="aspect-video w-full" src={`https://www.youtube.com/embed/${id}?autoplay=1`} title={v.title} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
              ) : (
                <button type="button" onClick={() => (id ? setOpen(v.url) : window.open(v.url, "_blank"))} className="relative block aspect-video w-full bg-muted">
                  {id && <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" className="h-full w-full object-cover" loading="lazy" />}
                  <span className="absolute inset-0 grid place-items-center"><span className="grid h-12 w-12 place-items-center rounded-full bg-primary text-primary-foreground"><PlayCircle className="h-6 w-6" /></span></span>
                </button>
              )}
              <div className="p-3"><p className="line-clamp-2 text-sm font-medium">{v.title}</p><p className="text-xs text-muted-foreground">{v.channel || "YouTube"}</p></div>
            </article>
          );
        })}
        {!q.isLoading && vids.length < 4 && <p className="col-span-full text-xs text-muted-foreground">Buscando mais vídeos confiáveis para este curso…</p>}
      </div>
    </section>
  );
}

const ICON: Record<string, typeof FileText> = { pdf: FileText, mapa: Map, slides: Presentation };

export function CourseMaterials({ journeyId, compact }: { journeyId: string; compact?: boolean }) {
  const fn = useServerFn(aulasCourseMaterials);
  const q = useQuery({
    queryKey: ["course-materials", journeyId],
    queryFn: () => fn({ data: { journeyId } }),
    refetchInterval: (query) => ((query.state.data as any[])?.some((m) => m.status === "preparing") ? 4000 : false),
  });
  const items = (q.data as any[]) ?? [];
  return (
    <section className="rounded-lg border bg-card p-4">
      <h2 className={compact ? "text-sm font-semibold" : "font-medium"}>Materiais do curso</h2>
      {!compact && <p className="text-xs text-muted-foreground">Prontos para abrir: apostila, mapa mental e slides.</p>}
      <div className="mt-3 grid gap-2">
        {q.isLoading && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Preparando materiais…</p>}
        {items.map((m) => {
          const Icon = ICON[m.role] ?? FileText;
          const inner = <><Icon className="h-4 w-4 text-primary" /><span className="flex-1">{m.label}</span><span className="text-xs text-muted-foreground">{m.status === "ready" ? "Abrir" : m.status === "failed" ? "Indisponível" : <span className="inline-flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" />{m.progress}%</span>}</span></>;
          return m.status === "ready" && m.documentId
            ? <Link key={m.role} to="/documentos/$id" params={{ id: m.documentId }} className="flex items-center gap-3 rounded-md border px-3 py-2 text-sm hover:bg-muted">{inner}</Link>
            : <div key={m.role} className="flex items-center gap-3 rounded-md border px-3 py-2 text-sm opacity-70">{inner}</div>;
        })}
      </div>
    </section>
  );
}

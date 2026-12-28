import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Files, Globe, Plus, Loader2, CheckCircle2, Clock, Database, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProjectPages } from "@/hooks/use-project-pages";
import { ProjectLoadMore } from "@/components/ai-builder/project-load-more";
import { isProjectPublished } from "@/lib/project-thumbnail";
import { ProjectThumbnail } from "@/components/ai-builder/project-thumbnail";
import { ProjectConveyor } from "@/components/ai-builder/project-conveyor";
import { projectGalleryPages } from "@/lib/project-gallery";
import "@/components/ai-builder/project-gallery.css";

export const Route = createFileRoute("/_authenticated/meus-sites")({
  component: MySitesPage,
  head: () => ({ meta: [
    { title: "Meus projetos · Nexora Studio" },
    { name: "description", content: "Seus projetos Nexora, publicados e em rascunho, com prévias e acesso à edição." },
    { property: "og:title", content: "Meus projetos · Nexora Studio" },
    { property: "og:description", content: "Sua galeria de projetos e prévias na Nexora." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
});

export function MySitesPage({ onOpenProject, onNewProject }: {
  onOpenProject?: (projectId: string) => void;
  onNewProject?: () => void;
} = {}) {
  const navigate = useNavigate();
  const sites = useProjectPages();
  const openProject = (id: string) => {
    if (onOpenProject) onOpenProject(id);
    else void navigate({ to: "/ai-builder", search: { project: id } as never });
  };
  const newProject = () => {
    if (onNewProject) onNewProject();
    else void navigate({ to: "/ai-builder" });
  };
  return (
    <div className="nx-studio-projects w-full min-w-0 space-y-4 px-2 py-4 sm:px-6 sm:py-6">
      <header className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Files className="h-5 w-5 shrink-0 text-primary" />
          <h1 className="text-base font-semibold sm:text-xl">Meus projetos</h1>
          {sites.data && <span className="text-xs text-muted-foreground">{sites.total}</span>}
        </div>
        <Button variant="premium" size="sm" onClick={newProject} className="shrink-0 gap-1.5">
          <Plus className="h-4 w-4" /> Novo projeto
        </Button>
      </header>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="outline" size="sm"><Link to="/dominios"><Globe /> Domínios</Link></Button>
        <Button asChild variant="outline" size="sm"><Link to="/banco-de-dados" search={{ projectId: undefined }}><Database /> Banco de dados</Link></Button>
      </div>
      {sites.isLoading ? (
        <div className="grid min-h-40 place-items-center text-muted-foreground" role="status"><Loader2 className="h-5 w-5 animate-spin" aria-label="Carregando projetos" /></div>
      ) : sites.isError && !sites.items.length ? (
        <div className="space-y-3 py-8 text-center"><p className="text-sm text-muted-foreground">Não foi possível carregar seus projetos.</p><Button variant="outline" onClick={() => void sites.refetch()}>Tentar novamente</Button></div>
      ) : !sites.items.length ? (
        <div className="space-y-3 py-10 text-center"><p className="text-sm text-muted-foreground">Você ainda não criou nenhum projeto.</p><Button size="sm" onClick={newProject}><Plus /> Novo projeto</Button></div>
      ) : (
        <>
        <ProjectConveyor onPageChange={(index) => {
          if (index === (sites.data?.pages.length ?? 0) - 1 && sites.hasNextPage && !sites.isFetching && !sites.isFetchNextPageError) void sites.fetchNextPage();
        }} pages={projectGalleryPages(sites.items).map((page) => page.map((project) => {
            const live = isProjectPublished(project.publication);
            return (
              <article key={project.id} className="project-gallery__card card-premium border border-border bg-card">
                <Button variant="ghost" className="project-gallery__open hover:bg-muted" onClick={() => openProject(project.id)} aria-label={`Abrir projeto ${project.name}`} title={project.name}>
                  <span className="project-gallery__image">
                    <ProjectThumbnail projectId={project.id} versionId={project.currentVersionId} url={project.thumbnailUrl} />
                  </span>
                  <span className="project-gallery__info">
                    <span className="project-gallery__name font-semibold text-foreground">{project.name}</span>
                    <span className="project-gallery__status">{live ? <CheckCircle2 className="text-primary" /> : <Clock />}{live ? "No ar" : "Rascunho"}</span>
                    <span className="project-gallery__date">{new Date(project.updated_at).toLocaleDateString("pt-BR")}</span>
                  </span>
                </Button>
                {(project.domains.length > 0 || (live && project.publicUrl)) && (
                  <div className="project-gallery__links space-y-1 text-muted-foreground">
                    {live && project.publicUrl && <a href={project.publicUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-primary" title={project.publicUrl}><ExternalLink className="h-3 w-3 shrink-0" /><span className="truncate">{project.publicUrl.replace(/^https?:\/\//, "")}</span></a>}
                    {project.domains.map((domain) => <Link key={domain.id} to="/dominios" className="block truncate" title={`${domain.domain} · ${domain.status}`}>{domain.domain} · {domain.status}</Link>)}
                  </div>
                )}
              </article>
            );
          }))} />
        <ProjectLoadMore hasMore={sites.hasNextPage} loading={sites.isFetchingNextPage} failed={sites.isFetchNextPageError} onLoad={() => void sites.fetchNextPage()} />
        </>
      )}
    </div>
  );
}

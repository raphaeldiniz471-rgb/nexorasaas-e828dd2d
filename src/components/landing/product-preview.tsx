import { BarChart3, FileText, Globe2, LayoutDashboard, MessageSquareText, Plus, Search, WalletCards } from "lucide-react";
import { cn } from "@/lib/utils";

const PROJECTS = [
  { name: "Site institucional", state: "Em edição", progress: "72%" },
  { name: "Página de lançamento", state: "Publicado", progress: "100%" },
  { name: "Identidade da campanha", state: "Organizando", progress: "48%" },
];

export function ProductPreview({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <div className={cn("nx-product-shell", compact && "nx-product-shell-compact", className)} aria-label="Representação da área de projetos da Nexora">
      <div className="nx-product-topbar">
        <span className="nx-product-mark">N</span>
        <div className="nx-product-search"><Search aria-hidden="true" /> <span>Buscar na Nexora</span></div>
        <span className="nx-product-avatar">RD</span>
      </div>
      <div className="nx-product-body">
        <aside className="nx-product-sidebar" aria-label="Navegação demonstrativa">
          {[LayoutDashboard, FileText, Globe2, MessageSquareText, WalletCards].map((Icon, index) => (
            <span key={index} className={index === 0 ? "is-active" : ""}><Icon aria-hidden="true" /></span>
          ))}
        </aside>
        <div className="nx-product-content">
          <div className="nx-product-heading">
            <div><small>Workspace principal</small><strong>Seus projetos</strong></div>
            <span><Plus aria-hidden="true" /> Novo projeto</span>
          </div>
          <div className="nx-product-grid">
            <article className="nx-product-featured">
              <div className="nx-product-browser">
                <i /><i /><i />
                <div className="nx-product-page">
                  <span />
                  <strong>Transforme sua presença digital</strong>
                  <small>Uma página clara, organizada e pronta para evoluir.</small>
                  <b />
                </div>
              </div>
              <div><small>Projeto em destaque</small><strong>Site profissional</strong></div>
            </article>
            <div className="nx-product-list">
              {PROJECTS.map((project) => (
                <article key={project.name}>
                  <span className="nx-product-file"><FileText aria-hidden="true" /></span>
                  <div><strong>{project.name}</strong><small>{project.state}</small></div>
                  <em>{project.progress}</em>
                </article>
              ))}
            </div>
          </div>
          <div className="nx-product-status"><BarChart3 aria-hidden="true" /><span>Projetos, páginas e resultados no mesmo fluxo.</span></div>
        </div>
      </div>
    </div>
  );
}
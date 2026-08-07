import { motion } from "framer-motion";
import { Link } from "@tanstack/react-router";

export function RecentProjects({ projects }: { projects: any[] }) {
  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="font-bold text-lg">Projetos recentes</h3>
        <Link to="/projetos" className="text-xs text-muted-foreground hover:text-violet-400 transition">Ver todos</Link>
      </div>
      
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {projects.length === 0 ? (
          <div className="col-span-full py-12 text-center rounded-3xl border border-dashed border-border/60">
             <p className="text-muted-foreground text-sm">Nenhum projeto encontrado.</p>
          </div>
        ) : (
          projects.map((project, i) => (
            <motion.div
              key={project.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.05 }}
            >
              <Link
                to={`/owner-core`}
                search={{ projectId: project.id }}
                className="group block overflow-hidden rounded-2xl border border-border/40 bg-card/40 hover:border-violet-500/40 transition-all"
              >
                <div className="aspect-[16/10] bg-muted/40 relative overflow-hidden">
                   {project.cover_image_url ? (
                     <img 
                      src={project.cover_image_url} 
                      alt={project.name} 
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" 
                    />
                   ) : (
                     <div className="w-full h-full flex items-center justify-center text-violet-400/20">
                        <NexoraLogo className="w-16 h-16 opacity-10" />
                     </div>
                   )}
                   <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                   <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
                     <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                     <span className="text-[10px] font-medium text-white/80">Ativo</span>
                   </div>
                </div>
                <div className="p-4">
                  <div className="font-bold text-sm truncate">{project.name || "Sem nome"}</div>
                  <div className="text-[10px] text-muted-foreground mt-1 flex justify-between">
                    <span>{project.category || "Geral"}</span>
                    <span>2 min atrás</span>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}

function NexoraLogo({ className }: { className?: string }) {
  return (
    <img src="/lovable-uploads/fox-icon.png" alt="Nexora" className={className} onError={(e) => {
        e.currentTarget.style.display = 'none';
        e.currentTarget.parentElement!.innerHTML = '<span class="text-4xl opacity-20">🦊</span>';
      }} />
  );
}

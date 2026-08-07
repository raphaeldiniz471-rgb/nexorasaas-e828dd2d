import { FOX_ICON_URL, FOX_URL } from "@/lib/brand";
import { motion } from "framer-motion";
import { Link } from "@tanstack/react-router";

export function RecentProjects({ projects }: { projects: any[] }) {
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="font-bold text-xl text-white">Projetos recentes</h3>
        <Link to="/projetos" className="text-sm text-gray-400 hover:text-white transition font-medium">Ver todos</Link>
      </div>
      
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {projects.length === 0 ? (
          <div className="col-span-full py-20 text-center rounded-[32px] border border-dashed border-white/10 bg-[#0f0c1a]/40">
             <p className="text-gray-500 text-sm font-medium">Nenhum projeto encontrado.</p>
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
                className="group block overflow-hidden rounded-[24px] border border-white/5 bg-[#0f0c1a]/60 backdrop-blur-xl hover:border-violet-500/30 transition-all shadow-xl"
              >
                <div className="aspect-[16/10] bg-white/5 relative overflow-hidden">
                   {project.cover_image_url ? (
                     <img 
                      src={project.cover_image_url} 
                      alt={project.name} 
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" 
                    />
                   ) : (
                     <div className="w-full h-full flex items-center justify-center text-violet-500/20">
                        <img src={FOX_ICON_URL} className="w-16 h-16 opacity-20" />
                     </div>
                   )}
                   <div className="absolute inset-0 bg-gradient-to-t from-[#0f0c1a] via-transparent to-transparent" />
                   <div className="absolute bottom-4 left-4 flex items-center gap-2 px-3 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/5">
                     <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                     <span className="text-[11px] font-bold text-white uppercase tracking-wider">Ativo</span>
                   </div>
                </div>
                <div className="p-5">
                  <div className="font-bold text-base text-white truncate">{project.name || "Sem nome"}</div>
                  <div className="text-[11px] text-gray-500 mt-2 flex justify-between font-medium">
                    <span className="bg-white/5 px-2 py-0.5 rounded-md text-gray-400">{project.category || "Geral"}</span>
                    <span className="opacity-70">2 min atrás</span>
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

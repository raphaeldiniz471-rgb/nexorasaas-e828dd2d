import { Globe, Brain, Palette, Film, Code } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";

const ACTIONS = [
  { id: "site", label: "Criar Site", icon: Globe, color: "text-sky-400", bg: "bg-sky-500/10", to: "/ai-builder" },
  { id: "landing", label: "Criar Landing Page", icon: Brain, color: "text-violet-400", bg: "bg-violet-500/10", to: "/ai-builder" },
  { id: "creative", label: "Criar Criativo", icon: Palette, color: "text-amber-400", bg: "bg-amber-500/10", to: "/criativos" },
  { id: "video", label: "Criar Vídeo", icon: Film, color: "text-emerald-400", bg: "bg-emerald-500/10", to: "/criativos" },
  { id: "code", label: "Gerar Código", icon: Code, color: "text-rose-400", bg: "bg-rose-500/10", to: "/ai-builder" },
];

export function ActionCards() {
  return (
    <div className="flex flex-wrap gap-4">
      {ACTIONS.map((action, i) => (
        <motion.div
          key={action.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.05 }}
        >
          <Link
            to={action.to}
            className="group flex items-center gap-4 px-6 py-3.5 rounded-[24px] border border-white/5 bg-[#0f0c1a]/60 backdrop-blur-xl hover:bg-[#1a162d]/80 hover:border-violet-500/40 transition-all active:scale-95 shadow-xl"
          >
            <div className={`h-10 w-10 rounded-2xl grid place-items-center ${action.bg} ${action.color} group-hover:scale-110 transition-transform shadow-lg border border-white/5`}>
              <action.icon className="h-5 w-5" />
            </div>
            <span className="text-sm font-bold text-white tracking-tight">{action.label}</span>
          </Link>
        </motion.div>
      ))}
    </div>
  );
}

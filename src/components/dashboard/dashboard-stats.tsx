import { motion } from "framer-motion";
import { Folder, Sparkles, Cpu, Wallet, TrendingUp } from "lucide-react";

interface StatProps {
  label: string;
  value: string | number;
  subValue?: string;
  icon: any;
  color: string;
  trend?: { value: string; positive: boolean };
  progress?: number;
}

export function DashboardStats({ data }: { data: any }) {
  const stats: StatProps[] = [
    {
      label: "Projetos",
      value: data.projectsCount || 0,
      subValue: "Ativos",
      icon: Folder,
      color: "text-violet-400",
      progress: 40,
    },
    {
      label: "Créditos",
      value: data.credits || 0,
      subValue: "Disponíveis",
      icon: Sparkles,
      color: "text-amber-400",
      progress: 84,
    },
    {
      label: "Uso da IA",
      value: `${data.aiUsage || 0}%`,
      subValue: "Este mês",
      icon: Cpu,
      color: "text-sky-400",
      trend: { value: "↑ 24%", positive: true },
    },
    {
      label: "Economia gerada",
      value: `R$ ${data.savings?.toLocaleString("pt-BR") || "0"}`,
      subValue: "Este mês",
      icon: Wallet,
      color: "text-emerald-400",
      trend: { value: "↑ 18%", positive: true },
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat, i) => (
        <motion.div
          key={stat.label}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.1 }}
          className="relative group overflow-hidden rounded-3xl border border-border/40 bg-card/40 p-5 hover:border-violet-500/20 transition-all"
        >
          <div className="flex justify-between items-start mb-4">
            <div>
              <div className="text-sm text-muted-foreground font-medium">{stat.label}</div>
              <div className="text-2xl font-bold mt-1 tracking-tight">{stat.value}</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">{stat.subValue}</div>
            </div>
            <div className={`h-10 w-10 rounded-xl grid place-items-center bg-muted/40 ${stat.color} group-hover:scale-110 transition-transform`}>
              <stat.icon className="h-5 w-5" />
            </div>
          </div>
          
          {stat.trend && (
            <div className={`text-[11px] font-bold ${stat.trend.positive ? 'text-emerald-400' : 'text-rose-400'}`}>
              {stat.trend.value}
            </div>
          )}

          {stat.progress !== undefined && (
            <div className="mt-2 h-1.5 w-full bg-muted/40 rounded-full overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${stat.progress}%` }}
                className={`h-full bg-gradient-to-r ${stat.color.replace('text', 'bg')} to-white/20`}
              />
            </div>
          )}
          
          {/* Decorative background glow */}
          <div className="absolute -right-4 -bottom-4 h-24 w-24 rounded-full bg-violet-500/5 blur-2xl group-hover:bg-violet-500/10 transition-colors" />
        </motion.div>
      ))}
    </div>
  );
}

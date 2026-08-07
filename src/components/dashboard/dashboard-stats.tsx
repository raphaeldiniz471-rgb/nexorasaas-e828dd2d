import { motion } from "framer-motion";
import { Folder, Sparkles, Cpu, Wallet, TrendingUp } from "lucide-react";
import { ResponsiveContainer, AreaChart, Area } from "recharts";

interface StatProps {
  label: string;
  value: string | number;
  subValue?: string;
  icon: any;
  color: string;
  trend?: { value: string; positive: boolean };
  progress?: number;
  chartData?: any[];
}

export function DashboardStats({ data }: { data: any }) {
  const stats: StatProps[] = [
    {
      label: "Projetos",
      value: data.projectsCount ?? 0,
      subValue: "Ativos",
      icon: Folder,
      color: "text-violet-400",
      chartData: data.projectsSeries?.length ? data.projectsSeries : undefined,
    },
    {
      label: "Créditos",
      value: (data.credits ?? 0).toLocaleString("pt-BR"),
      subValue: "Disponíveis",
      icon: Sparkles,
      color: "text-amber-400",
      progress: data.creditsPercent ?? 0,
    },
    {
      label: "Uso da IA",
      value: `${data.aiUsage ?? 0}%`,
      subValue: "Este mês",
      icon: Cpu,
      color: "text-sky-400",
      trend: data.aiTrend ? { value: data.aiTrend, positive: true } : undefined,
    },
    {
      label: "Economia gerada",
      value: `R$ ${(data.savings ?? 0).toLocaleString("pt-BR")}`,
      subValue: "Este mês",
      icon: Wallet,
      color: "text-emerald-400",
      trend: data.savingsTrend ? { value: data.savingsTrend, positive: (data.savings ?? 0) >= 0 } : undefined,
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
          className="relative group overflow-hidden rounded-[32px] border border-white/5 bg-[#0f0c1a]/60 backdrop-blur-xl p-6 hover:border-violet-500/30 transition-all shadow-2xl"
        >
          <div className="flex justify-between items-start relative z-10">
            <div>
              <div className="text-sm text-gray-400 font-medium mb-1">{stat.label}</div>
              <div className="text-3xl font-bold tracking-tight text-white">{stat.value}</div>
              <div className="text-[11px] text-gray-500 mt-1 font-medium">{stat.subValue}</div>
            </div>
            <div className="h-10 w-10 rounded-2xl grid place-items-center bg-white/5 text-gray-400 border border-white/5 group-hover:bg-violet-500/10 group-hover:text-violet-400 transition-all shadow-lg">
              <stat.icon className="h-5 w-5" />
            </div>
          </div>
          
          <div className="mt-4 relative z-10">
            {stat.chartData ? (
              <div className="h-12 -mx-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stat.chartData}>
                    <defs>
                      <linearGradient id={`grad-${i}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <Area 
                      type="monotone" 
                      dataKey="v" 
                      stroke="#8b5cf6" 
                      fillOpacity={1} 
                      fill={`url(#grad-${i})`} 
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : stat.progress !== undefined ? (
              <div className="space-y-2">
                <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden border border-white/5">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${stat.progress}%` }}
                    className="h-full bg-gradient-to-r from-violet-600 to-indigo-400 shadow-[0_0_10px_rgba(139,92,246,0.5)]"
                  />
                </div>
                <div className="text-[10px] text-gray-500 font-bold">{stat.progress}% do limite</div>
              </div>
            ) : (
              <div className="h-12 flex items-center">
                {stat.trend && (
                  <div className={`text-sm font-bold flex items-center gap-1 ${stat.trend.positive ? 'text-emerald-400' : 'text-rose-400'}`}>
                    <TrendingUp className="h-3 w-3" />
                    {stat.trend.value}
                  </div>
                )}
              </div>
            )}
          </div>
          
          {/* Decorative background glow */}
          <div className="absolute inset-0 bg-gradient-to-br from-violet-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
        </motion.div>
      ))}
    </div>
  );
}

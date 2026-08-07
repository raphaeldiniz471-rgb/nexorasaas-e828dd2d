import { FOX_ICON_URL, FOX_URL } from "@/lib/brand";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "framer-motion";
import { DashboardHeader } from "@/components/dashboard/search-bar";
import { DashboardStats } from "@/components/dashboard/dashboard-stats";
import { ActionCards } from "@/components/dashboard/action-cards";
import { DashboardCharts } from "@/components/dashboard/dashboard-charts";
import { RecentProjects } from "@/components/dashboard/recent-projects";
import { NexoraAssistantButton } from "@/components/dashboard/premium-assistant";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
});

function Dashboard() {
  const { data: profile } = useQuery({
    queryKey: ["profile-greeting"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();
      return { 
        ...data,
        firstName: (data?.full_name ?? user.email?.split("@")[0] ?? "").split(" ")[0] 
      };
    },
    staleTime: 5 * 60 * 1000,
  });

  const { data: projects = [] } = useQuery({
    queryKey: ["dashboard-projects"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_builder_projects")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(4);
      if (error) throw error;
      return data;
    },
  });

  const { data: transactions = [] } = useQuery({
    queryKey: ["dashboard-transactions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .order("occurred_at", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  const income = transactions.filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount), 0);
  const expense = transactions.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount), 0);
  
  const byDate = new Map<string, { d: string; Receitas: number; Gastos: number }>();
  transactions.forEach((t) => {
    const cur = byDate.get(t.occurred_at) ?? { d: t.occurred_at, Receitas: 0, Gastos: 0 };
    if (t.type === "income") cur.Receitas += Number(t.amount);
    else cur.Gastos += Number(t.amount);
    byDate.set(t.occurred_at, cur);
  });
  const chartData = Array.from(byDate.values());

  const statsData = {
    projectsCount: projects.length,
    credits: 8420,
    aiUsage: 65,
    savings: income - expense,
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white selection:bg-violet-500/30 font-sans">
      <DashboardHeader user={profile} />
      
      <main className="max-w-[1600px] mx-auto p-10 space-y-12">
        <header className="flex justify-between items-end">
          <div className="space-y-2">
            <motion.h1 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-5xl font-black tracking-tight text-white"
            >
              Olá, {profile?.firstName || "João"} 👋
            </motion.h1>
            <motion.p 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
              className="text-xl text-gray-500 font-medium"
            >
              O que vamos criar hoje?
            </motion.p>
          </div>
          
          <div className="hidden lg:flex items-center gap-4">
             <div className="flex -space-x-3">
                {[1,2,3,4].map(i => (
                   <div key={i} className="h-10 w-10 rounded-full border-2 border-[#050505] bg-gray-800 bg-cover bg-center" style={{ backgroundImage: `url(https://i.pravatar.cc/100?u=${i})` }} />
                ))}
             </div>
             <div className="text-sm font-bold text-gray-500">Equipe online</div>
          </div>
        </header>

        <ActionCards />

        <DashboardStats data={statsData} />

        <div className="grid grid-cols-1 xl:grid-cols-4 gap-12">
           <div className="xl:col-span-3">
              <DashboardCharts lineData={chartData} />
           </div>
           <div className="xl:col-span-1 flex flex-col justify-end relative h-full">
              <div className="absolute top-0 right-0 p-8 rounded-[40px] border border-white/5 bg-violet-600/5 backdrop-blur-3xl w-full h-full flex flex-col justify-between overflow-hidden shadow-2xl">
                 <div>
                    <div className="flex items-center gap-3 mb-6">
                       <NexoraFox className="h-10 w-10" />
                       <div className="font-bold text-lg text-white">Nexora IA</div>
                    </div>
                    <div className="text-sm text-gray-400 leading-relaxed font-medium">
                       Olá! Sou a IA da Nexora.<br />Como posso ajudar você hoje?
                    </div>
                 </div>
                 
                 <div className="relative mt-8">
                    <input 
                       type="text" 
                       placeholder="Digite sua mensagem..." 
                       className="w-full h-14 pl-6 pr-14 rounded-2xl bg-white/5 border border-white/10 focus:border-violet-500/50 outline-none text-sm font-medium transition-all"
                    />
                    <button className="absolute right-2 top-1/2 -translate-y-1/2 h-10 w-10 rounded-xl bg-violet-600 text-white grid place-items-center hover:scale-105 transition-all shadow-lg shadow-violet-900/40">
                       <Sparkles className="h-4 w-4" />
                    </button>
                 </div>
              </div>
              <div className="mt-auto pointer-events-none relative z-10 translate-y-12 translate-x-12 opacity-90 scale-110">
                 <img src={FOX_URL} className="w-[450px] drop-shadow-[0_0_80px_rgba(139,92,246,0.4)]" />
              </div>
           </div>
        </div>

        <RecentProjects projects={projects} />
      </main>

      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-8 px-8 py-3 rounded-full bg-black/60 backdrop-blur-3xl border border-white/10 shadow-2xl text-[10px] font-bold uppercase tracking-widest text-gray-500 z-40">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.8)]" />
          IA Online
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.8)]" />
          Banco de Dados
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.8)]" />
          Publicação
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.8)]" />
          APIs
        </div>
        <div className="h-4 w-px bg-white/10" />
        <div className="flex items-center gap-2">
          Nexora © 2026 <Rocket className="h-3.5 w-3.5 text-violet-400" />
        </div>
      </div>
    </div>
  );
}

function NexoraFox({ className }: { className?: string }) {
  return (
    <motion.div 
      animate={{ y: [0, -2, 0] }}
      transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      className={className}
    >
      <img src={FOX_ICON_URL} alt="Fox" className="w-full h-full object-contain" />
    </motion.div>
  );
}

function Sparkles({ className }: { className?: string }) {
  return (
    <svg 
      className={className} 
      viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
    >
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
      <path d="M5 3v4" /><path d="M19 17v4" /><path d="M3 5h4" /><path d="M17 19h4" />
    </svg>
  );
}

function Rocket({ className }: { className?: string }) {
   return (
      <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
         <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2" />
         <path d="M8 10V7c0-1.1.9-2 2-2h4l2-3h4v4l-3 2v4c0 1.1-.9 2-2 2H14" />
         <path d="M10 11V6h4" />
         <path d="M15 11l-5 5" />
      </svg>
   )
}

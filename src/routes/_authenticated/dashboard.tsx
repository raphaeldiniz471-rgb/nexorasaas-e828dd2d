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
    credits: 8420, // Placeholder real data would come from a credits table if available
    aiUsage: 65,
    savings: income - expense,
  };

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-violet-500/30">
      <DashboardHeader user={profile} />
      
      <main className="max-w-[1600px] mx-auto p-6 space-y-8">
        <header className="space-y-1">
          <motion.h1 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-3xl font-bold tracking-tight"
          >
            Olá, {profile?.firstName || "Explorador"} 👋
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="text-muted-foreground"
          >
            O que vamos criar hoje?
          </motion.p>
        </header>

        <ActionCards />

        <DashboardStats data={statsData} />

        <DashboardCharts lineData={chartData} />

        <RecentProjects projects={projects} />
      </main>

      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-6 px-6 py-2.5 rounded-full bg-background/80 backdrop-blur border border-border/40 shadow-lg text-[10px] font-medium text-muted-foreground z-40">
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          IA Online
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Banco de Dados
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Publicação
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          APIs
        </div>
        <div className="h-3 w-px bg-border/40" />
        <div className="flex items-center gap-1">
          Nexora © 2026 <Sparkles className="h-3 w-3" />
        </div>
      </div>

      <NexoraAssistantButton />
    </div>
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

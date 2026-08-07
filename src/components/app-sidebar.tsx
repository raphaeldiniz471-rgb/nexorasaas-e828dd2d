import { FOX_ICON_URL, FOX_URL } from "@/lib/brand";
import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, Wallet, Calendar, MessageSquare,
  Sparkles, Bot, LogOut, Settings, CreditCard, Film, Rocket, Library, MessageCircle, Crown,
  PanelLeft,
  Search,
} from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarHeader, SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import { supabase } from "@/integrations/supabase/client";
import { useWaNotifications } from "@/hooks/use-wa-notifications";
import { useTranslation } from "@/hooks/use-translation";
import { motion } from "framer-motion";

export function AppSidebar() {
  const { t } = useTranslation();
  const { state, toggleSidebar } = useSidebar();
  const collapsed = state === "collapsed";
  
  const items = [
    { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
    { title: "Sites", url: "/ai-builder", icon: Rocket },
    { title: "IA", url: "/assistente", icon: Bot },
    { title: "Criativos", url: "/criativos", icon: Film },
    { title: "Financeiro", url: "/financas", icon: Wallet },
    { title: "Analytics", url: "/analytics", icon: Sparkles },
    { title: "Equipe", url: "/equipe", icon: Crown },
    { title: "Configurações", url: "/configuracoes", icon: Settings },
  ];

  const routerState = useRouterState();
  const pathname = routerState.location.pathname;
  const isActive = (url: string) => pathname === url || pathname.startsWith(url + "/");
  
  const [isAdmin, setIsAdmin] = useState(false);
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return;
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", s.session.user.id);
      const roles = new Set((data ?? []).map((r) => r.role as string));
      setIsAdmin(roles.has("admin") || roles.has("owner"));
      setIsOwner(roles.has("owner"));
    })();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    window.location.href = "/auth";
  };

  return (
    <Sidebar collapsible="icon" className="bg-[#050505] border-r border-white/5">
      <SidebarHeader className="h-24 px-6 flex flex-row items-center justify-between mb-4">
        <Link to="/dashboard" className="flex items-center gap-3">
          <motion.div 
            whileHover={{ scale: 1.05 }}
            className="h-10 w-10 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 shadow-xl shadow-violet-900/20 grid place-items-center"
          >
            <img src={FOX_ICON_URL} alt="Nexora" className="h-8 w-8 object-contain" />
          </motion.div>
          {!collapsed && (
            <div className="flex flex-col leading-tight">
              <span className="font-bold text-xl tracking-tight text-white">nexora</span>
              <span className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">IA que cria. Você que lidera.</span>
            </div>
          )}
        </Link>
      </SidebarHeader>

      <SidebarContent className="px-3">
        <SidebarMenu className="gap-2">
          {items.map((item) => (
            <SidebarMenuItem key={item.url}>
              <SidebarMenuButton 
                asChild 
                isActive={isActive(item.url)}
                className={`h-12 px-4 rounded-xl transition-all ${
                  isActive(item.url) 
                    ? "bg-gradient-to-r from-violet-600/20 to-indigo-600/5 text-white border-l-4 border-violet-500 shadow-lg shadow-violet-900/10" 
                    : "text-gray-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <Link to={item.url} className="flex items-center gap-4">
                  <item.icon className={`h-5 w-5 ${isActive(item.url) ? 'text-violet-400' : ''}`} />
                  {!collapsed && <span className="text-sm font-bold tracking-tight">{item.title}</span>}
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>

        {!collapsed && (
           <div className="mt-auto px-4 mb-8">
              <div className="relative p-6 rounded-[24px] border border-white/5 bg-gradient-to-br from-white/10 to-transparent overflow-hidden group">
                 <div className="relative z-10">
                    <div className="text-sm font-bold text-white mb-2">Potencialize ainda mais sua produtividade</div>
                    <Button variant="outline" className="w-full mt-4 rounded-xl bg-white/5 border-white/10 text-xs font-bold hover:bg-white/10 transition-all">Ver planos →</Button>
                 </div>
                 <img src={FOX_ICON_URL} className="absolute -right-4 -bottom-4 w-20 h-20 opacity-20 group-hover:scale-110 transition-transform" />
              </div>
           </div>
        )}
      </SidebarContent>

      <SidebarFooter className="p-4 border-t border-white/5">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton 
              onClick={toggleSidebar}
              className="h-10 text-gray-500 hover:text-white transition-colors"
            >
              <PanelLeft className="h-4 w-4" />
              {!collapsed && <span className="text-xs font-bold uppercase tracking-widest">Recolher menu</span>}
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

function Button({ children, className, variant }: { children: React.ReactNode, className?: string, variant?: string }) {
    return (
        <button className={`px-4 py-2 rounded-lg font-medium transition-all ${className}`}>
            {children}
        </button>
    )
}

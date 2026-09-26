import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, FolderKanban, Wallet, Calendar, MessageSquare,
  Image as ImageIcon, BarChart3, Sparkles, User, Settings, LogOut,
  CreditCard, Bot, Users, Rocket, Zap, Globe, Activity, Library, BookOpen, TrendingUp, MessageCircle, Crown, Mail,
} from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarHeader, SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import { supabase } from "@/integrations/supabase/client";
import { useWaNotifications } from "@/hooks/use-wa-notifications";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/hooks/use-translation";

export function AppSidebar() {
  const { t } = useTranslation();
  const { state, isMobile, setOpenMobile } = useSidebar();

  const items = [
    { title: t("sidebar.dashboard") || "Dashboard", url: "/dashboard", icon: LayoutDashboard },
    { title: t("sidebar.finance"), url: "/financas", icon: Wallet },
    { title: t("sidebar.payments"), url: "/pagamentos", icon: CreditCard },
    { title: t("sidebar.appointments"), url: "/agendamentos", icon: Calendar },
    { title: t("sidebar.messages"), url: "/mensagens", icon: MessageSquare },
    { title: t("sidebar.ai_builder"), url: "/ai-builder", icon: Rocket },
    { title: t("sidebar.assistant"), url: "/assistente", icon: Bot },


  ];

  const bottomItems = [
    { title: t("sidebar.credits"), url: "/creditos", icon: Zap },
    { title: t("sidebar.plans"), url: "/planos", icon: Sparkles },
    { title: t("sidebar.profile"), url: "/perfil", icon: User },
    { title: t("settings.title"), url: "/configuracoes", icon: Settings },
  ];
  const collapsed = state === "collapsed";
  const routerState = useRouterState();
  const pathname = routerState.location.pathname;
  const search = routerState.location.search as { projectId?: string };
  const isActive = (url: string) => pathname === url || pathname.startsWith(url + "/");
  // Recolhe a sidebar sozinha ao trocar de aba (mobile).
  useEffect(() => {
    if (isMobile) setOpenMobile(false);
  }, [pathname, isMobile, setOpenMobile]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [isAffiliate, setIsAffiliate] = useState(false);
  const { pending: waPending } = useWaNotifications();

  useEffect(() => {
    (async () => {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return;
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", s.session.user.id);
      const roles = new Set((data ?? []).map((r) => r.role as string));
      setIsAdmin(roles.has("admin") || roles.has("owner"));
      setIsOwner(roles.has("owner"));
      setIsAffiliate(roles.has("admin_affiliate") || roles.has("affiliate") || roles.has("afiliado"));
    })();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    window.location.href = "/auth";
  };

  // Administradores afiliados usam todas as funções da Nexora e ganham
  // o item extra do painel de controle deles.
  const affiliateOnly = isAffiliate && !isAdmin && !isOwner;
  const navItems = affiliateOnly
    ? [{ title: "Admin Dashboard", url: "/admin-dashboard", icon: TrendingUp }, ...items]
    : items;
  const accountItems = bottomItems;





  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-border/40">
        <Link to={affiliateOnly ? "/admin-dashboard" : "/dashboard"} className="flex items-center gap-2 px-2 py-2">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary to-accent grid place-items-center">
            <Sparkles className="h-4 w-4 text-primary-foreground" />
          </div>
          <div className="flex flex-1 items-center justify-between">
            {!collapsed && (
              <div className="flex flex-col leading-none">
                <span className="font-bold text-base tracking-tight">Nexora</span>
                <span className="text-[10px] text-muted-foreground">{affiliateOnly ? "Painel Admin" : "SaaS Platform"}</span>
              </div>
            )}
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t("dashboard.title")}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item: any) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton asChild isActive={isActive(item.url)}>
                    <Link to={item.url} className="flex items-center gap-2">
                      <item.icon className="h-4 w-4" />
                      {!collapsed && <span className="flex-1">{item.title}</span>}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              {isAdmin && (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={isActive("/whatsapp")}>
                    <Link to="/whatsapp" className="flex items-center gap-2">
                      <MessageCircle className="h-4 w-4" />
                      {!collapsed && <span className="flex-1">WhatsApp CRM</span>}
                      {waPending > 0 && (
                        <Badge variant="secondary" className="ml-auto bg-emerald-500/20 text-emerald-500 h-5 px-1.5 text-[10px]">
                          {waPending}
                        </Badge>
                      )}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActive("/estudos")}>
                  <Link to="/estudos" className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4" />
                    {!collapsed && <span className="flex-1">Estudos</span>}
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActive("/documentos")}>
                  <Link to="/documentos" className="flex items-center gap-2">
                    <Library className="h-4 w-4" />
                    {!collapsed && <span className="flex-1">Documentos</span>}
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              {isAdmin && (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={isActive("/biblioteca")}>
                    <Link to="/biblioteca" className="flex items-center gap-2">
                      <Library className="h-4 w-4" />
                      {!collapsed && <span className="flex-1">Biblioteca Design</span>}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
              {isAffiliate && (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={isActive("/admin-dashboard")}>
                    <Link to="/admin-dashboard" className="flex items-center gap-2">
                      <TrendingUp className="h-4 w-4" />
                      {!collapsed && <span className="flex-1">Admin Dashboard</span>}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
              {isOwner && (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={isActive("/afiliados")}>
                    <Link to="/afiliados" className="flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      {!collapsed && <span className="flex-1">Gestão de Afiliados</span>}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>


        {isOwner && (
          <SidebarGroup>
            <SidebarGroupLabel>Owner</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={isActive("/owner-core")}>
                    <Link 
                      to="/owner-core" 
                      search={{ projectId: search.projectId || undefined }}
                      className="flex items-center gap-2"
                    >
                      <Crown className="h-4 w-4 text-amber-300" />
                      {!collapsed && <span>🧠 Owner Core</span>}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={isActive("/owner")}>
                    <Link to="/owner" search={{ section: "mailcenter" }} className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-sky-400" />
                      {!collapsed && <span>📧 Mail Center</span>}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={isActive("/crescimento")}>
                    <Link to="/crescimento" className="flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-emerald-400" />
                      {!collapsed && <span>📈 Crescimento</span>}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>

            </SidebarGroupContent>
          </SidebarGroup>
        )}







        <SidebarGroup>
          <SidebarGroupLabel>Conta</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {accountItems.map((item: any) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton asChild isActive={isActive(item.url)}>
                    <Link to={item.url} className="flex items-center gap-2">
                      <item.icon className="h-4 w-4" />
                      {!collapsed && <span>{item.title}</span>}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-border/40">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
              {!collapsed && <span>Sair</span>}
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

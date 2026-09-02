import { createFileRoute, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { supabase } from "@/integrations/supabase/client";
import { GlobalSettingsButton } from "@/components/global-settings-button";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    // Sessão local é a fonte de verdade no refresh: só desloga se realmente não houver sessão.
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) throw redirect({ to: "/auth" });
    const { data, error } = await supabase.auth.getUser();
    // Falha de rede/refresh temporária não deve derrubar a sessão persistida.
    if (!data?.user && error?.message?.match(/invalid|expired|jwt|not found/i)) {
      throw redirect({ to: "/auth" });
    }
    return { user: data?.user ?? sessionData.session.user };
  },
  component: AuthedLayout,
});

function AuthedLayout() {
  const isFullscreen = useRouterState({
    select: (router) =>
      router.location.pathname === "/ai-builder" ||
      router.location.pathname === "/assistente" ||
      router.location.pathname === "/owner-core" ||
      router.location.pathname.startsWith("/owner-core/"),
  });

  if (isFullscreen) {
    return (
      <div className="h-dvh w-screen overflow-auto bg-background">
        <Outlet />
      </div>
    );
  }

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        <SidebarInset className="flex-1 min-w-0">
          <header className="h-14 flex items-center gap-3 border-b border-border/40 px-4 sticky top-0 z-20 bg-background/80 backdrop-blur">
            <SidebarTrigger />
            <div className="text-sm text-muted-foreground">Nexora</div>
            <div className="ml-auto flex items-center gap-2">
              <GlobalSettingsButton align="right" />
            </div>
          </header>
          <main className="flex-1 min-w-0 w-full p-3 sm:p-4 md:p-6 pb-24 overflow-x-hidden">
            <Outlet />
          </main>

        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}

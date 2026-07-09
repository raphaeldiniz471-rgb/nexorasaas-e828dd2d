import { createFileRoute, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    const email = (data.user.email ?? "").toLowerCase();
    let isOwner = email === "raphaeldiniz471@gmail.com";
    if (!isOwner) {
      const { data: r } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id).eq("role", "owner").maybeSingle();
      isOwner = !!r;
    }
    if (isOwner && !location.pathname.startsWith("/owner-core")) {
      throw redirect({ to: "/owner-core" });
    }
    return { user: data.user };
  },
  component: AuthedLayout,
});

function AuthedLayout() {
  const isFullscreen = useRouterState({
    select: (router) =>
      router.location.pathname === "/ai-builder" ||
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
        <SidebarInset className="flex-1">
          <header className="h-14 flex items-center gap-3 border-b border-border/40 px-4 sticky top-0 z-20 bg-background/80 backdrop-blur">
            <SidebarTrigger />
            <div className="text-sm text-muted-foreground">Nexora</div>
          </header>
          <main className="flex-1 p-3 sm:p-4 md:p-6 overflow-x-hidden">
            <Outlet />
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}

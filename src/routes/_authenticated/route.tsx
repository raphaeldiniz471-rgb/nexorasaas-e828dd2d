import { createFileRoute, Outlet, useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { supabase } from "@/integrations/supabase/client";
import { GlobalSettingsButton } from "@/components/global-settings-button";
import { MiniTalk } from "@/components/talk/mini-talk";
import { TalkPlayer } from "@/components/talk/talk-player";

// Revalidação remota no máximo a cada 5 min: troca de abas usa a sessão local (instantânea).
let lastRemoteCheck = 0;

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    // Sessão local é a fonte de verdade no refresh: só desloga se realmente não houver sessão.
    const { data: sessionData } = await supabase.auth.getSession();

    if (sessionData.session) {
      const now = Date.now();
      if (now - lastRemoteCheck > 5 * 60_000) {
        lastRemoteCheck = now;
        // Não bloqueia a navegação: valida em segundo plano.
        void supabase.auth.getUser().then(({ data, error }) => {
          if (!data?.user && error?.message?.match(/invalid|expired|jwt|not found/i)) {
            window.location.href = "/auth";
          }
        }).catch(() => {});
      }
    }

    const user = sessionData.session?.user ?? null;
    let roles: string[] = [];
    if (user) {
      const { data: roleRows } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
      roles = (roleRows ?? []).map((row) => String(row.role));
    }

    // O redirect é feito no componente (após hidratação) para evitar
    // "Could not find match" e tela branca em rotas ssr:false.
    return { user, roles };
  },
  component: AuthedLayout,
});

function AuthedLayout() {
  const { user, roles } = Route.useRouteContext();
  const navigate = useNavigate();

  const router = useRouter();
  useEffect(() => {
    if (user) return;
    // No celular a página pode recarregar (ex.: ao escolher arquivo) antes da sessão
    // local ser lida. Tenta recuperar a sessão antes de mandar para o login.
    let cancelled = false;
    (async () => {
      for (let i = 0; i < 4 && !cancelled; i++) {
        const { data } = await supabase.auth.getSession();
        if (data.session) { if (!cancelled) void router.invalidate(); return; }
        await new Promise((r) => setTimeout(r, 400));
      }
      if (!cancelled) void navigate({ to: "/auth", replace: true });
    })();
    return () => { cancelled = true; };
  }, [user, navigate, router]);

  const isDashboard = useRouterState({
    select: (router) => router.location.pathname === "/dashboard",
  });

  const isFullscreen = useRouterState({
    select: (router) =>
      router.location.pathname === "/ai-builder" ||
      router.location.pathname === "/assistente" ||
      router.location.pathname.startsWith("/jarvis") ||
      router.location.pathname === "/financas" ||
      router.location.pathname.startsWith("/estudos/") ||
      router.location.pathname.startsWith("/apresentacoes/") ||
      router.location.pathname === "/owner-core" ||
      router.location.pathname.startsWith("/owner-core/"),
  });

  if (!user) return null;

  // Mini-orbe e player ficam fora da troca de layout: voz e música não reiniciam ao navegar.
  return (
    <>
      {isFullscreen ? (
        <div className="h-dvh w-screen overflow-auto bg-background">
          <Outlet />
        </div>
      ) : (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar roles={roles} />
        <SidebarInset className="flex-1 min-w-0">
          <header className={`h-14 flex items-center gap-3 border-b border-border/40 px-4 sticky top-0 z-20 bg-background/80 backdrop-blur ${isDashboard ? "max-md:hidden" : ""}`}>
            <SidebarTrigger />
            <div className="text-sm text-muted-foreground">Nexora</div>
            <div className="ml-auto flex items-center gap-2">
              <GlobalSettingsButton align="right" />
            </div>
          </header>
          <main className={`flex-1 min-w-0 w-full p-3 sm:p-4 md:p-6 pb-24 overflow-x-hidden ${isDashboard ? "max-md:pt-0" : ""}`}>
            <Outlet />
          </main>

        </SidebarInset>
      </div>
    </SidebarProvider>
      )}
      <MiniTalk />
      <TalkPlayer />
    </>
  );
}

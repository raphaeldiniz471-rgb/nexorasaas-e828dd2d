import { createFileRoute, Outlet, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { 
  LayoutDashboard, 
  CheckSquare, 
  Settings, 
  User, 
  LogOut,
  Plus
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

export const Route = createFileRoute("/_authenticated")({
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function checkSession() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate({ to: "/auth" });
      }
      setLoading(false);
    }
    checkSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session) {
        navigate({ to: "/auth" });
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Sidebar - Desktop */}
      <aside className="hidden md:flex w-64 flex-col border-r bg-muted/30">
        <div className="p-6">
          <Link to="/dashboard" className="flex items-center gap-2 font-bold text-xl tracking-tight">
            <div className="bg-primary text-primary-foreground p-1 rounded">
              <CheckSquare size={20} />
            </div>
            TaskFlow
          </Link>
        </div>

        <nav className="flex-1 px-4 space-y-1">
          <SidebarItem to="/dashboard" icon={<LayoutDashboard size={20} />} label="Dashboard" />
          <SidebarItem to="/tasks" icon={<CheckSquare size={20} />} label="Tarefas" />
        </nav>

        <Separator className="my-4 mx-4 w-auto" />

        <nav className="px-4 pb-6 space-y-1">
          <SidebarItem to="/profile" icon={<User size={20} />} label="Perfil" />
          <SidebarItem to="/profile" icon={<Settings size={20} />} label="Configurações" />
          <Button 
            variant="ghost" 
            className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={() => supabase.auth.signOut()}
          >
            <LogOut className="mr-3 h-5 w-5" /> Sair
          </Button>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile Header */}
        <header className="md:hidden flex items-center justify-between p-4 border-b bg-background">
          <Link to="/dashboard" className="flex items-center gap-2 font-bold text-lg">
            <CheckSquare className="text-primary" size={20} />
            TaskFlow
          </Link>
          <div className="flex gap-2">
             <Link to="/tasks/new">
                <Button size="icon" variant="ghost">
                  <Plus size={20} />
                </Button>
             </Link>
             <Link to="/profile">
                <Button size="icon" variant="ghost">
                  <User size={20} />
                </Button>
             </Link>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

function SidebarItem({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <Link 
      to={to} 
      className="flex items-center gap-3 px-3 py-2 rounded-md transition-colors hover:bg-muted font-medium text-muted-foreground [&.active]:bg-primary/10 [&.active]:text-primary"
    >
      {icon}
      {label}
    </Link>
  );
}

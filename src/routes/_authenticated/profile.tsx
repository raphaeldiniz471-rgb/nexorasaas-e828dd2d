import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { User, LogOut, Settings, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/profile")({
  component: ProfilePage,
});

function ProfilePage() {
  const navigate = useNavigate();
  
  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();
        
      return { ...data, email: user.email };
    },
  });

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success("Até logo!");
    navigate({ to: "/auth" });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Perfil</h1>
        <p className="text-muted-foreground">Gerencie sua conta e preferências.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <User className="h-5 w-5" /> Informações Pessoais
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-1">
            <span className="text-sm font-medium text-muted-foreground">Nome Completo</span>
            <span className="text-base">{profile?.full_name || "Não informado"}</span>
          </div>
          <div className="grid gap-1">
            <span className="text-sm font-medium text-muted-foreground">E-mail</span>
            <span className="text-base">{profile?.email}</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Settings className="h-5 w-5" /> Preferências
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="grid gap-0.5">
              <span className="text-sm font-medium">Modo Escuro</span>
              <span className="text-xs text-muted-foreground">Alternar tema do aplicativo</span>
            </div>
            <Button variant="outline" size="sm" onClick={() => toast.info("Funcionalidade em breve!")}>
              Alterar
            </Button>
          </div>
          <div className="flex items-center justify-between pt-4 border-t">
            <div className="grid gap-0.5">
              <span className="text-sm font-medium">Privacidade & Segurança</span>
              <span className="text-xs text-muted-foreground">Gerenciar RLS e acesso aos dados</span>
            </div>
            <Shield className="h-5 w-5 text-green-500" />
          </div>
        </CardContent>
      </Card>

      <div className="pt-6">
        <Button variant="destructive" className="w-full" onClick={handleLogout}>
          <LogOut className="mr-2 h-4 w-4" /> Sair da Conta
        </Button>
      </div>
    </div>
  );
}

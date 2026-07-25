import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getMySaasAccess } from "@/lib/saas-access.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, LogIn } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/saas/login")({
  component: SaasLoginPage,
  head: () => ({
    meta: [
      { title: "Entrar no sistema · Acesso da empresa" },
      { name: "description", content: "Acesse o sistema da sua empresa com o e-mail e a senha cadastrados pela sua organização." },
      { property: "og:title", content: "Entrar no sistema" },
      { property: "og:description", content: "Acesso dos usuários da sua empresa ao sistema." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function SaasLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      const res = await getMySaasAccess({ data: {} });
      if (res.ok) navigate({ to: "/saas/users", replace: true });
    })();
  }, [navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      // A sessão identifica apenas a conta. O ator do SaaS é resolvido agora.
      const res = await getMySaasAccess({ data: {} });
      if (!res.ok) {
        await supabase.auth.signOut();
        toast.error(
          res.code === "NO_SAAS_USER"
            ? "Esta conta não está vinculada a nenhuma empresa. Solicite um convite ao administrador."
            : res.message,
        );
        return;
      }
      toast.success(`Bem-vindo, ${res.access.name ?? res.access.email}`);
      navigate({ to: "/saas/users", replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível entrar.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-background px-4">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-sm">
        <h1 className="text-xl font-semibold text-foreground">Acesso ao sistema</h1>
        <p className="mt-1 text-sm text-muted-foreground">Entre com a conta da sua empresa.</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">E-mail</Label>
            <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Senha</Label>
            <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
            Entrar
          </Button>
        </form>
        <div className="mt-4 text-center text-sm">
          <Link to="/saas/forgot-password" className="text-muted-foreground underline-offset-4 hover:underline">
            Esqueci minha senha
          </Link>
        </div>
      </div>
    </main>
  );
}

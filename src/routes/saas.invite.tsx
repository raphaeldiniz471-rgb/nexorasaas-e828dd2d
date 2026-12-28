import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { appUrl } from "@/lib/app-url";
import { signupWithIpGuard } from "@/lib/signup-guard.functions";
import { deviceSignal } from "@/lib/signup-ip-client";
import { acceptSaasInvitation } from "@/lib/saas-access.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/saas/invite")({
  component: SaasInvitePage,
  head: () => ({
    meta: [
      { title: "Aceitar convite · Acesso da empresa" },
      { name: "description", content: "Aceite o convite recebido e crie seu acesso ao sistema da empresa." },
      { property: "og:title", content: "Aceitar convite" },
      { property: "og:description", content: "Crie seu acesso ao sistema da empresa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function SaasInvitePage() {
  const navigate = useNavigate();
  const [token, setToken] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [hasSession, setHasSession] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    setToken(sp.get("token") ?? "");
    void supabase.auth.getSession().then(({ data }) => {
      setHasSession(Boolean(data.session));
      if (data.session?.user.email) setEmail(data.session.user.email);
    });
  }, []);

  const accept = async () => {
    const res = await acceptSaasInvitation({ data: { token, name: name || undefined } });
    if (!res.ok) {
      toast.error(res.message);
      return;
    }
    toast.success("Convite aceito. Bem-vindo!");
    navigate({ to: "/saas/users", replace: true });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      toast.error("Link de convite inválido.");
      return;
    }
    setLoading(true);
    try {
      if (!hasSession) {
        // Convite também passa pela política de 2 contas por IP.
        const guarded = await signupWithIpGuard({
          data: {
            email: email.trim(),
            password,
            fullName: name,
            deviceSignal: deviceSignal(),
            emailRedirectTo: appUrl("/auth/confirm"),
          },
        });
        if (!guarded.ok && guarded.code !== "EMAIL_EXISTS") {
          toast.error(guarded.message, { description: guarded.detail });
          return;
        }
        const { data: signedIn, error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError || !signedIn.session) {
          toast.info("Confirme seu e-mail e volte a este link para concluir o convite.");
          return;
        }
      }
      await accept();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível aceitar o convite.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-background px-4">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-sm">
        <h1 className="text-xl font-semibold text-foreground">Aceitar convite</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {hasSession ? "Confirme seus dados para entrar na empresa." : "Crie sua senha de acesso."}
        </p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Nome</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" />
          </div>
          {!hasSession && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="email">E-mail do convite</Label>
                <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Senha</Label>
                <Input id="password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
              </div>
            </>
          )}
          {!token && (
            <div className="space-y-1.5">
              <Label htmlFor="token">Código do convite</Label>
              <Input id="token" value={token} onChange={(e) => setToken(e.target.value)} />
            </div>
          )}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
            Aceitar convite
          </Button>
        </form>
      </div>
    </main>
  );
}

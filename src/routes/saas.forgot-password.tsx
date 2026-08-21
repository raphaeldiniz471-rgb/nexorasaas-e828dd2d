import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { appUrl } from "@/lib/app-url";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/saas/forgot-password")({
  component: SaasForgotPasswordPage,
  head: () => ({
    meta: [
      { title: "Recuperar senha · Acesso da empresa" },
      { name: "description", content: "Receba um link por e-mail para redefinir a senha de acesso ao sistema da sua empresa." },
      { property: "og:title", content: "Recuperar senha" },
      { property: "og:description", content: "Redefina a senha de acesso ao sistema da sua empresa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function SaasForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: appUrl("/reset-password"),
      });
      if (error) throw error;
      setSent(true);
      toast.success("Enviamos o link de redefinição para o seu e-mail.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível enviar o e-mail.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-background px-4">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-sm">
        <h1 className="text-xl font-semibold text-foreground">Recuperar senha</h1>
        {sent ? (
          <div className="mt-6 flex items-start gap-3 rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
            <span>Se existir uma conta com esse e-mail, o link de redefinição já está a caminho.</span>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Enviar link
            </Button>
          </form>
        )}
        <div className="mt-4 text-center text-sm">
          <Link to="/saas/login" className="text-muted-foreground underline-offset-4 hover:underline">
            Voltar para o login
          </Link>
        </div>
      </div>
    </main>
  );
}

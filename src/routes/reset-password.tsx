import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sparkles, ArrowRight, Loader2, Eye, EyeOff, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/reset-password")({
  component: ResetPasswordPage,
  head: () => ({
    meta: [
      { title: "Redefinir senha · Nexora" },
      { name: "description", content: "Defina uma nova senha para sua conta Nexora." },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY" || (session && event === "SIGNED_IN")) setReady(true);
    });

    const hydrate = async () => {
      if (typeof window === "undefined") return;
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const query = new URLSearchParams(window.location.search);

      const errCode = hash.get("error_code") || query.get("error_code");
      if (errCode) {
        setLinkError(
          errCode === "otp_expired"
            ? "Este link de redefinição expirou ou já foi usado. Solicite um novo."
            : hash.get("error_description") || query.get("error_description") || "Link inválido.",
        );
        return;
      }

      // 1) Link legado com tokens no hash (#access_token=...&type=recovery)
      const accessToken = hash.get("access_token");
      const refreshToken = hash.get("refresh_token");
      if (accessToken && refreshToken) {
        const { error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
        window.history.replaceState(null, "", window.location.pathname);
        if (!active) return;
        if (error) setLinkError("Não foi possível validar o link. Solicite um novo.");
        else setReady(true);
        return;
      }

      // 2) Fluxo PKCE (?code=...)
      const code = query.get("code");
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        window.history.replaceState(null, "", window.location.pathname);
        if (!active) return;
        if (error) setLinkError("Não foi possível validar o link. Solicite um novo.");
        else setReady(true);
        return;
      }

      // 3) Sessão já hidratada (usuário logado ou recovery processado)
      const { data } = await supabase.auth.getSession();
      if (active && data.session) setReady(true);
    };

    void hydrate();
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      toast.error("As senhas não coincidem.");
      return;
    }
    if (password.length < 6) {
      toast.error("A senha precisa ter ao menos 6 caracteres.");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password,
        data: { must_change_password: false },
      });
      if (error) throw error;
      setDone(true);
      toast.success("Senha redefinida com sucesso!");
      setTimeout(() => navigate({ to: "/dashboard" }), 1200);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro inesperado";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-background text-foreground">
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-[0.05]" />
      <div className="pointer-events-none absolute inset-0 bg-radial-glow" />
      <div className="pointer-events-none absolute top-1/4 -left-32 h-[420px] w-[420px] rounded-full bg-violet-600/20 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-0 -right-32 h-[420px] w-[420px] rounded-full bg-sky-500/20 blur-[120px]" />

      <div className="relative mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 sm:px-6 py-12">
        <Link to="/" className="mb-8 inline-flex items-center gap-2 text-sm font-semibold tracking-tight">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-sky-400 text-black">
            <Sparkles className="h-4 w-4" />
          </span>
          Nexora
        </Link>

        <div className="card-premium rounded-3xl p-8">
          <h1 className="text-2xl font-semibold tracking-tight">Redefinir senha</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {done
              ? "Sua senha foi atualizada. Redirecionando para o painel…"
              : linkError
              ? linkError
              : ready
              ? "Escolha uma nova senha para acessar sua conta."
              : "Validando link de redefinição…"}
          </p>

          {done ? (
            <div className="mt-6 flex items-center gap-2 text-emerald-500">
              <CheckCircle2 className="h-5 w-5" /> Senha redefinida
            </div>
          ) : linkError ? (
            <div className="mt-6 space-y-3">
              <Button asChild className="w-full">
                <Link to="/auth">Solicitar novo link</Link>
              </Button>
            </div>
          ) : ready ? (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password">Nova senha</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={show ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    maxLength={72}
                    placeholder="Mínimo 6 caracteres"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShow((v) => !v)}
                    aria-label={show ? "Ocultar senha" : "Mostrar senha"}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                  >
                    {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm">Confirmar senha</Label>
                <Input
                  id="confirm"
                  type={show ? "text" : "password"}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                  minLength={6}
                  maxLength={72}
                  placeholder="Repita a nova senha"
                />
              </div>
              <Button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-violet-500 to-sky-400 text-black hover:opacity-90 glow-sm"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Redefinir senha <ArrowRight className="h-4 w-4" /></>}
              </Button>
            </form>
          ) : (
            <div className="mt-6 flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Aguardando…
            </div>
          )}

          <p className="mt-6 text-center text-sm text-muted-foreground">
            <Link to="/auth" className="font-medium text-foreground underline-offset-4 hover:underline">
              Voltar para entrar
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}

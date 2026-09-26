import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { ensureAccountIdentity } from "@/lib/auth-identity.functions";
import { sendWelcomeEmail } from "@/lib/welcome-email.functions";
import { guardAuthAttempt } from "@/lib/security/auth-throttle.functions";
import { signupWithIpGuard } from "@/lib/signup-guard.functions";
import { deviceSignal, IP_BLOCK_TOAST } from "@/lib/signup-ip-client";

import { appUrl } from "@/lib/app-url";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowRight, Loader2, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import nexoraLogo from "@/assets/nexora-logo.png.asset.json";


export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => ({
    meta: [
      { title: "Entrar · Nexora" },
      { name: "description", content: "Acesse sua conta na Nexora — plataforma de gestão, finanças e IA para negócios." },
    ],
  }),
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const passwordLoginPending = useRef(false);

  useEffect(() => {
    let navigated = false;
    const go = async (session: import("@supabase/supabase-js").Session | null) => {
      if (!session || navigated) return;
      navigated = true;
      const mustChange = (session.user.user_metadata as { must_change_password?: boolean } | null)?.must_change_password;
      if (mustChange) {
        toast.warning("Defina uma nova senha forte para continuar.");
        navigate({ to: "/perfil", search: { force_password: 1 } as never });
        return;
      }
      // A sessão confirmada abre a conta imediatamente. Tarefas auxiliares não bloqueiam a entrada.
      void ensureAccountIdentity().catch(() => {});
      void sendWelcomeEmail().catch(() => {});
      navigate({ to: "/dashboard", replace: true });
      void supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", session.user.id)
        .eq("role", "owner")
        .maybeSingle()
        .then(({ data }) => {
          if (data) navigate({ to: "/owner-core", search: { projectId: undefined }, replace: true });
        });
    };
    supabase.auth.getSession().then(({ data }) => void go(data.session)).catch(() => {});
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && !passwordLoginPending.current) void go(session);
    });
    return () => subscription.unsubscribe();
  }, [navigate]);


  const confirmRedirect = () => appUrl("/auth/confirm");

  const friendlyAuthError = (msg: string) => {
    const lower = msg.toLowerCase();
    if (lower.includes("invalid login") || lower.includes("invalid credentials")) return "E-mail ou senha incorretos.";
    if (lower.includes("email not confirmed")) return "Sua conta ainda não foi confirmada. Reenvie o e-mail de confirmação abaixo.";
    if (lower.includes("already registered") || lower.includes("already been registered")) return "Este e-mail já está cadastrado. Faça login ou recupere a senha.";
    if (lower.includes("rate limit") || lower.includes("too many") || lower.includes("over_email_send")) return "Limite de envios atingido. Aguarde alguns minutos e tente novamente.";
    if (lower.includes("smtp") || lower.includes("error sending") || lower.includes("mail")) return "Falha no envio do e-mail de confirmação. Tente novamente em instantes.";
    if (lower.includes("password should be")) return "Senha muito curta. Use pelo menos 6 caracteres.";
    if (lower.includes("weak") || lower.includes("easy to guess")) return "Essa senha é muito comum. Escolha uma senha diferente.";
    if (/1016|failed to fetch|network|fetch failed|timeout|guard_failed|503|502|544/.test(lower)) return "Não foi possível conectar agora. Tente novamente em instantes.";
    return msg;
  };

  const handleResendConfirmation = async () => {
    if (!email) {
      toast.error("Informe seu e-mail para reenviar a confirmação.");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: confirmRedirect() },
      });
      if (error) throw error;
      toast.success("Novo e-mail de confirmação enviado.", { description: "Verifique a caixa de entrada e o spam." });
    } catch (err) {
      toast.error(friendlyAuthError(err instanceof Error ? err.message : "Erro inesperado"));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "login") {
        passwordLoginPending.current = true;
        // Segurança e autenticação acontecem juntas, sem duas esperas consecutivas.
        const [throttle, auth] = await Promise.all([
          guardAuthAttempt({ data: { action: "login" } }),
          supabase.auth.signInWithPassword({ email, password }),
        ]);
        if (!throttle.allowed) {
          if (auth.data.session) await supabase.auth.signOut();
          toast.error(throttle.message ?? "Muitas tentativas. Tente novamente em instantes.");
          return;
        }
        if (auth.error) {
          if (auth.error.message.toLowerCase().includes("email not confirmed")) setAwaitingConfirmation(true);
          throw auth.error;
        }
        toast.success("Bem-vindo de volta!");
        void ensureAccountIdentity().catch(() => {});
        void sendWelcomeEmail().catch(() => {});
        navigate({ to: "/dashboard", replace: true });
        void supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", auth.data.user.id)
          .eq("role", "owner")
          .maybeSingle()
          .then(({ data }) => {
            if (data) navigate({ to: "/owner-core", search: { projectId: undefined }, replace: true });
          });
        return;
      }
      // Freio server-side (por IP, contagem atômica no backend) antes de qualquer tentativa.
      const throttle = await guardAuthAttempt({
        data: { action: mode === "signup" ? "signup" : mode === "forgot" ? "password_reset" : "login" },
      });
      if (!throttle.allowed) {
        toast.error(throttle.message ?? "Muitas tentativas. Tente novamente em instantes.");
        return;
      }
      if (mode === "signup") {
        // Cadastro SEMPRE pelo backend: limite de 2 contas por IP é validado
        // antes de qualquer criação de conta (nada é criado parcialmente).
        const result = await signupWithIpGuard({
          data: {
            email,
            password,
            fullName,
            deviceSignal: deviceSignal(),
            emailRedirectTo: confirmRedirect(),
          },
        });
        if (!result.ok) {
          if (result.code === "IP_ACCOUNT_LIMIT" || result.code === "DEVICE_ACCOUNT_LIMIT") {
            toast.error(result.message, { description: result.detail });
            return;
          }
          if (result.code === "EMAIL_EXISTS") {
            toast.error(result.message);
            setMode("login");
            return;
          }
          toast.error(friendlyAuthError(result.message));
          return;
        }
        if (result.needsConfirmation) {
          setAwaitingConfirmation(true);
          toast.success("Conta criada! Confirme seu e-mail para entrar.", {
            description: "Enviamos um link de confirmação. Verifique também o spam.",
          });
        } else {
          const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
          if (signInError) {
            setAwaitingConfirmation(true);
            toast.success("Conta criada! Confirme seu e-mail para entrar.");
          } else {
            toast.success("Conta criada! Bem-vindo à Nexora.");
          }
        }
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: appUrl("/reset-password"),
        });
        if (error) throw error;
        toast.success("Enviamos um link de redefinição para seu e-mail.", {
          description: "Verifique a caixa de entrada e o spam.",
        });
        setMode("login");
      }
    } catch (err) {
      toast.error(friendlyAuthError(err instanceof Error ? err.message : "Erro inesperado"));
    } finally {
      passwordLoginPending.current = false;
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setLoading(true);
    try {
      // Sempre pelo login Google gerenciado: o fluxo direto causa redirect_uri_mismatch.
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
        extraParams: { prompt: "select_account" },
      });
      if (result.error) {
        toast.error("Falha ao entrar com Google", { description: friendlyAuthError(String((result.error as { message?: string })?.message ?? result.error)) });
        setLoading(false);
        return;
      }
      if (result.redirected) return;
      navigate({ to: "/dashboard", replace: true });
    } catch {
      toast.error("Falha ao entrar com Google");
      setLoading(false);
    }
  };


  return (
    <main className="relative min-h-screen overflow-hidden bg-background text-foreground">
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-[0.05]" />
      <div className="pointer-events-none absolute inset-0 bg-radial-glow" />
      <div className="pointer-events-none absolute top-1/4 -left-32 h-[420px] w-[420px] rounded-full bg-primary/15 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-0 -right-32 h-[420px] w-[420px] rounded-full bg-primary/10 blur-[120px]" />

      <div className="relative mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 sm:px-6 py-12">
        <Link to="/" className="mb-8 inline-flex items-center gap-2 text-lg font-semibold tracking-tight">
          <img src={nexoraLogo.url} alt="Nexora" className="h-7 w-auto shrink-0 rounded-sm" />
          Nexora
        </Link>

        <div className="card-premium rounded-3xl p-8">
          <h1 className="text-2xl font-semibold tracking-tight">
            {mode === "login" ? "Entrar na sua conta" : mode === "signup" ? "Criar conta" : "Recuperar senha"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {mode === "login"
              ? "Bem-vindo de volta à Nexora."
              : mode === "signup"
              ? "Comece sua jornada de gestão e crescimento com a Nexora."
              : "Informe seu e-mail e enviaremos um link para redefinir sua senha."}
          </p>

          {mode !== "forgot" && (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={handleGoogle}
                disabled={loading}
                className="mt-6 w-full border-white/10 bg-white/[0.02] hover:bg-white/[0.05]"
              >
                <GoogleIcon /> Continuar com Google
              </Button>

              <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
                <div className="h-px flex-1 bg-white/10" /> ou com email <div className="h-px flex-1 bg-white/10" />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className={`space-y-4 ${mode === "forgot" ? "mt-6" : ""}`}>
            {mode === "signup" && (
              <div className="space-y-2">
                <Label htmlFor="name">Nome completo</Label>
                <Input id="name" value={fullName} onChange={(e) => setFullName(e.target.value)} required maxLength={100} placeholder="Seu nome" />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={255} placeholder="voce@email.com" />
            </div>
            {mode !== "forgot" && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Senha</Label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => setMode("forgot")}
                      className="text-xs text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
                    >
                      Esqueci minha senha
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Input id="password" type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} maxLength={72} placeholder="Mínimo 6 caracteres" className="pr-10" />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>{mode === "login" ? "Entrar" : mode === "signup" ? "Criar conta" : "Enviar link"} <ArrowRight className="h-4 w-4" /></>}
            </Button>
          </form>

          {awaitingConfirmation && mode !== "forgot" && (
            <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.02] p-4 text-sm">
              <p className="text-muted-foreground">
                Confirmação pendente para <span className="text-foreground">{email || "seu e-mail"}</span>. Não recebeu?
              </p>
              <Button
                type="button"
                variant="outline"
                disabled={loading}
                onClick={handleResendConfirmation}
                className="mt-3 w-full border-white/10 bg-transparent"
              >
                Reenviar e-mail de confirmação
              </Button>
            </div>
          )}



          <p className="mt-6 text-center text-sm text-muted-foreground">
            {mode === "forgot" ? (
              <button onClick={() => setMode("login")} className="font-medium text-foreground underline-offset-4 hover:underline">
                Voltar para entrar
              </button>
            ) : (
              <>
                {mode === "login" ? "Não tem conta?" : "Já tem conta?"}{" "}
                <button onClick={() => setMode(mode === "login" ? "signup" : "login")} className="font-medium text-foreground underline-offset-4 hover:underline">
                  {mode === "login" ? "Criar conta" : "Entrar"}
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24">
      <path fill="#EA4335" d="M12 5c1.6 0 3 .6 4.1 1.6l3-3C17.2 1.8 14.8 1 12 1 7.4 1 3.5 3.6 1.7 7.4l3.5 2.7C6 7.2 8.7 5 12 5z"/>
      <path fill="#4285F4" d="M23 12c0-.8-.1-1.6-.2-2.3H12v4.5h6.2c-.3 1.4-1.1 2.6-2.3 3.4l3.6 2.8c2.1-1.9 3.5-4.8 3.5-8.4z"/>
      <path fill="#FBBC05" d="M5.2 14.3c-.2-.7-.4-1.5-.4-2.3s.1-1.6.4-2.3L1.7 6.9C.9 8.5.5 10.2.5 12s.4 3.5 1.2 5.1l3.5-2.8z"/>
      <path fill="#34A853" d="M12 23c3.1 0 5.7-1 7.6-2.8l-3.6-2.8c-1 .7-2.3 1.1-4 1.1-3.3 0-6-2.2-7-5.2L1.7 16c1.8 3.8 5.7 7 10.3 7z"/>
    </svg>
  );
}

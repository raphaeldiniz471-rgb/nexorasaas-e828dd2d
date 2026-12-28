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
import { ArrowRight, ArrowLeft, Loader2, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import authMark from "@/assets/nexora-auth-symbol.png.asset.json";
import authLandscape from "@/assets/nexora-auth-landscape.webp.asset.json";
import appleLogo from "@/assets/apple-sign-in-logo.svg.asset.json";


export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => ({
    links: [{ rel: "preload", as: "image", href: authLandscape.url, fetchpriority: "high" }],
    meta: [
      { title: "Entrar · Nexora" },
      { name: "description", content: "Acesse sua conta na Nexora — plataforma de gestão, finanças e IA para negócios." },
      { property: "og:title", content: "Entrar · Nexora" },
      { property: "og:description", content: "Sites, aplicativos, documentos e automações com IA em um só lugar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [emailOpen, setEmailOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const passwordLoginPending = useRef(false);
  const googleLoginPending = useRef(false);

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
      if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && !passwordLoginPending.current && !googleLoginPending.current) void go(session);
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
    googleLoginPending.current = true;
    setLoading(true);
    try {
      // Sempre pelo login Google gerenciado: o fluxo direto causa redirect_uri_mismatch.
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: `${window.location.origin}/auth/callback`,
        extraParams: { prompt: "select_account" },
      });
      if (result.error) {
        toast.error("Falha ao entrar com Google", { description: friendlyAuthError(String((result.error as { message?: string })?.message ?? result.error)) });
        setLoading(false);
        return;
      }
      if (result.redirected) return;
      navigate({ to: "/auth/callback", replace: true });
    } catch {
      toast.error("Falha ao entrar com Google");
    } finally {
      googleLoginPending.current = false;
      setLoading(false);
    }
  };


  const handleApple = async () => {
    setLoading(true);
    try {
      const result = await lovable.auth.signInWithOAuth("apple", {
        redirect_uri: window.location.origin,
      });
      if (result.error) {
        toast.error("Falha ao entrar com Apple");
        return;
      }
      if (result.redirected) return;
      navigate({ to: "/dashboard", replace: true });
    } catch {
      toast.error("Falha ao entrar com Apple");
    } finally {
      setLoading(false);
    }
  };

  const title = mode === "login" ? "Entrar com e-mail" : mode === "signup" ? "Crie sua conta Nexora" : "Recuperar acesso";

  return (
    <main className="nx-auth" data-email={emailOpen}>
      <img className="nx-auth-scene" src={authLandscape.url} alt="" fetchPriority="high" decoding="async" />
      <section className="nx-auth-content" aria-label="Acesso à Nexora">
        <Link to="/" className="nx-auth-brand" aria-label="Nexora — início">
          <img src={authMark.url} alt="" />
          <h1 aria-label="Nexora">{"NEXORA".split("").map((letter, index) => <span key={index} aria-hidden="true">{letter}</span>)}</h1>
        </Link>

        {!emailOpen ? (
          <>
            <div className="nx-auth-providers">
              <Button type="button" variant="outline" onClick={handleGoogle} disabled={loading} className="nx-auth-provider">
                <GoogleIcon /> Continuar com Google
              </Button>
              <Button type="button" variant="outline" onClick={handleApple} disabled={loading} className="nx-auth-provider nx-auth-apple">
                <img src={appleLogo.url} alt="" /> Continuar com Apple
              </Button>
            </div>
            <div className="nx-auth-email-choice">
              <Button type="button" variant="ghost" className="nx-auth-text" onClick={() => setEmailOpen(true)}>Continuar com e-mail</Button>
            </div>
          </>
        ) : (
          <div className="nx-auth-form">
            <Button type="button" variant="ghost" className="nx-auth-text" onClick={() => setEmailOpen(false)}><ArrowLeft className="h-4 w-4" /> Voltar</Button>
            <h2>{title}</h2>
            {mode === "forgot" && <p>Informe seu e-mail para receber o link de redefinição da senha.</p>}
            <form onSubmit={handleSubmit}>
              {mode === "signup" && (
                <div className="space-y-2">
                  <Label htmlFor="name">Nome completo</Label>
                  <Input id="name" value={fullName} onChange={(e) => setFullName(e.target.value)} required maxLength={100} placeholder="Seu nome" autoComplete="name" />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={255} placeholder="voce@empresa.com" autoComplete="email" />
              </div>
              {mode !== "forgot" && (
                <div className="space-y-2">
                  <Label htmlFor="password">Senha</Label>
                  <div className="nx-auth-password">
                    <Input id="password" type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} maxLength={72} placeholder="Mínimo 6 caracteres" autoComplete={mode === "login" ? "current-password" : "new-password"} className="pr-12" />
                    <Button type="button" variant="ghost" size="icon" className="nx-auth-eye" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}>
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              )}
              <Button type="submit" disabled={loading} className="nx-auth-submit">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>{mode === "login" ? "Entrar" : mode === "signup" ? "Criar minha conta" : "Enviar link"} <ArrowRight className="h-4 w-4" /></>}
              </Button>
            </form>
            <div className="nx-auth-form-options">
              <Button type="button" variant="ghost" className="nx-auth-text" onClick={() => setMode(mode === "login" ? "signup" : "login")}>
                {mode === "login" ? "Criar conta" : "Voltar para entrar"}
              </Button>
              {mode === "login" && <Button type="button" variant="ghost" className="nx-auth-text" onClick={() => setMode("forgot")}>Esqueci minha senha</Button>}
            </div>
            {awaitingConfirmation && mode !== "forgot" && (
              <div className="nx-auth-confirmation">
                <p>Confirmação pendente para {email || "seu e-mail"}.</p>
                <Button type="button" variant="ghost" className="nx-auth-text" disabled={loading} onClick={handleResendConfirmation}>Reenviar e-mail de confirmação</Button>
              </div>
            )}
          </div>
        )}
        <footer className="nx-auth-footer">
          <Link to="/privacy">Política de privacidade</Link><span aria-hidden="true">·</span><Link to="/terms">Termos de uso</Link>
        </footer>
      </section>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/>
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/>
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/>
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/>
    </svg>
  );
}

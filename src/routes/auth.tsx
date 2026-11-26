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
import { ArrowRight, Loader2, Eye, EyeOff, ShieldCheck, Sparkles, Check, Wand2, Bot, Zap, FileText } from "lucide-react";
import { toast } from "sonner";
import nexoraLogo from "@/assets/nexora-logo.png.asset.json";
import heroImg from "@/assets/nexora-hero-cinematic.jpg";


export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => ({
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


  const title = mode === "login" ? "Bem-vindo de volta" : mode === "signup" ? "Crie sua conta Nexora" : "Recuperar acesso";
  const subtitle =
    mode === "login"
      ? "Entre para continuar seus projetos, conversas e automações."
      : mode === "signup"
      ? "Sites, aplicativos, documentos e automações com IA em um só lugar."
      : "Informe seu e-mail e enviaremos um link seguro para redefinir sua senha.";

  return (
    <main className="relative grid min-h-dvh overflow-hidden bg-background text-foreground lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      {/* Ambiente: luz da marca e textura fina */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-grid-fine opacity-60 [mask-image:radial-gradient(ellipse_at_30%_40%,#000,transparent_70%)]" />
      <div aria-hidden className="pointer-events-none absolute -left-40 top-[-10%] h-[520px] w-[520px] rounded-full bg-primary/20 blur-[140px]" />
      <div aria-hidden className="pointer-events-none absolute bottom-[-20%] left-[20%] h-[420px] w-[420px] rounded-full bg-[color:var(--primary-glow)]/15 blur-[140px]" />

      {/* Coluna do formulário */}
      <section className="relative z-10 flex min-h-dvh flex-col px-5 py-6 sm:px-10 lg:px-14">
        <Link to="/" className="inline-flex w-fit items-center gap-2.5 rounded-lg text-lg font-semibold tracking-tight">
          <img src={nexoraLogo.url} alt="" className="h-8 w-8 shrink-0 rounded-lg object-contain ring-1 ring-border" />
          <span className="font-display tracking-[0.14em]">NEXORA</span>
        </Link>

        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-10">
          <div className="motion-safe:animate-float-up">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-[color:var(--surface-1)] px-3 py-1 text-xs text-muted-foreground shadow-(--shadow-surface) backdrop-blur-md">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-primary opacity-75 motion-safe:animate-ping" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary" />
              </span>
              Plataforma de criação com IA
            </div>
            <h1 className="font-display text-[2rem] font-semibold leading-[1.1] tracking-tight sm:text-[2.35rem]">{title}</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{subtitle}</p>
          </div>

          <div className="glass-panel border-glow mt-8 rounded-3xl p-6 sm:p-7 motion-safe:animate-float-up [animation-delay:80ms]">
            {mode !== "forgot" && (
              <>
                <div role="tablist" aria-label="Acesso" className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-background/60 p-1">
                  {(["login", "signup"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="tab"
                      aria-selected={mode === m}
                      onClick={() => setMode(m)}
                      className={`h-9 rounded-lg text-sm font-medium transition-[color,background-color,box-shadow] duration-150 ${
                        mode === m
                          ? "bg-secondary text-foreground shadow-(--shadow-surface)"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {m === "login" ? "Entrar" : "Criar conta"}
                    </button>
                  ))}
                </div>

                <Button type="button" variant="outline" onClick={handleGoogle} disabled={loading} className="mt-5 h-11 w-full rounded-xl text-[14px]">
                  <GoogleIcon /> Continuar com Google
                </Button>

                <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-[0.16em] text-muted-foreground/80">
                  <div className="h-px flex-1 bg-linear-to-r from-transparent to-border" /> ou com e-mail <div className="h-px flex-1 bg-linear-to-l from-transparent to-border" />
                </div>
              </>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "signup" && (
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-[13px] text-foreground/90">Nome completo</Label>
                  <Input id="name" value={fullName} onChange={(e) => setFullName(e.target.value)} required maxLength={100} placeholder="Seu nome" autoComplete="name" className="h-11 rounded-xl" />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="email" className="text-[13px] text-foreground/90">E-mail</Label>
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={255} placeholder="voce@empresa.com" autoComplete="email" className="h-11 rounded-xl" />
              </div>
              {mode !== "forgot" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password" className="text-[13px] text-foreground/90">Senha</Label>
                    {mode === "login" && (
                      <button type="button" onClick={() => setMode("forgot")} className="text-xs text-muted-foreground transition hover:text-foreground">
                        Esqueci minha senha
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Input id="password" type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} maxLength={72} placeholder="Mínimo 6 caracteres" autoComplete={mode === "login" ? "current-password" : "new-password"} className="h-11 rounded-xl pr-11" />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                      className="absolute inset-y-0 right-0 flex items-center px-3.5 text-muted-foreground transition hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}
              <Button type="submit" variant="premium" disabled={loading} className="group mt-2 h-11 w-full rounded-xl text-[14px] font-semibold">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>{mode === "login" ? "Entrar" : mode === "signup" ? "Criar minha conta" : "Enviar link"} <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" /></>}
              </Button>
            </form>

            {awaitingConfirmation && mode !== "forgot" && (
              <div className="mt-5 rounded-2xl border border-primary/25 bg-primary/[0.06] p-4 text-sm">
                <p className="text-muted-foreground">
                  Confirmação pendente para <span className="font-medium text-foreground">{email || "seu e-mail"}</span>. Não recebeu?
                </p>
                <Button type="button" variant="outline" disabled={loading} onClick={handleResendConfirmation} className="mt-3 h-10 w-full rounded-xl">
                  Reenviar e-mail de confirmação
                </Button>
              </div>
            )}

            {mode === "forgot" && (
              <p className="mt-5 text-center text-sm text-muted-foreground">
                <button type="button" onClick={() => setMode("login")} className="font-medium text-foreground underline-offset-4 hover:underline">
                  Voltar para entrar
                </button>
              </p>
            )}
          </div>

          <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" /> Conexão protegida e dados criptografados
          </p>
        </div>

        <footer className="flex items-center justify-between gap-4 text-xs text-muted-foreground/80">
          <span>© {new Date().getFullYear()} Nexora</span>
          <nav className="flex gap-4">
            <Link to="/termos" className="transition hover:text-foreground">Termos</Link>
            <Link to="/privacy" className="transition hover:text-foreground">Privacidade</Link>
          </nav>
        </footer>
      </section>

      {/* Vitrine cinematográfica (computador) */}
      <aside aria-hidden className="relative hidden overflow-hidden lg:block">
        <div className="absolute inset-3 overflow-hidden rounded-[28px] border border-border shadow-(--shadow-elevated)">
          <picture>
            <source media="(min-width: 1024px)" srcSet={heroImg} />
            <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="" fetchPriority="high" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
          </picture>
          <div className="absolute inset-0 bg-linear-to-t from-background via-background/55 to-background/10" />
          <div className="absolute inset-0 bg-linear-to-r from-background/70 via-transparent to-transparent" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_20%,color-mix(in_oklab,var(--primary)_22%,transparent),transparent_60%)]" />

          {/* Cartão: criação ao vivo */}
          <div className="glass-panel absolute right-10 top-12 w-[340px] rounded-2xl p-4 motion-safe:animate-float-up [animation-delay:200ms]">
            <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-primary" /> Criador de Projetos
            </div>
            <div className="mt-3 rounded-xl border border-border bg-background/60 px-3 py-2.5 text-[13px] text-foreground/90">
              "Crie um app de agendamento para minha barbearia"
            </div>
            <ul className="mt-3 space-y-2 text-[12.5px]">
              {["Entendendo o pedido", "Desenhando as telas", "Ligando login e banco de dados"].map((step, i) => (
                <li key={step} className="flex items-center gap-2.5">
                  <span className={`grid h-5 w-5 place-items-center rounded-full ${i < 2 ? "bg-primary/20 text-primary" : "border border-primary/40"}`}>
                    {i < 2 ? <Check className="h-3 w-3" /> : <span className="h-1.5 w-1.5 rounded-full bg-primary motion-safe:animate-pulse" />}
                  </span>
                  <span className={i < 2 ? "text-foreground/90" : "text-muted-foreground"}>{step}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Cartão: módulos */}
          <div className="glass-panel absolute left-10 top-[42%] w-[360px] rounded-2xl p-4 motion-safe:animate-float-up [animation-delay:320ms]">
            <div className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Seu espaço de trabalho</div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[
                { Icon: Wand2, label: "Sites e apps" },
                { Icon: Bot, label: "Assistente IA" },
                { Icon: Zap, label: "Automações" },
                { Icon: FileText, label: "Documentos" },
              ].map(({ Icon, label }) => (
                <div key={label} className="flex items-center gap-2 rounded-xl border border-border bg-background/50 px-2.5 py-2 text-[12.5px] text-foreground/90">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[image:var(--gradient-primary)] text-primary-foreground shadow-(--shadow-elegant)">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="truncate">{label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="absolute inset-x-12 bottom-12">
            <h2 className="font-display max-w-[560px] text-[2.4rem] font-semibold leading-[1.08] tracking-tight xl:text-[2.75rem]">
              Do pedido ao produto <span className="whitespace-nowrap text-gradient-brand">no ar.</span>
            </h2>
            <p className="mt-4 max-w-[460px] text-[15px] leading-relaxed text-muted-foreground">
              Descreva o que você precisa e a Nexora cria, organiza e automatiza com você, todos os dias.
            </p>
          </div>
        </div>
      </aside>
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

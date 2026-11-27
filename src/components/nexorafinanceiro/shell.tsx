import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { LayoutDashboard, ListPlus, FileUp, History, Settings, LogOut } from "lucide-react";

const NAV = [
  { to: "/nexorafinanceiro", label: "Painel", icon: LayoutDashboard },
  { to: "/nexorafinanceiro/lancamentos", label: "Lançamentos", icon: ListPlus },
  { to: "/nexorafinanceiro/pdf", label: "Enviar PDF", icon: FileUp },
  { to: "/nexorafinanceiro/historico", label: "Histórico", icon: History },
  { to: "/nexorafinanceiro/config", label: "Config.", icon: Settings },
] as const;

export function Brand() {
  return <span className="text-lg font-bold tracking-tight">Nexora<span className="text-primary">Financeiro</span></span>;
}

function AuthForm() {
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === "up") {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/nexorafinanceiro` } });
        if (error) throw error;
        if (data.session) toast.success("Conta criada! Entrando no painel...");
        else toast.success("Conta criada! Confirme pelo link enviado ao seu e-mail.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        toast.success("Enviamos um link para redefinir a senha.");
      }
    } catch (err) {
      toast.error((err as Error).message === "Invalid login credentials" ? "E-mail ou senha incorretos." : (err as Error).message);
    } finally { setBusy(false); }
  }
  return (
    <div className="nf flex min-h-screen items-center justify-center p-5">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl border bg-card p-6" style={{ boxShadow: "var(--nf-glow)" }}>
        <div className="space-y-1 text-center"><Brand /><p className="text-sm text-muted-foreground">{mode === "in" ? "Entre na sua conta" : mode === "up" ? "Crie sua conta" : "Recuperar senha"}</p></div>
        <div className="space-y-2"><Label htmlFor="nf-email">E-mail</Label><Input id="nf-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        {mode !== "forgot" && <div className="space-y-2"><Label htmlFor="nf-pass">Senha</Label><Input id="nf-pass" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} /></div>}
        <Button type="submit" className="w-full" disabled={busy}>{mode === "in" ? "Entrar" : mode === "up" ? "Criar conta" : "Enviar link"}</Button>
        <div className="flex justify-between text-sm">
          <button type="button" className="text-primary" onClick={() => setMode(mode === "up" ? "in" : "up")}>{mode === "up" ? "Já tenho conta" : "Criar conta"}</button>
          {mode !== "forgot" && <button type="button" className="text-muted-foreground" onClick={() => setMode("forgot")}>Esqueci a senha</button>}
        </div>
      </form>
    </div>
  );
}

export function NfShell({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === undefined) return <div className="nf min-h-screen" />;
  if (!session) return <AuthForm />;
  return (
    <div className="nf nx-suite min-h-screen pb-20 md:pb-0">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b bg-background/90 px-4 py-3 backdrop-blur">
        <Brand />
        <nav className="nx-suite-toolbar hidden gap-1 md:flex">
          {NAV.map((n) => <Link key={n.to} to={n.to} activeOptions={{ exact: true }} className="nx-suite-tab rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground" activeProps={{ className: "bg-accent text-primary" }}>{n.label}</Link>)}
        </nav>
        <Button variant="ghost" size="sm" onClick={() => supabase.auth.signOut()} aria-label="Sair"><LogOut className="h-4 w-4" /></Button>
      </header>
      <main className="mx-auto max-w-5xl p-4">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t bg-background md:hidden">
        {NAV.map((n) => <Link key={n.to} to={n.to} activeOptions={{ exact: true }} className="flex flex-col items-center gap-0.5 py-2 text-[11px] text-muted-foreground" activeProps={{ className: "text-primary" }}><n.icon className="h-5 w-5" />{n.label}</Link>)}
      </nav>
    </div>
  );
}

export type NfTx = { id: string; kind: "income" | "expense"; amount: number; occurred_on: string; category: string; description: string | null; report_id: string | null };

export function useNfTransactions() {
  const [rows, setRows] = useState<NfTx[] | null>(null);
  const load = async () => {
    const { data, error } = await supabase.from("nf_transactions").select("id,kind,amount,occurred_on,category,description,report_id").order("occurred_on", { ascending: false }).limit(5000);
    if (error) toast.error("Não foi possível carregar seus lançamentos.");
    setRows(((data ?? []) as NfTx[]).map((r) => ({ ...r, amount: Number(r.amount) })));
  };
  useEffect(() => { void load(); }, []);
  return { rows, reload: load };
}

export function useNfCategories() {
  const [cats, setCats] = useState<string[]>([]);
  const load = async () => {
    const { data } = await supabase.from("nf_categories").select("name").order("name");
    setCats((data ?? []).map((c) => c.name));
  };
  useEffect(() => { void load(); }, []);
  return { cats, reload: load };
}

export const DEFAULT_CATS = ["Mercado", "Alimentação", "Transporte", "Casa e contas", "Saúde", "Assinaturas", "Educação", "Compras", "Lazer", "Tarifas e juros", "Salário", "Recebimentos", "Outros"];

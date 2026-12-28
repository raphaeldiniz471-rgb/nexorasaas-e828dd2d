import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { User, Lock, CreditCard, ShieldCheck } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { getMySubscription } from "@/lib/billing-subscription.functions";
import { CardDialog } from "@/components/billing/card-dialog";

export const Route = createFileRoute("/_authenticated/perfil")({
  head: () => ({ meta: [
    { title: "Meu perfil | Nexora" },
    { name: "description", content: "Gerencie suas informações pessoais, senha e cartão do plano na Nexora." },
    { property: "og:title", content: "Meu perfil | Nexora" },
    { property: "og:description", content: "Sua identidade, segurança e pagamento na Nexora." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Perfil,
});

function Perfil() {
  const qc = useQueryClient();
  const { data: profile } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("sem user");
      const { data } = await supabase.from("profiles").select("*").eq("id", u.user.id).maybeSingle();
      return { ...data, email: u.user.email, id: u.user.id } as { id: string; email: string; full_name: string | null; avatar_url: string | null };
    },
  });

  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("");
  useEffect(() => { if (profile) { setName(profile.full_name ?? ""); setAvatar(profile.avatar_url ?? ""); } }, [profile]);

  const fetchSub = useServerFn(getMySubscription);
  const { data: billing } = useQuery({
    queryKey: ["profile-billing"],
    queryFn: () => fetchSub(),
    retry: false,
  });

  const [cardOpen, setCardOpen] = useState(false);
  const [pwd, setPwd] = useState("");
  const [pwd2, setPwd2] = useState("");
  const changePwd = useMutation({
    mutationFn: async () => {
      if (pwd.length < 8) throw new Error("A senha deve ter ao menos 8 caracteres");
      if (pwd !== pwd2) throw new Error("As senhas não conferem");
      const { error } = await supabase.auth.updateUser({ password: pwd });
      if (error) throw error;
    },
    onSuccess: () => { setPwd(""); setPwd2(""); toast.success("Senha atualizada"); },
    onError: (e: any) => toast.error(e.message),
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!profile) return;
      const { error } = await supabase.from("profiles").upsert({ id: profile.id, full_name: name, avatar_url: avatar });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["profile"] }); toast.success("Perfil atualizado"); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="nx-account nx-suite">
    <PageShell title="Minha conta" description="Seu perfil, segurança e pagamento.">
      <div className="nx-profile-layout">
      <aside className="nx-profile-identity">
        <div className="flex flex-col items-start gap-4">
          {avatar ? (
            <img src={avatar} alt="Foto do perfil" className="h-20 w-20 rounded-full object-cover border border-border/60" />
          ) : (
            <div className="nx-profile-avatar h-20 w-20 rounded-full grid place-items-center text-2xl font-bold">
              {(name || profile?.email || "U")[0]?.toUpperCase()}
            </div>
          )}
          <div className="min-w-0 w-full">
            <div className="text-xl font-semibold break-words">{name || "Sem nome"}</div>
            <div className="mt-1 text-sm text-muted-foreground break-all">{profile?.email}</div>
          </div>
        </div>
        <div className="mt-6 flex items-center gap-2 border-t border-border pt-4 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4 text-primary" />Conta Nexora</div>
      </aside>
      <div className="min-w-0">
      <section className="nx-profile-section">
        <div className="mb-5 flex items-center gap-3"><span className="nx-suite-mark"><User className="h-5 w-5" /></span><div><h2 className="font-semibold">Informações pessoais</h2><p className="mt-1 text-xs text-muted-foreground">Sua identidade na Nexora.</p></div></div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="profile-name">Nome completo</Label><Input id="profile-name" autoComplete="name" value={name} onChange={e => setName(e.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="profile-email">E-mail</Label><Input id="profile-email" value={profile?.email ?? ""} disabled /></div>
          <div className="space-y-2 sm:col-span-2"><Label htmlFor="profile-avatar">URL do avatar</Label><Input id="profile-avatar" type="url" value={avatar} onChange={e => setAvatar(e.target.value)} placeholder="https://..." /></div>
          <Button className="w-fit" variant="premium" onClick={() => save.mutate()} disabled={save.isPending}>
            <User className="h-4 w-4 mr-1" />{save.isPending ? "Salvando..." : "Salvar alterações"}
          </Button>
        </div>
      </section>

      <section className="nx-profile-section">
        <div className="mb-5 flex items-center gap-3"><span className="nx-suite-mark"><Lock className="h-5 w-5" /></span><div><h2 className="font-semibold">Segurança</h2><p className="mt-1 text-xs text-muted-foreground">Senha de acesso à sua conta.</p></div></div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="profile-password">Nova senha</Label><Input id="profile-password" autoComplete="new-password" type="password" value={pwd} onChange={e => setPwd(e.target.value)} placeholder="mínimo 8 caracteres" /></div>
          <div className="space-y-2"><Label htmlFor="profile-password-confirm">Confirmar nova senha</Label><Input id="profile-password-confirm" autoComplete="new-password" type="password" value={pwd2} onChange={e => setPwd2(e.target.value)} /></div>
          <Button className="w-fit" variant="outline" onClick={() => changePwd.mutate()} disabled={changePwd.isPending}>
            {changePwd.isPending ? "Alterando..." : "Alterar senha"}
          </Button>
        </div>
      </section>

      <section className="nx-profile-section">
        <div className="mb-5 flex items-center gap-3"><span className="nx-suite-mark"><CreditCard className="h-5 w-5" /></span><div><h2 className="font-semibold">Pagamento</h2><p className="mt-1 text-xs text-muted-foreground">Cartão vinculado ao seu plano.</p></div></div>
        {billing?.paymentMethod ? (
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <div className="font-medium capitalize">
                {billing.paymentMethod.brand ?? "Cartão"} •••• {billing.paymentMethod.last4 ?? "----"}
              </div>
              <div className="text-sm text-muted-foreground">
                {billing.paymentMethod.exp_month && billing.paymentMethod.exp_year
                  ? `Validade ${String(billing.paymentMethod.exp_month).padStart(2, "0")}/${billing.paymentMethod.exp_year}`
                  : "Cartão ativo"}
                {billing.subscription?.status ? ` · Plano ${billing.subscription.status}` : ""}
              </div>
            </div>
            <Button variant="outline" onClick={() => setCardOpen(true)}>Trocar cartão</Button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="text-sm text-muted-foreground">Nenhum cartão cadastrado.</div>
            <Button onClick={() => setCardOpen(true)}>Cadastrar cartão</Button>
          </div>
        )}
      </section>
      </div>
      </div>
      <CardDialog open={cardOpen} onOpenChange={setCardOpen} />
    </PageShell>
    </div>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { User, Lock, CreditCard } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { getMySubscription } from "@/lib/billing-subscription.functions";
import { CardDialog } from "@/components/billing/card-dialog";

export const Route = createFileRoute("/_authenticated/perfil")({ component: Perfil });

function Perfil() {
  const qc = useQueryClient();
  const { data: profile } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("sem user");
      const { data } = await supabase.from("profiles").select("*").eq("id", u.user.id).maybeSingle();
      return { ...data, email: u.user.email, id: u.user.id } as { id: string; email: string; display_name: string | null; full_name: string | null; avatar_url: string | null };
    },
  });

  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("");
  useEffect(() => { if (profile) { setName(profile.display_name ?? profile.full_name ?? ""); setAvatar(profile.avatar_url ?? ""); } }, [profile]);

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
      const { error } = await supabase.from("profiles").upsert({ id: profile.id, display_name: name, full_name: name, avatar_url: avatar });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["profile"] }); toast.success("Perfil atualizado"); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <PageShell title="Perfil" description="Suas informações pessoais.">
      <div className="rounded-2xl border border-border/60 bg-card/60 p-6 max-w-2xl">
        <div className="flex items-center gap-4 mb-6">
          {avatar ? (
            <img src={avatar} alt="" className="h-20 w-20 rounded-full object-cover border border-border/60" />
          ) : (
            <div className="h-20 w-20 rounded-full bg-gradient-to-br from-violet-500 to-sky-400 grid place-items-center text-2xl font-bold text-black">
              {(name || profile?.email || "U")[0]?.toUpperCase()}
            </div>
          )}
          <div>
            <div className="font-semibold">{name || "Sem nome"}</div>
            <div className="text-sm text-muted-foreground">{profile?.email}</div>
          </div>
        </div>

        <div className="space-y-4">
          <div><Label>Como você gostaria de ser chamado?</Label><Input value={name} onChange={e => setName(e.target.value)} /></div>
          <div><Label>URL do avatar</Label><Input value={avatar} onChange={e => setAvatar(e.target.value)} placeholder="https://..." /></div>
          <div><Label>E-mail</Label><Input value={profile?.email ?? ""} disabled /></div>
          <Button onClick={() => save.mutate()} disabled={save.isPending}>
            <User className="h-4 w-4 mr-1" />{save.isPending ? "Salvando..." : "Salvar alterações"}
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border border-border/60 bg-card/60 p-6 max-w-2xl mt-4">
        <div className="flex items-center gap-2 mb-4 font-semibold"><Lock className="h-4 w-4" /> Senha</div>
        <div className="space-y-4">
          <div><Label>Nova senha</Label><Input type="password" value={pwd} onChange={e => setPwd(e.target.value)} placeholder="mínimo 8 caracteres" /></div>
          <div><Label>Confirmar nova senha</Label><Input type="password" value={pwd2} onChange={e => setPwd2(e.target.value)} /></div>
          <Button variant="outline" onClick={() => changePwd.mutate()} disabled={changePwd.isPending}>
            {changePwd.isPending ? "Alterando..." : "Alterar senha"}
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border border-border/60 bg-card/60 p-6 max-w-2xl mt-4">
        <div className="flex items-center gap-2 mb-4 font-semibold"><CreditCard className="h-4 w-4" /> Cartão do plano</div>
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
      </div>
      <CardDialog open={cardOpen} onOpenChange={setCardOpen} />
    </PageShell>
  );
}

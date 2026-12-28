import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  inviteSaasMember,
  listSaasUsers,
  resendSaasInvite,
  updateSaasMember,
} from "@/lib/saas-access.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Send, RefreshCw, UserX, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/saas/users")({
  component: SaasUsersPage,
  head: () => ({
    meta: [
      { title: "Usuários da empresa · Gestão de acesso" },
      { name: "description", content: "Convide pessoas, defina papéis e controle o acesso dos usuários da sua empresa ao sistema." },
      { property: "og:title", content: "Usuários da empresa" },
      { property: "og:description", content: "Gestão de usuários, papéis e convites do sistema." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

type Payload = Awaited<ReturnType<typeof listSaasUsers>>;

const ROLE_LABEL: Record<string, string> = {
  owner: "Proprietário",
  admin: "Administrador",
  manager: "Gerente",
  employee: "Funcionário",
  viewer: "Visualizador",
};

function SaasUsersPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("employee");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: session } = await supabase.auth.getSession();
    if (!session.session) {
      navigate({ to: "/saas/login", replace: true });
      return;
    }
    try {
      setData(await listSaasUsers({ data: {} }));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Acesso negado");
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    void load();
  }, [load]);

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await inviteSaasMember({
        data: { email, role: role as "owner" | "admin" | "manager" | "employee" | "viewer" },
      });
      const link = `${window.location.origin}/saas/invite?token=${res.token}`;
      await navigator.clipboard?.writeText(link).catch(() => undefined);
      toast.success("Convite criado. Link copiado para a área de transferência.");
      setEmail("");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao convidar.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="grid min-h-screen place-items-center bg-background px-4">
        <div className="max-w-sm rounded-xl border border-border bg-card p-6 text-center">
          <ShieldCheck className="mx-auto h-6 w-6 text-muted-foreground" />
          <h1 className="mt-3 text-lg font-semibold text-foreground">Acesso restrito</h1>
          <p className="mt-1 text-sm text-muted-foreground">{error ?? "Sem permissão para gerenciar usuários."}</p>
          <Button className="mt-4" variant="outline" onClick={() => navigate({ to: "/saas/login" })}>
            Entrar com outra conta
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold text-foreground">Usuários da empresa</h1>
        <p className="text-sm text-muted-foreground">
          Você está como <strong>{ROLE_LABEL[data.access.role] ?? data.access.role}</strong> · {data.access.email}
        </p>
      </header>

      <form onSubmit={invite} className="mb-8 flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="invite-email">Convidar por e-mail</Label>
          <Input id="invite-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="pessoa@empresa.com" />
        </div>
        <div className="space-y-1.5 sm:w-48">
          <Label>Papel</Label>
          <Select value={role} onValueChange={setRole}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {data.roles.map((r) => (
                <SelectItem key={r.name} value={r.name}>{r.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button type="submit" disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          Convidar
        </Button>
      </form>

      <section className="space-y-2">
        <h2 className="text-sm font-medium text-muted-foreground">Membros ({data.users.length})</h2>
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {data.users.map((u) => (
            <li key={u.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">{u.name ?? u.email}</p>
                <p className="truncate text-xs text-muted-foreground">{u.email}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={u.status === "active" ? "secondary" : "outline"}>
                  {u.status === "active" ? "Ativo" : "Desativado"}
                </Badge>
                <Select
                  value={u.role}
                  onValueChange={async (next) => {
                    await updateSaasMember({ data: { saasUserId: u.id, role: next as "owner" } });
                    toast.success("Papel atualizado.");
                    await load();
                  }}
                >
                  <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {data.roles.map((r) => (
                      <SelectItem key={r.name} value={r.name}>{r.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Desativar usuário"
                  onClick={async () => {
                    await updateSaasMember({ data: { saasUserId: u.id, status: u.status === "active" ? "disabled" : "active" } });
                    await load();
                  }}
                >
                  <UserX className="h-4 w-4" />
                </Button>
              </div>
            </li>
          ))}
          {!data.users.length && (
            <li className="p-6 text-center text-sm text-muted-foreground">Nenhum usuário ainda.</li>
          )}
        </ul>
      </section>

      <section className="mt-8 space-y-2">
        <h2 className="text-sm font-medium text-muted-foreground">Convites ({data.invitations.length})</h2>
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {data.invitations.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="truncate text-sm text-foreground">{i.email}</p>
                <p className="text-xs text-muted-foreground">
                  {ROLE_LABEL[i.role] ?? i.role} · {i.status} · expira {new Date(i.expires_at).toLocaleDateString("pt-BR")}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  const res = await resendSaasInvite({ data: { invitationId: i.id } });
                  await navigator.clipboard?.writeText(`${window.location.origin}/saas/invite?token=${res.token}`).catch(() => undefined);
                  toast.success("Novo link de convite copiado.");
                  await load();
                }}
              >
                <RefreshCw className="h-4 w-4" /> Reenviar
              </Button>
            </li>
          ))}
          {!data.invitations.length && (
            <li className="p-6 text-center text-sm text-muted-foreground">Nenhum convite pendente.</li>
          )}
        </ul>
      </section>
    </main>
  );
}

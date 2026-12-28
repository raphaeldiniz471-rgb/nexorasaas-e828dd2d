import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, Loader2, Crown, ShieldCheck, User as UserIcon, Mail, Calendar, LogIn, Sparkles, Package, History } from "lucide-react";
import { ownerCheck, ownerUserDetail } from "@/lib/owner.functions";

export const Route = createFileRoute("/_authenticated/owner/$userId")({
  component: OwnerUserPage,
  head: () => ({ meta: [{ title: "Usuário — Painel do Dono Nexora" }, { name: "description", content: "Detalhes da conta, projetos e movimentações de créditos." }, { property: "og:title", content: "Usuário — Painel do Dono Nexora" }, { property: "og:description", content: "Histórico da conta e ações administrativas Nexora." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
});

function OwnerUserPage() {
  const { userId } = Route.useParams();
  const navigate = useNavigate();
  const checkFn = useServerFn(ownerCheck);
  const detailFn = useServerFn(ownerUserDetail);

  const check = useQuery({ queryKey: ["owner-check"], queryFn: () => checkFn() });
  const detail = useQuery({
    queryKey: ["owner-user-detail", userId],
    queryFn: () => detailFn({ data: { userId } }),
    enabled: !!check.data?.isOwner,
  });

  if (check.isLoading) return <div className="grid place-items-center py-24"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (!check.data?.isOwner) { if (typeof window !== "undefined") navigate({ to: "/dashboard", replace: true }); return null; }

  if (detail.isLoading || !detail.data) return <div className="grid place-items-center py-24"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  const u = detail.data;
  const total = (u.credits.daily_balance ?? 0) + (u.credits.bonus_balance ?? 0);

  return (
    <div className="nx-suite space-y-6">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm"><Link to="/owner" search={{}}><ArrowLeft className="mr-1 h-4 w-4" />Voltar</Link></Button>
      </div>

      <Card className="p-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="h-16 w-16 rounded-full bg-gradient-to-br from-primary/30 to-accent/30 grid place-items-center overflow-hidden ring-1 ring-border">
            {u.profile?.avatar_url ? <img src={u.profile.avatar_url} alt="" className="h-full w-full object-cover" /> : <UserIcon className="h-7 w-7 text-muted-foreground" />}
          </div>
          <div className="flex-1 min-w-0 sm:min-w-[220px]">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold">{u.profile?.full_name || u.email || "Sem nome"}</h1>
              <Badge variant={u.role === "owner" ? "default" : u.role === "admin" ? "outline" : "secondary"}>
                {u.role === "owner" ? <><Crown className="mr-1 h-3 w-3" />Dono</> : u.role === "admin" ? <><ShieldCheck className="mr-1 h-3 w-3" />Admin</> : "Cliente"}
              </Badge>
              <Badge variant={u.profile?.plan === "pro" ? "default" : "secondary"}>{u.profile?.plan?.toUpperCase() ?? "FREE"}</Badge>
              {u.suspension?.suspended && <Badge variant="destructive">Suspenso</Badge>}
            </div>
            <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><Mail className="h-3 w-3" />{u.email}</span>
              <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />Cadastro: {u.created_at ? new Date(u.created_at).toLocaleDateString("pt-BR") : "—"}</span>
              <span className="flex items-center gap-1"><LogIn className="h-3 w-3" />Último login: {u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString("pt-BR") : "—"}</span>
            </div>
            <div className="mt-1 font-mono text-[10px] text-muted-foreground">{u.id}</div>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div><div className="text-xs text-muted-foreground">Diário</div><div className="text-xl font-semibold tabular-nums">{u.credits.daily_balance}</div></div>
            <div><div className="text-xs text-muted-foreground">Bônus</div><div className="text-xl font-semibold tabular-nums">{u.credits.bonus_balance}</div></div>
            <div><div className="text-xs text-muted-foreground">Total</div><div className="text-xl font-semibold tabular-nums">{total}</div></div>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Projects */}
        <Card className="p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><Package className="h-4 w-4" />Projetos criados ({u.projects.length})</div>
          {u.projects.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">Nenhum projeto</div>
          ) : (
            <ul className="space-y-2">
              {u.projects.map((p) => (
                <li key={p.id} className="flex items-center justify-between rounded-lg border border-border/40 px-3 py-2">
                  <div>
                    <div className="text-sm font-medium">{p.name}</div>
                    <div className="text-xs text-muted-foreground">{new Date(p.created_at).toLocaleDateString("pt-BR")}</div>
                  </div>
                  <Badge variant="outline">projeto</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Ledger */}
        <Card className="p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><Sparkles className="h-4 w-4" />Movimentações de créditos</div>
          {u.ledger.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">Sem movimentações</div>
          ) : (
            <div className="max-h-80 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Quando</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead className="text-right">Δ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {u.ledger.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="text-xs whitespace-nowrap">{new Date(l.created_at).toLocaleString("pt-BR")}</TableCell>
                      <TableCell className="text-xs">{l.description || l.kind}</TableCell>
                      <TableCell className={`text-right tabular-nums ${l.delta < 0 ? "text-destructive" : "text-success"}`}>{l.delta > 0 ? `+${l.delta}` : l.delta}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      </div>

      {/* Admin actions history */}
      <Card className="p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><History className="h-4 w-4" />Histórico de ações administrativas</div>
        {u.actions.length === 0 ? (
          <div className="py-6 text-center text-sm text-muted-foreground">Nenhuma ação registrada</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Quando</TableHead>
                <TableHead>Ação</TableHead>
                <TableHead className="text-right">Δ Diário</TableHead>
                <TableHead className="text-right">Δ Bônus</TableHead>
                <TableHead>Motivo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {u.actions.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="text-xs whitespace-nowrap">{new Date(a.created_at).toLocaleString("pt-BR")}</TableCell>
                  <TableCell><Badge variant="outline">{a.action}</Badge></TableCell>
                  <TableCell className="text-right tabular-nums">{a.daily_delta ?? 0}</TableCell>
                  <TableCell className="text-right tabular-nums">{a.bonus_delta ?? 0}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{a.reason ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}

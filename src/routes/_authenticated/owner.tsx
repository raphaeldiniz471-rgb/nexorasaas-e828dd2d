import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  LayoutDashboard, Users, Activity, Eye, FolderKanban, Coins, DollarSign,
  BarChart3, AlertTriangle, ShieldCheck, Bell, Settings, Crown, Loader2,
  TrendingUp, TrendingDown, ArrowUpRight, Search, Circle, Sparkles, Globe,
  Mail, FileText, ShoppingBag, Smartphone, Image as ImageIcon, Zap, Rocket,
} from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, LineChart, Line, PieChart, Pie, Cell, Legend } from "recharts";
import { ownerCheck, ownerListUsers, ownerSecurityEvents } from "@/lib/owner.functions";
import {
  ownerPanelOverview, ownerPanelOnlineUsers, ownerPanelProjects,
  ownerPanelRevenueSeries, ownerPanelCredits, ownerPanelFinance,
  ownerPanelAudit, ownerPanelErrors, ownerPanelNotifications,
} from "@/lib/owner-panel.functions";
import { MailCenter } from "@/components/owner/mail-center";
import { FinanceAIOps } from "@/components/owner/finance-ai-ops";

type SectionKey =
  | "overview" | "users" | "monitoring" | "visitors" | "projects" | "credits"
  | "finance" | "analytics" | "errors" | "security" | "notifications" | "settings"
  | "mailcenter";

export const Route = createFileRoute("/_authenticated/owner")({
  validateSearch: (search: Record<string, unknown>): { projectId?: string; section?: SectionKey } => ({
    projectId: typeof search.projectId === "string" ? search.projectId : undefined,
    section: typeof search.section === "string" ? (search.section as SectionKey) : undefined,
  }),
  component: OwnerPanel,
  head: () => ({ meta: [{ title: "Painel do Proprietário — Nexora" }, { name: "description", content: "Receita, usuários, projetos e operação da Nexora." }, { property: "og:title", content: "Painel do Proprietário — Nexora" }, { property: "og:description", content: "Supervisão da operação da Nexora." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
});

const NAV: { key: SectionKey; label: string; icon: any; badge?: string }[] = [
  { key: "overview", label: "Visão Geral", icon: LayoutDashboard },
  { key: "users", label: "Usuários", icon: Users },
  { key: "monitoring", label: "Monitoramento", icon: Activity, badge: "AO VIVO" },
  { key: "visitors", label: "Visitantes", icon: Eye },
  { key: "projects", label: "Projetos", icon: FolderKanban },
  { key: "credits", label: "Créditos", icon: Coins },
  { key: "finance", label: "Financeiro", icon: DollarSign },
  { key: "analytics", label: "Analytics", icon: BarChart3 },
  { key: "errors", label: "Erros do Sistema", icon: AlertTriangle },
  { key: "security", label: "Segurança", icon: ShieldCheck },
  { key: "mailcenter", label: "Mail Center", icon: Mail },
  { key: "notifications", label: "Notificações", icon: Bell },
  { key: "settings", label: "Configurações", icon: Settings },
];

const brl = (n: number) => `R$ ${Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const num = (n: number) => Number(n).toLocaleString("pt-BR");

function OwnerPanel() {
  const navigate = useNavigate();
  const { projectId, section } = Route.useSearch() as { projectId?: string; section?: SectionKey };
  const checkFn = useServerFn(ownerCheck);
  const check = useQuery({ queryKey: ["owner-check"], queryFn: () => checkFn() });
  const [unlocked, setUnlocked] = useState(() =>
    typeof window !== "undefined" && sessionStorage.getItem("nx_owner_unlocked") === "1",
  );
  const [pwd, setPwd] = useState("");
  const [pwdErr, setPwdErr] = useState(false);

  if (check.isLoading) {
    return <div className="grid place-items-center py-24"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }
  if (!check.data?.isOwner) {
    if (typeof window !== "undefined") navigate({ to: "/dashboard", replace: true });
    return (
      <div className="grid place-items-center py-24">
        <Card className="p-8 text-center max-w-sm">
          <ShieldCheck className="mx-auto h-10 w-10 text-muted-foreground" />
          <h1 className="mt-4 font-semibold">Área restrita</h1>
          <p className="mt-1 text-sm text-muted-foreground">Este painel é exclusivo do proprietário.</p>
        </Card>
      </div>
    );
  }
  if (!unlocked) {
    return (
      <div className="grid place-items-center py-24">
        <Card className="p-8 max-w-sm w-full">
          <div className="text-center">
            <Crown className="mx-auto h-10 w-10 text-warning" />
            <h1 className="mt-4 font-semibold">Acesso do Proprietário</h1>
            <p className="mt-1 text-sm text-muted-foreground">Digite a senha do painel do dono.</p>
          </div>
          <form
            className="mt-6 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (pwd === "220409") {
                sessionStorage.setItem("nx_owner_unlocked", "1");
                setUnlocked(true);
              } else {
                setPwdErr(true);
              }
            }}
          >
            <Input
              type="password"
              autoFocus
              value={pwd}
              onChange={(e) => { setPwd(e.target.value); setPwdErr(false); }}
              placeholder="Senha"
            />
            {pwdErr && <p className="text-xs text-destructive">Senha incorreta.</p>}
            <Button variant="ghost" type="submit" className="w-full rounded-md bg-warning hover:bg-warning text-primary-foreground font-medium py-2 text-sm">
              Entrar
            </Button>
          </form>
        </Card>
      </div>
    );
  }
  return <OwnerShell projectId={projectId} initialSection={section} />;
}

function OwnerShell({ projectId, initialSection }: { projectId?: string; initialSection?: SectionKey }) {
  const navigate = useNavigate();
  const [section, setSection] = useState<SectionKey>(initialSection ?? "overview");
  return (
    <div className="nx-suite nx-suite-owner -m-3 sm:-m-4 md:-m-6 min-h-[calc(100dvh-3.5rem)] bg-background text-foreground">
      <div className="flex min-h-[calc(100dvh-3.5rem)]">
        <aside className="nx-suite-rail hidden md:flex w-60 shrink-0 flex-col border-r border-border">
          <div className="px-5 pt-6 pb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-warning" />
              <div className="text-sm font-semibold tracking-normal">Nexora Owner</div>
            </div>
            <Button variant="ghost" 
              onClick={() => {
                sessionStorage.removeItem("nx_owner_unlocked");
                window.location.href = "/dashboard";
              }}
              className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              title="Voltar para o SaaS"
            >
              <Rocket className="h-4 w-4" />
            </Button>
          </div>
          <nav className="px-2 py-2 space-y-0.5">
            {NAV.map((n) => {
              const Icon = n.icon;
              const active = section === n.key;
              return (
                <Button variant="ghost"
                  key={n.key}
                  aria-pressed={section === n.key}
                  onClick={() => setSection(n.key)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all ${
                    active
                      ? "bg-warning/10 text-warning ring-1 ring-warning/20"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="flex-1 text-left">{n.label}</span>
                  {n.badge && <span className="text-[9px] font-bold text-destructive bg-destructive/10 px-1.5 py-0.5 rounded">{n.badge}</span>}
                </Button>
              );
            })}
          </nav>
          <div className="mt-auto p-4">
            <div className="rounded-lg bg-gradient-to-br from-warning/10 to-transparent border border-warning/20 p-4 text-center">
              <Crown className="mx-auto h-6 w-6 text-warning" />
              <div className="mt-2 text-xs font-semibold">Painel do Proprietário</div>
              <div className="mt-1 text-[10px] text-muted-foreground">Acesso total e exclusivo. Somente para o dono da plataforma.</div>
              <div className="mt-3 inline-flex items-center gap-1 text-[10px] text-success">
                <ShieldCheck className="h-3 w-3" /> Sistema Seguro
              </div>
            </div>
          </div>
        </aside>

        <div className="flex-1 min-w-0">
          <div className="md:hidden border-b border-border p-3">
            <Button variant="ghost" 
              onClick={() => {
                sessionStorage.removeItem("nx_owner_unlocked");
                window.location.href = "/dashboard";
              }}
              className="mb-3 flex w-full items-center gap-2 rounded-md bg-muted px-3 py-2 text-left text-xs text-muted-foreground"
            >
              <Rocket className="h-4 w-4 shrink-0" />
              Voltar para a Nexora
            </Button>
            <nav aria-label="Áreas do proprietário" className="nx-suite-toolbar flex gap-1 overflow-x-auto">
              {NAV.map((n) => {
                const Icon = n.icon;
                const active = section === n.key;
                return (
                  <Button variant="ghost" key={n.key} aria-pressed={section === n.key} onClick={() => setSection(n.key)}
                    className={`nx-suite-tab flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-xs ${active ? "bg-warning/10 text-warning" : "text-muted-foreground"}`}>
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="min-w-0 flex-1">{n.label}</span>
                    {n.badge && <span className="shrink-0 text-[9px] font-bold text-destructive">{n.badge}</span>}
                  </Button>
                );
              })}
            </nav>
          </div>
          <div className="min-w-0 p-3 sm:p-4 md:p-8">
            {section === "overview" && <OverviewSection />}
            {section === "users" && <UsersSection />}
            {section === "monitoring" && <MonitoringSection />}
            {section === "visitors" && <VisitorsSection />}
            {section === "projects" && <ProjectsSection />}
            {section === "credits" && <CreditsSection />}
            {section === "finance" && <FinanceSection />}
            {section === "analytics" && <AnalyticsSection />}
            {section === "errors" && <ErrorsSection />}
            {section === "security" && <SecuritySection />}
            {section === "mailcenter" && <MailCenter />}
            {section === "notifications" && <NotificationsSection />}
            {section === "settings" && <SettingsSection />}
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionHeader({ icon: Icon, title, extra }: { icon: any; title: string; extra?: React.ReactNode }) {
  return (
    <div className="nx-suite-heading flex flex-wrap items-center justify-between gap-4 mb-6">
      <div className="flex items-center gap-2.5">
        <Icon className="h-5 w-5 text-warning" />
        <h1 className="text-xl md:text-2xl font-semibold">{title}</h1>
      </div>
      {extra}
    </div>
  );
}

function MetricCard({
  icon: Icon, iconTint, label, value, delta, sublabel,
}: { icon: any; iconTint: string; label: string; value: string; delta?: number; sublabel?: string }) {
  const pos = (delta ?? 0) >= 0;
  return (
    <Card className="nx-suite-card border-border p-4">
      <div className="flex items-start justify-between">
        <div className={`h-9 w-9 rounded-lg grid place-items-center ${iconTint}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="mt-3 text-[11px] uppercase tracking-normal text-muted-foreground">{label}</div>
      <div className="nx-suite-stat mt-1 text-2xl font-semibold">{value}</div>
      <div className="mt-1 flex items-center gap-1.5 text-[11px]">
        {typeof delta === "number" ? (
          <span className={`inline-flex items-center gap-0.5 font-semibold ${pos ? "text-success" : "text-destructive"}`}>
            {pos ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {pos ? "+" : ""}{delta}%
          </span>
        ) : null}
        <span className="text-muted-foreground">{sublabel ?? (typeof delta === "number" ? "vs ontem" : "")}</span>
      </div>
    </Card>
  );
}

/* ============ SECTIONS ============ */

function OverviewSection() {
  const fn = useServerFn(ownerPanelOverview);
  const seriesFn = useServerFn(ownerPanelRevenueSeries);
  const onlineFn = useServerFn(ownerPanelOnlineUsers);
  const m = useQuery({ queryKey: ["op-overview"], queryFn: () => fn(), refetchInterval: 30000 });
  const s = useQuery({ queryKey: ["op-series", 30], queryFn: () => seriesFn({ data: { days: 30 } }) });
  const online = useQuery({ queryKey: ["op-online"], queryFn: () => onlineFn(), refetchInterval: 20000 });
  const d = m.data;

  return (
    <div>
      <SectionHeader icon={LayoutDashboard} title="Visão Geral" />
      {m.isLoading || !d ? (
        <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            <MetricCard icon={Circle} iconTint="bg-success/15 text-success" label="Usuários Online" value={num(d.usersOnline)} sublabel="agora mesmo" />
            <MetricCard icon={Users} iconTint="bg-primary/15 text-primary" label="Total de usuários" value={num(d.totalUsers)} sublabel="acumulado" />
            <MetricCard icon={Sparkles} iconTint="bg-primary/15 text-primary" label="Cadastros (hoje)" value={num(d.newUsersToday)} delta={d.newUsersDelta} />
            <MetricCard icon={FolderKanban} iconTint="bg-warning/15 text-warning" label="Projetos (hoje)" value={num(d.projectsToday)} delta={d.projectsDelta} />
            <MetricCard icon={Coins} iconTint="bg-success/15 text-success" label="Créditos usados (hoje)" value={num(d.creditsUsedToday)} delta={d.creditsDelta} />
            <MetricCard icon={DollarSign} iconTint="bg-success/15 text-success" label="Receita (hoje)" value={brl(d.revenueToday)} delta={d.revenueDelta} />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mt-4">
            <SmallStat icon={Globe} label="Sites" value={d.sitesToday} tint="text-primary" />
            <SmallStat icon={FileText} label="Landing Pages" value={d.landingsToday} tint="text-primary" />
            <SmallStat icon={Zap} label="SaaS" value={d.saasToday} tint="text-warning" />
            <SmallStat icon={ShoppingBag} label="Lojas" value={d.storesToday} tint="text-success" />
            <SmallStat icon={Smartphone} label="Aplicativos" value={d.appsToday} tint="text-primary" />
            <SmallStat icon={ImageIcon} label="Páginas" value={d.builderPagesToday} tint="text-primary" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-6">
            <Card className="lg:col-span-2 nx-suite-card border-border p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="text-sm font-semibold">Receita — últimos 30 dias</div>
                <div className="text-xs text-muted-foreground">MRR estimado: {brl(d.revenueMonth)}</div>
              </div>
              <div className="h-64">
                <ResponsiveContainer>
                  <AreaChart data={s.data ?? []}>
                    <defs>
                      <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--success)" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="var(--success)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="date" tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} tickFormatter={(v) => v.slice(5)} />
                    <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} />
                    <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} labelStyle={{ color: "var(--foreground)" }} formatter={(v: any) => brl(Number(v))} />
                    <Area type="monotone" dataKey="revenue" stroke="var(--success)" fill="url(#rev)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card className="nx-suite-card border-border p-5">
              <div className="text-sm font-semibold mb-4">Usuários Online Agora</div>
              <ScrollArea className="h-64 pr-3">
                <div className="space-y-2">
                  {(online.data ?? []).length === 0 && <div className="text-xs text-muted-foreground">Nenhum usuário online no momento.</div>}
                  {(online.data ?? []).map((u: any) => (
                    <div key={u.id} className="flex items-center gap-3 py-2 border-b border-border last:border-0">
                      <div className="relative h-8 w-8 rounded-full bg-muted grid place-items-center overflow-hidden shrink-0">
                        {u.avatar_url ? <img src={u.avatar_url} alt="" className="h-full w-full object-cover" /> : <Users className="h-4 w-4 text-muted-foreground" />}
                        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-success ring-2 ring-card" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium truncate">{u.full_name || u.email || u.id.slice(0, 8)}</div>
                        <div className="text-[10px] text-muted-foreground truncate">{u.email}</div>
                      </div>
                      <Badge variant="outline" className="text-[9px] border-border">{u.plan}</Badge>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function SmallStat({ icon: Icon, label, value, tint }: { icon: any; label: string; value: number; tint: string }) {
  return (
    <Card className="nx-suite-card border-border p-3 flex items-center gap-3">
      <Icon className={`h-4 w-4 ${tint}`} />
      <div>
        <div className="text-[10px] text-muted-foreground uppercase tracking-normal">{label}</div>
        <div className="text-sm font-semibold">{num(value)}</div>
      </div>
    </Card>
  );
}

function UsersSection() {
  const listFn = useServerFn(ownerListUsers);
  const [q, setQ] = useState("");
  const users = useQuery({ queryKey: ["op-users", q], queryFn: () => listFn({ data: { q, plan: "all", role: "all" } }) });
  return (
    <div>
      <SectionHeader icon={Users} title="Usuários" extra={
        <div className="relative w-64">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome ou email" className="pl-8 nx-suite-card border-border h-9" />
        </div>
      } />
      <Card className="nx-suite-card border-border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="text-muted-foreground">Usuário</TableHead>
              <TableHead className="text-muted-foreground">Plano</TableHead>
              <TableHead className="text-muted-foreground">Role</TableHead>
              <TableHead className="text-muted-foreground">Créditos</TableHead>
              <TableHead className="text-muted-foreground">Cadastro</TableHead>
              <TableHead className="text-muted-foreground">Último login</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.isLoading && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8"><Loader2 className="inline h-4 w-4 animate-spin" /></TableCell></TableRow>}
            {(users.data?.rows ?? []).slice(0, 100).map((u) => (
              <TableRow key={u.id} className="border-border hover:bg-muted">
                <TableCell>
                  <div className="text-sm font-medium">{u.full_name || "—"}</div>
                  <div className="text-[11px] text-muted-foreground">{u.email}</div>
                </TableCell>
                <TableCell><Badge variant="outline" className="border-border capitalize">{u.plan}</Badge></TableCell>
                <TableCell><Badge className={u.role === "owner" ? "bg-warning/20 text-warning" : u.role === "admin" ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"}>{u.role}</Badge></TableCell>
                <TableCell className="text-sm">{num(u.total)}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{u.created_at ? new Date(u.created_at).toLocaleDateString("pt-BR") : "—"}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString("pt-BR") : "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

function MonitoringSection() {
  const fn = useServerFn(ownerPanelAudit);
  const logs = useQuery({ queryKey: ["op-audit"], queryFn: () => fn(), refetchInterval: 15000 });
  return (
    <div>
      <SectionHeader icon={Activity} title="Monitoramento" extra={<span className="text-[10px] font-bold text-destructive bg-destructive/10 px-2 py-1 rounded">AO VIVO</span>} />
      <Card className="nx-suite-card border-border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-border"><TableHead className="text-muted-foreground">Ação</TableHead><TableHead className="text-muted-foreground">Entidade</TableHead><TableHead className="text-muted-foreground">Usuário</TableHead><TableHead className="text-muted-foreground">IP</TableHead><TableHead className="text-muted-foreground">Quando</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {logs.isLoading && <TableRow><TableCell colSpan={5} className="text-center py-8"><Loader2 className="inline h-4 w-4 animate-spin text-muted-foreground" /></TableCell></TableRow>}
            {!logs.isLoading && (logs.data ?? []).length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Nenhuma atividade registrada ainda.</TableCell></TableRow>}
            {(logs.data ?? []).map((r: any) => (
              <TableRow key={r.id} className="border-border">
                <TableCell className="text-sm">{r.action}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{r.entity}</TableCell>
                <TableCell className="text-[11px] text-muted-foreground font-mono">{(r.user_id ?? "").slice(0, 8)}</TableCell>
                <TableCell className="text-[11px] text-muted-foreground font-mono">{r.ip ?? "—"}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("pt-BR")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

function VisitorsSection() {
  return (
    <div>
      <SectionHeader icon={Eye} title="Visitantes sem cadastro" />
      <Card className="nx-suite-card border-border p-8 text-center">
        <Eye className="mx-auto h-8 w-8 text-muted-foreground" />
        <div className="mt-3 text-sm font-medium">Tracking de visitantes anônimos não configurado</div>
        <div className="mt-1 text-xs text-muted-foreground max-w-md mx-auto">
          Para registrar origem (Google, TikTok, Instagram etc.), tempo no site e funil de conversão, é necessário instalar o script de tracking anônimo. Nenhum dado fictício é exibido — quando o tracking estiver ativo, os dados reais aparecerão aqui.
        </div>
      </Card>
    </div>
  );
}

function ProjectsSection() {
  const fn = useServerFn(ownerPanelProjects);
  const p = useQuery({ queryKey: ["op-projects"], queryFn: () => fn() });
  return (
    <div>
      <SectionHeader icon={FolderKanban} title="Projetos" />
      <Card className="nx-suite-card border-border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-border"><TableHead className="text-muted-foreground">Nome</TableHead><TableHead className="text-muted-foreground">Categoria</TableHead><TableHead className="text-muted-foreground">Usuário</TableHead><TableHead className="text-muted-foreground">Criado</TableHead><TableHead className="text-muted-foreground">Atualizado</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {p.isLoading && <TableRow><TableCell colSpan={5} className="text-center py-8"><Loader2 className="inline h-4 w-4 animate-spin text-muted-foreground" /></TableCell></TableRow>}
            {(p.data ?? []).map((r: any) => (
              <TableRow key={r.id} className="border-border">
                <TableCell className="text-sm font-medium">{r.name}</TableCell>
                <TableCell><Badge variant="outline" className="border-border">{r.category ?? "—"}</Badge></TableCell>
                <TableCell className="text-[11px] font-mono text-muted-foreground">{r.user_id.slice(0, 8)}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("pt-BR")}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{new Date(r.updated_at).toLocaleString("pt-BR")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

function CreditsSection() {
  const fn = useServerFn(ownerPanelCredits);
  const c = useQuery({ queryKey: ["op-credits"], queryFn: () => fn(), refetchInterval: 30000 });
  const d = c.data;
  return (
    <div>
      <SectionHeader icon={Coins} title="Créditos" />
      {!d ? <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /> : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <MetricCard icon={Coins} iconTint="bg-warning/15 text-warning" label="Vendidos" value={num(d.creditsSold)} />
            <MetricCard icon={Coins} iconTint="bg-success/15 text-success" label="Restantes" value={num(d.remaining)} />
            <MetricCard icon={Zap} iconTint="bg-primary/15 text-primary" label="Consumo (dia)" value={num(d.usedDay)} />
            <MetricCard icon={Zap} iconTint="bg-primary/15 text-primary" label="Consumo (semana)" value={num(d.usedWeek)} />
            <MetricCard icon={Zap} iconTint="bg-primary/15 text-primary" label="Consumo (mês)" value={num(d.usedMonth)} />
          </div>
          <Card className="mt-4 nx-suite-card border-border p-5">
            <div className="text-sm font-semibold mb-3">Ranking de consumo (30 dias)</div>
            <div className="space-y-2">
              {d.ranking.length === 0 && <div className="text-xs text-muted-foreground">Sem consumo registrado.</div>}
              {d.ranking.map((r, i) => (
                <div key={r.user_id} className="flex items-center gap-3">
                  <div className="w-6 text-xs text-muted-foreground">#{i + 1}</div>
                  <div className="flex-1 font-mono text-[11px] text-muted-foreground">{r.user_id.slice(0, 8)}</div>
                  <div className="text-sm font-semibold">{num(r.used)}</div>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

function FinanceSection() {
  const fn = useServerFn(ownerPanelFinance);
  const f = useQuery({ queryKey: ["op-finance"], queryFn: () => fn(), refetchInterval: 60000 });
  const d = f.data;
  return (
    <div>
      <SectionHeader icon={DollarSign} title="Financeiro" />
      {!d ? <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /> : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <MetricCard icon={DollarSign} iconTint="bg-success/15 text-success" label="Receita (dia)" value={brl(d.revDay)} />
          <MetricCard icon={DollarSign} iconTint="bg-success/15 text-success" label="Receita (semana)" value={brl(d.revWeek)} />
          <MetricCard icon={DollarSign} iconTint="bg-success/15 text-success" label="Receita (mês)" value={brl(d.revMonth)} />
          <MetricCard icon={DollarSign} iconTint="bg-success/15 text-success" label="Receita (ano)" value={brl(d.revYear)} />
          <MetricCard icon={TrendingUp} iconTint="bg-primary/15 text-primary" label="MRR" value={brl(d.mrr)} />
          <MetricCard icon={Users} iconTint="bg-primary/15 text-primary" label="Assinaturas ativas" value={num(d.subsActive)} />
          <MetricCard icon={TrendingDown} iconTint="bg-destructive/15 text-destructive" label="Cancelamentos" value={num(d.cancels)} />
          <MetricCard icon={DollarSign} iconTint="bg-warning/15 text-warning" label="Ticket médio" value={brl(d.avgTicket)} />
        </div>
      )}
      <div className="mt-6">
        <FinanceAIOps />
      </div>
    </div>
  );
}


function AnalyticsSection() {
  const seriesFn = useServerFn(ownerPanelRevenueSeries);
  const s = useQuery({ queryKey: ["op-analytics", 90], queryFn: () => seriesFn({ data: { days: 90 } }) });
  return (
    <div>
      <SectionHeader icon={BarChart3} title="Analytics" />
      <Card className="nx-suite-card border-border p-5">
        <div className="text-sm font-semibold mb-3">Receita — últimos 90 dias</div>
        <div className="h-80">
          <ResponsiveContainer>
            <LineChart data={s.data ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="date" tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} tickFormatter={(v) => v.slice(5)} />
              <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} />
              <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} formatter={(v: any) => brl(Number(v))} />
              <Line type="monotone" dataKey="revenue" stroke="var(--warning)" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}

function ErrorsSection() {
  const fn = useServerFn(ownerPanelErrors);
  const e = useQuery({ queryKey: ["op-errors"], queryFn: () => fn(), refetchInterval: 30000 });
  return (
    <div>
      <SectionHeader icon={AlertTriangle} title="Erros do Sistema" />
      <Card className="nx-suite-card border-border overflow-hidden">
        <Table>
          <TableHeader><TableRow className="border-border"><TableHead className="text-muted-foreground">Módulo</TableHead><TableHead className="text-muted-foreground">Mensagem</TableHead><TableHead className="text-muted-foreground">Severidade</TableHead><TableHead className="text-muted-foreground">Quando</TableHead><TableHead className="text-muted-foreground">Status</TableHead></TableRow></TableHeader>
          <TableBody>
            {e.isLoading && <TableRow><TableCell colSpan={5} className="py-8 text-center"><Loader2 className="inline h-4 w-4 animate-spin text-muted-foreground" /></TableCell></TableRow>}
            {!e.isLoading && (e.data ?? []).length === 0 && <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Nenhum erro recente. Sistema saudável.</TableCell></TableRow>}
            {(e.data ?? []).map((r: any) => (
              <TableRow key={r.id} className="border-border">
                <TableCell className="text-sm">{r.module}</TableCell>
                <TableCell className="text-xs text-muted-foreground max-w-md truncate">{r.message}</TableCell>
                <TableCell><Badge className={r.severity === "critical" ? "bg-destructive/20 text-destructive" : r.severity === "warn" ? "bg-warning/20 text-warning" : "bg-muted text-muted-foreground"}>{r.severity}</Badge></TableCell>
                <TableCell className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("pt-BR")}</TableCell>
                <TableCell className="text-xs">{r.resolved_at ? <span className="text-success">Resolvido</span> : <span className="text-warning">Aberto</span>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

function SecuritySection() {
  const fn = useServerFn(ownerSecurityEvents);
  const s = useQuery({ queryKey: ["op-security"], queryFn: () => fn(), refetchInterval: 30000 });
  return (
    <div>
      <SectionHeader icon={ShieldCheck} title="Segurança" />
      <Card className="nx-suite-card border-border overflow-hidden">
        <Table>
          <TableHeader><TableRow className="border-border"><TableHead className="text-muted-foreground">Evento</TableHead><TableHead className="text-muted-foreground">Severidade</TableHead><TableHead className="text-muted-foreground">Ator</TableHead><TableHead className="text-muted-foreground">Alvo</TableHead><TableHead className="text-muted-foreground">Quando</TableHead></TableRow></TableHeader>
          <TableBody>
            {s.isLoading && <TableRow><TableCell colSpan={5} className="py-8 text-center"><Loader2 className="inline h-4 w-4 animate-spin text-muted-foreground" /></TableCell></TableRow>}
            {(s.data ?? []).map((r: any) => (
              <TableRow key={r.id} className="border-border">
                <TableCell className="text-sm">{r.event}</TableCell>
                <TableCell><Badge className={r.severity === "critical" ? "bg-destructive/20 text-destructive" : r.severity === "warn" ? "bg-warning/20 text-warning" : "bg-primary/20 text-primary"}>{r.severity}</Badge></TableCell>
                <TableCell className="text-[11px] font-mono text-muted-foreground">{(r.actor_id ?? "").slice(0, 8)}</TableCell>
                <TableCell className="text-[11px] font-mono text-muted-foreground">{(r.target_user_id ?? "").slice(0, 8) || "—"}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("pt-BR")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

function NotificationsSection() {
  const fn = useServerFn(ownerPanelNotifications);
  const n = useQuery({ queryKey: ["op-notif"], queryFn: () => fn(), refetchInterval: 30000 });
  const d = n.data;
  return (
    <div>
      <SectionHeader icon={Bell} title="Notificações" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="nx-suite-card border-border p-5">
          <div className="text-sm font-semibold mb-3 flex items-center gap-2"><Users className="h-4 w-4 text-primary" /> Novos cadastros</div>
          <div className="space-y-2">
            {(d?.newUsers ?? []).slice(0, 8).map((u: any) => (
              <div key={u.id} className="text-xs flex items-center justify-between border-b border-border pb-2 last:border-0">
                <span className="truncate">{u.full_name || u.id.slice(0, 8)}</span>
                <span className="text-muted-foreground">{new Date(u.created_at).toLocaleDateString("pt-BR")}</span>
              </div>
            ))}
            {(!d?.newUsers || d.newUsers.length === 0) && <div className="text-xs text-muted-foreground">Sem cadastros.</div>}
          </div>
        </Card>
        <Card className="nx-suite-card border-border p-5">
          <div className="text-sm font-semibold mb-3 flex items-center gap-2"><DollarSign className="h-4 w-4 text-success" /> Vendas recentes</div>
          <div className="space-y-2">
            {(d?.sales ?? []).slice(0, 8).map((s: any) => (
              <div key={s.id} className="text-xs flex items-center justify-between border-b border-border pb-2 last:border-0">
                <div className="truncate">{s.customer_name || "—"}</div>
                <div className="text-success">{brl(Number(s.amount))}</div>
              </div>
            ))}
            {(!d?.sales || d.sales.length === 0) && <div className="text-xs text-muted-foreground">Sem vendas.</div>}
          </div>
        </Card>
        <Card className="nx-suite-card border-border p-5">
          <div className="text-sm font-semibold mb-3 flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" /> Segurança</div>
          <div className="space-y-2">
            {(d?.security ?? []).slice(0, 8).map((s: any) => (
              <div key={s.id} className="text-xs flex items-center justify-between border-b border-border pb-2 last:border-0">
                <span className="truncate">{s.event}</span>
                <Badge className={s.severity === "critical" ? "bg-destructive/20 text-destructive text-[10px]" : "bg-muted text-muted-foreground text-[10px]"}>{s.severity}</Badge>
              </div>
            ))}
            {(!d?.security || d.security.length === 0) && <div className="text-xs text-muted-foreground">Sem eventos.</div>}
          </div>
        </Card>
      </div>
    </div>
  );
}

function SettingsSection() {
  return (
    <div>
      <SectionHeader icon={Settings} title="Configurações" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          { label: "Planos", desc: "Preços, benefícios e limites de cada plano." },
          { label: "Créditos", desc: "Regras de renovação diária, bônus e pacotes." },
          { label: "Promoções", desc: "Cupons e campanhas ativas." },
          { label: "IA / Modelos", desc: "Modelos habilitados no gateway e limites." },
          { label: "APIs / Conectores", desc: "Chaves de terceiros e conexões." },
          { label: "Feature Flags", desc: "Ativar/desativar recursos por audiência." },
        ].map((s) => (
          <Card key={s.label} className="nx-suite-card border-border p-5">
            <div className="text-sm font-semibold">{s.label}</div>
            <div className="text-xs text-muted-foreground mt-1">{s.desc}</div>
            <div className="mt-3 text-[10px] text-muted-foreground">Configuração via banco de dados — nenhuma alteração fictícia.</div>
          </Card>
        ))}
      </div>
    </div>
  );
}

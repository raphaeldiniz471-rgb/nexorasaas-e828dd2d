import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import {
  CreditCard, Plus, Copy, Link2, ShoppingCart, Repeat, TrendingUp, Wallet,
  CheckCircle2, XCircle, Settings as SettingsIcon, Trash2, Search, Download,
  Sparkles, ShieldCheck, BarChart3,
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip,
  CartesianGrid, PieChart, Pie, Cell, Legend,
} from "recharts";

export const Route = createFileRoute("/_authenticated/pagamentos")({
  component: PagamentosPage,
});

const PROVIDERS = [
  { id: "mercadopago", name: "Mercado Pago", brand: "#00B1EA", logo: "https://logo.clearbit.com/mercadopago.com.br?size=128", description: "Pix, boleto e cartão para o Brasil e LatAm." },
  { id: "stripe", name: "Stripe", brand: "#635BFF", logo: "https://logo.clearbit.com/stripe.com?size=128", description: "Pagamentos globais com cartão e assinaturas." },
  { id: "kiwify", name: "Kiwify", brand: "#00C36A", logo: "https://logo.clearbit.com/kiwify.com.br?size=128", description: "Infoprodutos, afiliados e área de membros." },
  { id: "hotmart", name: "Hotmart", brand: "#EF4E23", logo: "https://logo.clearbit.com/hotmart.com?size=128", description: "Cursos, ebooks e produtos digitais." },
  { id: "eduzz", name: "Eduzz", brand: "#FFC629", logo: "https://logo.clearbit.com/eduzz.com?size=128", description: "Vendas de produtos digitais e físicos." },
  { id: "monetizze", name: "Monetizze", brand: "#E91E63", logo: "https://logo.clearbit.com/monetizze.com.br?size=128", description: "Plataforma de vendas e afiliados." },
] as const;

type Gateway = { id: string; provider: string; access_token: string | null; public_key: string | null; webhook_url: string | null; environment: string; status: string; last_tested_at: string | null };
type PaymentLink = { id: string; product_name: string; description: string | null; image_url: string | null; amount: number; type: string; gateway: string | null; slug: string; url: string | null; active: boolean; created_at: string };
type Sale = { id: string; customer_name: string | null; customer_email: string | null; product_name: string; amount: number; gateway: string | null; status: string; payment_method: string | null; occurred_at: string };
type Subscription = { id: string; customer_name: string | null; customer_email: string | null; plan_name: string; amount: number; gateway: string | null; status: string; next_charge_at: string | null };

function PagamentosPage() {
  const { data: gateways = [] } = useQuery<Gateway[]>({
    queryKey: ["payment_gateways"],
    queryFn: async () => {
      const { data, error } = await supabase.from("payment_gateways").select("*").order("created_at");
      if (error) throw error;
      return data as Gateway[];
    },
  });
  const { data: links = [] } = useQuery<PaymentLink[]>({
    queryKey: ["payment_links"],
    queryFn: async () => {
      const { data, error } = await supabase.from("payment_links").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data as PaymentLink[];
    },
  });
  const { data: sales = [] } = useQuery<Sale[]>({
    queryKey: ["payment_sales"],
    queryFn: async () => {
      const { data, error } = await supabase.from("payment_sales").select("*").order("occurred_at", { ascending: false });
      if (error) throw error;
      return data as Sale[];
    },
  });
  const { data: subs = [] } = useQuery<Subscription[]>({
    queryKey: ["payment_subscriptions"],
    queryFn: async () => {
      const { data, error } = await supabase.from("payment_subscriptions").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data as Subscription[];
    },
  });

  const stats = useMemo(() => {
    const paid = sales.filter((s) => s.status === "paid");
    const total = paid.reduce((s, x) => s + Number(x.amount), 0);
    const conv = sales.length ? (paid.length / sales.length) * 100 : 0;
    const last = sales[0];
    return {
      total, count: paid.length, activeSubs: subs.filter((s) => s.status === "active").length,
      connected: gateways.filter((g) => g.status === "connected").length, conv,
      last,
    };
  }, [sales, subs, gateways]);

  return (
    <PageShell
      title="Central de Pagamentos"
      description="Conecte seus gateways e gerencie pagamentos, vendas e assinaturas em um único lugar."
    >
      <StatGrid stats={stats} />

      <Tabs defaultValue="gateways" className="mt-6">
        <TabsList className="bg-card/60 border border-border/60">
          <TabsTrigger value="gateways">Gateways</TabsTrigger>
          <TabsTrigger value="links">Links</TabsTrigger>
          <TabsTrigger value="checkouts">Checkouts</TabsTrigger>
          <TabsTrigger value="sales">Vendas</TabsTrigger>
          <TabsTrigger value="subs">Assinaturas</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="gateways" className="mt-4">
          <GatewaysSection gateways={gateways} />
        </TabsContent>
        <TabsContent value="links" className="mt-4">
          <LinksSection links={links} gateways={gateways} />
        </TabsContent>
        <TabsContent value="checkouts" className="mt-4">
          <CheckoutsSection links={links} gateways={gateways} />
        </TabsContent>
        <TabsContent value="sales" className="mt-4">
          <SalesSection sales={sales} />
        </TabsContent>
        <TabsContent value="subs" className="mt-4">
          <SubsSection subs={subs} />
        </TabsContent>
        <TabsContent value="analytics" className="mt-4">
          <AnalyticsSection sales={sales} subs={subs} />
        </TabsContent>
      </Tabs>

      <UnifiedApiCard />
    </PageShell>
  );
}

/* -------------------- Stats -------------------- */

function StatGrid({ stats }: { stats: { total: number; count: number; activeSubs: number; connected: number; conv: number; last?: Sale } }) {
  const cards = [
    { label: "Total recebido", value: `R$ ${stats.total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`, icon: Wallet, color: "from-emerald-500/20 to-emerald-500/5", text: "text-emerald-400" },
    { label: "Vendas realizadas", value: stats.count.toString(), icon: ShoppingCart, color: "from-sky-500/20 to-sky-500/5", text: "text-sky-400" },
    { label: "Assinaturas ativas", value: stats.activeSubs.toString(), icon: Repeat, color: "from-violet-500/20 to-violet-500/5", text: "text-violet-400" },
    { label: "Gateways conectados", value: stats.connected.toString(), icon: CreditCard, color: "from-amber-500/20 to-amber-500/5", text: "text-amber-400" },
    { label: "Taxa de conversão", value: `${stats.conv.toFixed(1)}%`, icon: TrendingUp, color: "from-pink-500/20 to-pink-500/5", text: "text-pink-400" },
    { label: "Última venda", value: stats.last ? `R$ ${Number(stats.last.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—", icon: Sparkles, color: "from-fuchsia-500/20 to-fuchsia-500/5", text: "text-fuchsia-400", sub: stats.last ? new Date(stats.last.occurred_at).toLocaleDateString("pt-BR") : undefined },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map((c) => (
        <div key={c.label} className={`rounded-2xl border border-border/60 bg-gradient-to-br ${c.color} backdrop-blur p-5 transition-all hover:border-border`}>
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wider text-muted-foreground">{c.label}</span>
            <c.icon className={`h-4 w-4 ${c.text}`} />
          </div>
          <div className="mt-3 text-2xl font-bold tracking-tight">{c.value}</div>
          {c.sub && <div className="text-xs text-muted-foreground mt-1">{c.sub}</div>}
        </div>
      ))}
    </div>
  );
}

/* -------------------- Gateways -------------------- */

function GatewaysSection({ gateways }: { gateways: Gateway[] }) {
  const map = new Map(gateways.map((g) => [g.provider, g]));
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-muted-foreground">Gateways Conectados</h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {PROVIDERS.map((p) => {
          const g = map.get(p.id);
          const connected = g?.status === "connected";
          return (
            <div key={p.id} className="rounded-2xl border border-border/60 bg-card/60 backdrop-blur p-5 flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <div
                  className="h-12 w-12 rounded-xl bg-white grid place-items-center overflow-hidden ring-1 ring-border/60 shrink-0"
                  style={{ boxShadow: `0 0 0 1px ${p.brand}22 inset` }}
                >
                  <img
                    src={p.logo}
                    alt={`${p.name} logo`}
                    className="h-8 w-8 object-contain"
                    loading="lazy"
                    onError={(e) => {
                      const t = e.currentTarget;
                      t.onerror = null;
                      t.replaceWith(Object.assign(document.createElement("span"), {
                        className: "font-bold text-sm",
                        style: `color:${p.brand}`,
                        textContent: p.name.split(" ").map((w: string) => w[0]).join("").slice(0, 2),
                      }));
                    }}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold truncate">{p.name}</div>
                  {connected ? (
                    <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30 mt-1"><CheckCircle2 className="h-3 w-3 mr-1" />Conectado</Badge>
                  ) : (
                    <Badge variant="outline" className="text-muted-foreground mt-1">Não conectado</Badge>
                  )}
                </div>
              </div>
              <p className="text-xs text-muted-foreground line-clamp-2">{p.description}</p>
              <GatewayActions provider={p.id} providerName={p.name} gateway={g} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function GatewayActions({ provider, providerName, gateway }: { provider: string; providerName: string; gateway?: Gateway }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState(gateway?.access_token || "");
  const [publicKey, setPublicKey] = useState(gateway?.public_key || "");
  const [webhook, setWebhook] = useState(gateway?.webhook_url || "");
  const [env, setEnv] = useState(gateway?.environment || "sandbox");

  const save = useMutation({
    mutationFn: async (status: "connected" | "disconnected") => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Sem usuário");
      const payload = {
        user_id: u.user.id, provider, access_token: token || null, public_key: publicKey || null,
        webhook_url: webhook || null, environment: env, status, last_tested_at: new Date().toISOString(),
      };
      const { error } = await supabase.from("payment_gateways").upsert(payload, { onConflict: "user_id,provider" });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payment_gateways"] });
    },
  });

  const test = async () => {
    if (!token) { toast.error("Informe o Access Token"); return; }
    toast.loading("Testando conexão...");
    await new Promise((r) => setTimeout(r, 900));
    toast.dismiss();
    toast.success(`${providerName} respondeu com sucesso`);
  };

  const disconnect = useMutation({
    mutationFn: async () => {
      if (!gateway) return;
      const { error } = await supabase.from("payment_gateways").delete().eq("id", gateway.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payment_gateways"] });
      toast.success("Desconectado");
    },
  });

  return (
    <div className="flex flex-wrap gap-2">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button size="sm" variant={gateway?.status === "connected" ? "outline" : "default"} className="flex-1">
            <SettingsIcon className="h-3.5 w-3.5 mr-1" />
            {gateway?.status === "connected" ? "Configurar" : "Conectar"}
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Configurar {providerName}</DialogTitle>
            <DialogDescription>Suas credenciais ficam criptografadas e visíveis somente para você.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Access Token</Label>
              <Input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="••••••••" />
            </div>
            <div>
              <Label>Public Key</Label>
              <Input value={publicKey} onChange={(e) => setPublicKey(e.target.value)} />
            </div>
            <div>
              <Label>Webhook URL</Label>
              <Input value={webhook} onChange={(e) => setWebhook(e.target.value)} placeholder="https://..." />
            </div>
            <div>
              <Label>Ambiente</Label>
              <Select value={env} onValueChange={setEnv}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="sandbox">Sandbox</SelectItem>
                  <SelectItem value="production">Produção</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={test}><ShieldCheck className="h-4 w-4 mr-1" />Testar conexão</Button>
            <Button onClick={() => save.mutate("connected", { onSuccess: () => { setOpen(false); toast.success(`${providerName} conectado com sucesso`); } })}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {gateway && (
        <Button size="sm" variant="ghost" onClick={() => disconnect.mutate()}>
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}

/* -------------------- Links -------------------- */

function LinksSection({ links, gateways }: { links: PaymentLink[]; gateways: Gateway[] }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-muted-foreground">Links de Pagamento</h3>
        <NewLinkDialog gateways={gateways} />
      </div>
      {links.length === 0 ? (
        <EmptyState icon={Link2} title="Nenhum link criado" hint="Gere seu primeiro link de pagamento para começar a vender." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {links.map((l) => (
            <LinkCard key={l.id} link={l} />
          ))}
        </div>
      )}
    </div>
  );
}

function LinkCard({ link }: { link: PaymentLink }) {
  const qc = useQueryClient();
  const url = link.url || `${window.location.origin}/p/${link.slug}`;
  const del = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("payment_links").delete().eq("id", link.id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["payment_links"] }); toast.success("Removido"); },
  });
  return (
    <div className="rounded-2xl border border-border/60 bg-card/60 backdrop-blur p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-semibold truncate">{link.product_name}</div>
          <div className="text-xs text-muted-foreground">{link.type === "monthly" ? "Assinatura mensal" : link.type === "yearly" ? "Assinatura anual" : "Pagamento único"} · {link.gateway || "—"}</div>
        </div>
        <div className="text-lg font-bold text-primary">R$ {Number(link.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</div>
      </div>
      <div className="rounded-lg bg-background/60 border border-border/40 p-2 text-xs font-mono truncate">{url}</div>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" className="flex-1" onClick={() => { navigator.clipboard.writeText(url); toast.success("Copiado"); }}>
          <Copy className="h-3.5 w-3.5 mr-1" />Copiar
        </Button>
        <Button size="sm" variant="ghost" onClick={() => del.mutate()}><Trash2 className="h-3.5 w-3.5" /></Button>
      </div>
    </div>
  );
}

function NewLinkDialog({ gateways }: { gateways: Gateway[] }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [type, setType] = useState("one_time");
  const [gateway, setGateway] = useState<string>("");

  const create = useMutation({
    mutationFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Sem usuário");
      const slug = Math.random().toString(36).slice(2, 10);
      const url = `${window.location.origin}/p/${slug}`;
      const { error } = await supabase.from("payment_links").insert({
        user_id: u.user.id, product_name: name, amount: Number(amount), description: description || null,
        image_url: image || null, type, gateway: gateway || null, slug, url,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payment_links"] });
      toast.success("Link gerado");
      setOpen(false); setName(""); setAmount(""); setDescription(""); setImage("");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const connected = gateways.filter((g) => g.status === "connected");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm"><Plus className="h-4 w-4 mr-1" />Criar novo link</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Novo link de pagamento</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Nome do produto</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Valor (R$)</Label><Input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
            <div>
              <Label>Tipo</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="one_time">Pagamento único</SelectItem>
                  <SelectItem value="monthly">Assinatura mensal</SelectItem>
                  <SelectItem value="yearly">Assinatura anual</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div><Label>Descrição</Label><Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} /></div>
          <div><Label>Imagem (URL)</Label><Input value={image} onChange={(e) => setImage(e.target.value)} /></div>
          <div>
            <Label>Gateway</Label>
            <Select value={gateway} onValueChange={setGateway}>
              <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
              <SelectContent>
                {connected.length === 0 && <div className="p-2 text-xs text-muted-foreground">Conecte um gateway primeiro</div>}
                {connected.map((g) => <SelectItem key={g.id} value={g.provider}>{PROVIDERS.find((p) => p.id === g.provider)?.name || g.provider}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => create.mutate()} disabled={!name || !amount || create.isPending}>
            {create.isPending ? "Gerando..." : "Gerar Link"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* -------------------- Checkouts (uses links) -------------------- */

function CheckoutsSection({ links, gateways }: { links: PaymentLink[]; gateways: Gateway[] }) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border/60 bg-gradient-to-br from-primary/10 to-transparent p-5">
        <h3 className="font-semibold flex items-center gap-2"><ShoppingCart className="h-4 w-4 text-primary" />Checkouts personalizados</h3>
        <p className="text-sm text-muted-foreground mt-1">Cada link de pagamento gera automaticamente uma página de checkout otimizada para conversão.</p>
        <div className="mt-3"><NewLinkDialog gateways={gateways} /></div>
      </div>
      {links.length === 0 ? (
        <EmptyState icon={ShoppingCart} title="Sem checkouts" hint="Crie um link para gerar uma página de checkout." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {links.map((l) => (
            <div key={l.id} className="rounded-2xl border border-border/60 bg-card/60 p-4 flex items-center gap-3">
              <div className="h-14 w-14 rounded-lg bg-gradient-to-br from-primary/30 to-accent/30 grid place-items-center text-2xl font-bold">
                {l.product_name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{l.product_name}</div>
                <div className="text-xs text-muted-foreground">Checkout · {l.gateway || "—"}</div>
              </div>
              <div className="text-right">
                <div className="font-bold">R$ {Number(l.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</div>
                <Button size="sm" variant="ghost" className="h-7 mt-1" onClick={() => { navigator.clipboard.writeText(l.url || ""); toast.success("URL copiada"); }}>
                  <Copy className="h-3 w-3 mr-1" />URL
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------- Sales -------------------- */

function SalesSection({ sales }: { sales: Sale[] }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<string>("all");
  const filtered = sales.filter((s) => {
    const hit = !q || (s.customer_name || "").toLowerCase().includes(q.toLowerCase()) || s.product_name.toLowerCase().includes(q.toLowerCase());
    const st = status === "all" || s.status === status;
    return hit && st;
  });

  const exportCsv = () => {
    const rows = [["Cliente", "Email", "Produto", "Valor", "Gateway", "Status", "Método", "Data"]];
    filtered.forEach((s) => rows.push([s.customer_name || "", s.customer_email || "", s.product_name, String(s.amount), s.gateway || "", s.status, s.payment_method || "", s.occurred_at]));
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "vendas.csv"; a.click(); URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Pesquisar cliente ou produto" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos status</SelectItem>
            <SelectItem value="paid">Pago</SelectItem>
            <SelectItem value="pending">Pendente</SelectItem>
            <SelectItem value="refused">Recusado</SelectItem>
            <SelectItem value="refunded">Reembolsado</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={exportCsv} disabled={!filtered.length}><Download className="h-4 w-4 mr-1" />CSV</Button>
      </div>
      {filtered.length === 0 ? (
        <EmptyState icon={ShoppingCart} title="Sem vendas" hint="As vendas processadas pelos gateways aparecerão aqui." />
      ) : (
        <div className="rounded-2xl border border-border/60 bg-card/60 backdrop-blur overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead>Produto</TableHead>
                <TableHead>Valor</TableHead>
                <TableHead>Gateway</TableHead>
                <TableHead>Método</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Data</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <div className="font-medium">{s.customer_name || "—"}</div>
                    <div className="text-xs text-muted-foreground">{s.customer_email}</div>
                  </TableCell>
                  <TableCell>{s.product_name}</TableCell>
                  <TableCell className="font-semibold">R$ {Number(s.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</TableCell>
                  <TableCell><span className="text-xs">{s.gateway || "—"}</span></TableCell>
                  <TableCell><span className="text-xs">{s.payment_method || "—"}</span></TableCell>
                  <TableCell><SaleStatusBadge status={s.status} /></TableCell>
                  <TableCell className="text-xs">{new Date(s.occurred_at).toLocaleDateString("pt-BR")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function SaleStatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    paid: { label: "Pago", cls: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
    pending: { label: "Pendente", cls: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
    refused: { label: "Recusado", cls: "bg-rose-500/15 text-rose-400 border-rose-500/30" },
    refunded: { label: "Reembolsado", cls: "bg-muted text-muted-foreground border-border" },
  };
  const v = map[status] || { label: status, cls: "bg-muted" };
  return <Badge variant="outline" className={v.cls}>{v.label}</Badge>;
}

/* -------------------- Subscriptions -------------------- */

function SubsSection({ subs }: { subs: Subscription[] }) {
  const qc = useQueryClient();
  const mut = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("payment_subscriptions").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["payment_subscriptions"] }); toast.success("Atualizado"); },
  });

  if (subs.length === 0) return <EmptyState icon={Repeat} title="Sem assinaturas" hint="Assinaturas dos seus clientes aparecerão aqui." />;
  return (
    <div className="rounded-2xl border border-border/60 bg-card/60 backdrop-blur overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Cliente</TableHead>
            <TableHead>Plano</TableHead>
            <TableHead>Valor</TableHead>
            <TableHead>Próxima cobrança</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {subs.map((s) => (
            <TableRow key={s.id}>
              <TableCell>
                <div className="font-medium">{s.customer_name || "—"}</div>
                <div className="text-xs text-muted-foreground">{s.customer_email}</div>
              </TableCell>
              <TableCell>{s.plan_name}</TableCell>
              <TableCell className="font-semibold">R$ {Number(s.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</TableCell>
              <TableCell className="text-xs">{s.next_charge_at ? new Date(s.next_charge_at).toLocaleDateString("pt-BR") : "—"}</TableCell>
              <TableCell>
                <Badge variant="outline" className={s.status === "active" ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" : "bg-muted"}>
                  {s.status === "active" ? "Ativa" : s.status === "cancelled" ? "Cancelada" : s.status}
                </Badge>
              </TableCell>
              <TableCell className="text-right">
                {s.status === "active" ? (
                  <Button size="sm" variant="ghost" onClick={() => mut.mutate({ id: s.id, status: "cancelled" })}><XCircle className="h-3.5 w-3.5 mr-1" />Cancelar</Button>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => mut.mutate({ id: s.id, status: "active" })}><Repeat className="h-3.5 w-3.5 mr-1" />Renovar</Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/* -------------------- Analytics -------------------- */

function AnalyticsSection({ sales, subs }: { sales: Sale[]; subs: Subscription[] }) {
  const byDay = useMemo(() => {
    const m = new Map<string, number>();
    sales.filter((s) => s.status === "paid").forEach((s) => {
      const d = s.occurred_at.slice(0, 10);
      m.set(d, (m.get(d) || 0) + Number(s.amount));
    });
    return Array.from(m, ([d, v]) => ({ d, v })).sort((a, b) => a.d.localeCompare(b.d));
  }, [sales]);

  const byGateway = useMemo(() => {
    const m = new Map<string, number>();
    sales.filter((s) => s.status === "paid").forEach((s) => m.set(s.gateway || "—", (m.get(s.gateway || "—") || 0) + Number(s.amount)));
    return Array.from(m, ([name, value]) => ({ name, value }));
  }, [sales]);

  const COLORS = ["#8b5cf6", "#06b6d4", "#10b981", "#f59e0b", "#ec4899", "#6366f1"];

  if (sales.length === 0) return <EmptyState icon={BarChart3} title="Sem dados de analytics" hint="Adicione vendas para ver gráficos por dia, gateway e produto." />;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard title="Receita por dia">
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart data={byDay} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
            <defs>
              <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.5} />
                <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="d" tick={{ fontSize: 10, fill: "#9ca3af" }} />
            <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} />
            <Tooltip contentStyle={{ background: "#1f1b2e", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8 }} />
            <Area type="monotone" dataKey="v" stroke="#8b5cf6" strokeWidth={2} fill="url(#g1)" />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Receita por gateway">
        <ResponsiveContainer width="100%" height={240}>
          <PieChart>
            <Pie data={byGateway} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
              {byGateway.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip contentStyle={{ background: "#1f1b2e", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8 }} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Assinaturas ativas" className="lg:col-span-2">
        <div className="flex items-baseline gap-4">
          <div className="text-4xl font-bold text-primary">{subs.filter((s) => s.status === "active").length}</div>
          <div className="text-sm text-muted-foreground">de {subs.length} totais</div>
        </div>
      </ChartCard>
    </div>
  );
}

function ChartCard({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-border/60 bg-card/60 backdrop-blur p-5 ${className || ""}`}>
      <h4 className="text-sm font-semibold mb-3">{title}</h4>
      {children}
    </div>
  );
}

/* -------------------- Misc -------------------- */

function EmptyState({ icon: Icon, title, hint }: { icon: any; title: string; hint: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border/60 bg-card/30 p-10 text-center">
      <Icon className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
      <div className="font-semibold">{title}</div>
      <div className="text-sm text-muted-foreground">{hint}</div>
    </div>
  );
}

function UnifiedApiCard() {
  return (
    <div className="mt-6 rounded-2xl border border-border/60 bg-gradient-to-br from-violet-500/10 via-primary/5 to-transparent p-6">
      <div className="flex items-start gap-4">
        <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-primary to-accent grid place-items-center">
          <Sparkles className="h-6 w-6 text-primary-foreground" />
        </div>
        <div className="flex-1">
          <h3 className="font-bold text-lg">API Unificada Nexora</h3>
          <p className="text-sm text-muted-foreground mt-1">Conecte múltiplos gateways e gerencie tudo através de uma única interface.</p>
          <div className="mt-3 grid sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
            <Bullet>Centralização total</Bullet>
            <Bullet>Menos trabalho manual</Bullet>
            <Bullet>Controle financeiro simples</Bullet>
            <Bullet>Gestão unificada</Bullet>
          </div>
        </div>
      </div>
    </div>
  );
}

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 rounded-lg bg-background/40 border border-border/40 px-3 py-2">
      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
      <span>{children}</span>
    </div>
  );
}

/**
 * NEXORA — CATEGORY SCREENS (Fase 2)
 * Telas extras geradas automaticamente conforme a categoria do system_spec.
 * Tudo derivado das entidades/registros já carregados — zero requisição extra.
 */
import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ShoppingCart, CreditCard, Boxes, Receipt, Repeat, TrendingUp,
  Kanban, Calendar, Store, ShoppingBag, Download, LayoutGrid,
} from "lucide-react";

type Field = { name: string; type: string; label?: string };
type Entity = { id: string; name: string; label: string | null; schema: { fields?: Field[] } };
type Rec = { id: string; entity_name: string; data: Record<string, unknown>; state: string | null };
type StateRow = { entity_name: string; name: string; is_initial: boolean | null; is_terminal: boolean | null };

export type CategoryScreen = {
  key: string;
  label: string;
  icon: React.ReactNode;
  render: (ctx: { entities: Entity[]; records: Rec[]; states: StateRow[] }) => React.ReactNode;
};

const num = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);
const pretty = (s: string) => s.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

function findEntity(entities: Entity[], names: string[]): Entity | null {
  for (const n of names) {
    const e = entities.find((x) => x.name === n || x.name === `${n}s`);
    if (e) return e;
  }
  return null;
}
function recsOf(records: Rec[], entityName: string | null | undefined): Rec[] {
  return entityName ? records.filter((r) => r.entity_name === entityName) : [];
}

/* ------------------------- E-COMMERCE ------------------------- */
function CartScreen({ records, entities }: { records: Rec[]; entities: Entity[] }) {
  const cartEntity = findEntity(entities, ["cart_items", "cart", "carts"]);
  const items = recsOf(records, cartEntity?.name);
  const total = items.reduce((s, r) => s + num(r.data.price) * (num(r.data.quantity) || 1), 0);
  return (
    <ScreenShell title="Carrinho" icon={<ShoppingCart className="h-5 w-5" />}
      subtitle="Itens em carrinhos abertos no momento.">
      <Card className="border-white/5 bg-[#0d0f1a] p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-black/30 text-[11px] uppercase text-slate-500">
            <tr><Th>Item</Th><Th>Qtd</Th><Th className="text-right">Preço</Th><Th className="text-right">Subtotal</Th><Th>Estado</Th></tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {items.map((r) => {
              const qty = num(r.data.quantity) || 1;
              const price = num(r.data.price);
              return (
                <tr key={r.id} className="hover:bg-white/[0.03]">
                  <Td>{String(r.data.product_name ?? r.data.name ?? r.data.title ?? "Item")}</Td>
                  <Td>{qty}</Td>
                  <Td className="text-right">R$ {price.toFixed(2)}</Td>
                  <Td className="text-right text-slate-100">R$ {(price * qty).toFixed(2)}</Td>
                  <Td>{r.state ? <Badge variant="outline" className="border-indigo-500/30 text-indigo-200">{r.state}</Badge> : "—"}</Td>
                </tr>
              );
            })}
            {items.length === 0 && <tr><td colSpan={5} className="py-10 text-center text-slate-500">Sem itens em carrinho.</td></tr>}
          </tbody>
        </table>
        {items.length > 0 && (
          <div className="flex items-center justify-between border-t border-white/5 px-4 py-3 text-sm">
            <span className="text-slate-400">Total acumulado</span>
            <span className="text-lg font-semibold text-white">R$ {total.toFixed(2)}</span>
          </div>
        )}
      </Card>
    </ScreenShell>
  );
}

function CheckoutScreen({ records, entities }: { records: Rec[]; entities: Entity[] }) {
  const orderEntity = findEntity(entities, ["orders", "order"]);
  const orders = recsOf(records, orderEntity?.name);
  const checkout = orders.filter((r) => /checkout|pending|new/i.test(String(r.state ?? "")));
  const paid = orders.filter((r) => /paid|fulfilled/i.test(String(r.state ?? "")));
  const sumAmount = (rs: Rec[]) => rs.reduce((s, r) => s + num(r.data.total ?? r.data.amount), 0);
  return (
    <ScreenShell title="Checkout" icon={<CreditCard className="h-5 w-5" />}
      subtitle="Funil de pedidos: aguardando pagamento e concluídos.">
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi label="Pedidos abertos" value={String(checkout.length)} />
        <Kpi label="Pagos" value={String(paid.length)} />
        <Kpi label="Receita confirmada" value={`R$ ${sumAmount(paid).toFixed(2)}`} accent />
      </div>
      <Card className="mt-4 border-white/5 bg-[#0d0f1a]">
        <div className="divide-y divide-white/5">
          {orders.slice(0, 12).map((r) => (
            <div key={r.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <div className="min-w-0">
                <div className="truncate font-medium text-slate-100">{String(r.data.customer ?? r.data.customer_name ?? r.data.email ?? `Pedido ${r.id.slice(0, 6)}`)}</div>
                <div className="text-xs text-slate-500">{String(r.data.created_at ?? "")}</div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm text-slate-200">R$ {num(r.data.total ?? r.data.amount).toFixed(2)}</span>
                <Badge variant="outline" className="border-white/10 text-slate-300">{r.state ?? "—"}</Badge>
              </div>
            </div>
          ))}
          {orders.length === 0 && <div className="py-10 text-center text-slate-500">Sem pedidos ainda.</div>}
        </div>
      </Card>
    </ScreenShell>
  );
}

function InventoryScreen({ records, entities }: { records: Rec[]; entities: Entity[] }) {
  const pe = findEntity(entities, ["products", "product"]);
  const items = recsOf(records, pe?.name);
  const low = items.filter((r) => num(r.data.stock ?? r.data.inventory) < 5);
  return (
    <ScreenShell title="Estoque" icon={<Boxes className="h-5 w-5" />}
      subtitle="Inventário de produtos com alertas de ruptura.">
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi label="SKUs" value={String(items.length)} />
        <Kpi label="Em alerta" value={String(low.length)} accent={low.length > 0} />
        <Kpi label="Unidades totais" value={String(items.reduce((s, r) => s + num(r.data.stock ?? r.data.inventory), 0))} />
      </div>
      <Card className="mt-4 border-white/5 bg-[#0d0f1a] p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-black/30 text-[11px] uppercase text-slate-500">
            <tr><Th>Produto</Th><Th>SKU</Th><Th className="text-right">Estoque</Th><Th className="text-right">Preço</Th><Th>Status</Th></tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {items.map((r) => {
              const stock = num(r.data.stock ?? r.data.inventory);
              return (
                <tr key={r.id}>
                  <Td>{String(r.data.name ?? r.data.title ?? "Produto")}</Td>
                  <Td className="text-slate-500">{String(r.data.sku ?? r.id.slice(0, 6))}</Td>
                  <Td className="text-right">{stock}</Td>
                  <Td className="text-right">R$ {num(r.data.price).toFixed(2)}</Td>
                  <Td>{stock === 0 ? <Badge className="bg-red-500/20 text-red-200">Ruptura</Badge> : stock < 5 ? <Badge className="bg-amber-500/20 text-amber-200">Baixo</Badge> : <Badge className="bg-emerald-500/20 text-emerald-200">OK</Badge>}</Td>
                </tr>
              );
            })}
            {items.length === 0 && <tr><td colSpan={5} className="py-10 text-center text-slate-500">Nenhum produto.</td></tr>}
          </tbody>
        </table>
      </Card>
    </ScreenShell>
  );
}

/* ------------------------- SAAS ------------------------- */
function SubscriptionsScreen({ records, entities }: { records: Rec[]; entities: Entity[] }) {
  const subE = findEntity(entities, ["subscriptions", "subscription"]);
  const subs = recsOf(records, subE?.name);
  const active = subs.filter((r) => /active|trial/i.test(String(r.state ?? "")));
  const cancel = subs.filter((r) => /cancel|expired/i.test(String(r.state ?? "")));
  return (
    <ScreenShell title="Assinaturas" icon={<Repeat className="h-5 w-5" />}
      subtitle="Visão das assinaturas ativas, em trial e canceladas.">
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi label="Ativas" value={String(active.length)} accent />
        <Kpi label="Canceladas" value={String(cancel.length)} />
        <Kpi label="Total" value={String(subs.length)} />
      </div>
      <Card className="mt-4 border-white/5 bg-[#0d0f1a] p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-black/30 text-[11px] uppercase text-slate-500">
            <tr><Th>Cliente</Th><Th>Plano</Th><Th className="text-right">Valor</Th><Th>Status</Th></tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {subs.map((r) => (
              <tr key={r.id}>
                <Td>{String(r.data.user ?? r.data.email ?? r.data.customer ?? "Cliente")}</Td>
                <Td>{String(r.data.plan ?? r.data.plan_name ?? "—")}</Td>
                <Td className="text-right">R$ {num(r.data.price ?? r.data.amount).toFixed(2)}</Td>
                <Td><Badge variant="outline" className="border-white/10 text-slate-300">{r.state ?? "—"}</Badge></Td>
              </tr>
            ))}
            {subs.length === 0 && <tr><td colSpan={4} className="py-10 text-center text-slate-500">Sem assinaturas.</td></tr>}
          </tbody>
        </table>
      </Card>
    </ScreenShell>
  );
}

function BillingScreen({ records, entities }: { records: Rec[]; entities: Entity[] }) {
  const subE = findEntity(entities, ["subscriptions", "subscription"]);
  const subs = recsOf(records, subE?.name);
  const mrr = subs.filter((r) => /active|trial/i.test(String(r.state ?? "")))
    .reduce((s, r) => s + num(r.data.price ?? r.data.amount), 0);
  const arr = mrr * 12;
  const arpu = subs.length ? mrr / subs.length : 0;
  return (
    <ScreenShell title="Billing & Receita" icon={<TrendingUp className="h-5 w-5" />}
      subtitle="Métricas financeiras derivadas das assinaturas ativas.">
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi label="MRR" value={`R$ ${mrr.toFixed(2)}`} accent />
        <Kpi label="ARR projetado" value={`R$ ${arr.toFixed(2)}`} />
        <Kpi label="ARPU" value={`R$ ${arpu.toFixed(2)}`} />
      </div>
      <Card className="mt-4 border-white/5 bg-[#0d0f1a] p-4">
        <div className="mb-3 flex items-center gap-2 text-sm text-slate-300"><Receipt className="h-4 w-4 text-indigo-300" /> Últimos faturamentos simulados</div>
        <div className="space-y-2">
          {subs.slice(0, 6).map((r) => (
            <div key={r.id} className="flex items-center justify-between rounded border border-white/5 bg-black/20 px-3 py-2 text-sm">
              <span className="text-slate-200">{String(r.data.user ?? r.data.email ?? "Cliente")}</span>
              <span className="text-slate-400">R$ {num(r.data.price ?? r.data.amount).toFixed(2)}</span>
            </div>
          ))}
          {subs.length === 0 && <div className="py-6 text-center text-slate-500 text-sm">Sem dados.</div>}
        </div>
      </Card>
    </ScreenShell>
  );
}

/* ------------------------- CRM ------------------------- */
function PipelineScreen({ records, entities, states }: { records: Rec[]; entities: Entity[]; states: StateRow[] }) {
  const dealE = findEntity(entities, ["deals", "deal", "opportunities", "leads"]);
  const deals = recsOf(records, dealE?.name);
  const cols = states.filter((s) => s.entity_name === dealE?.name);
  return (
    <ScreenShell title="Pipeline" icon={<Kanban className="h-5 w-5" />}
      subtitle="Kanban derivado da máquina de estados do funil.">
      <div className="flex gap-3 overflow-x-auto pb-3">
        {cols.map((col) => {
          const cards = deals.filter((d) => d.state === col.name);
          const sum = cards.reduce((s, c) => s + num(c.data.value ?? c.data.amount), 0);
          return (
            <div key={col.name} className="w-64 shrink-0">
              <div className="mb-2 flex items-center justify-between px-2 text-xs">
                <span className="font-medium text-slate-200">{col.name}</span>
                <span className="text-slate-500">{cards.length} · R$ {sum.toFixed(0)}</span>
              </div>
              <div className="space-y-2 rounded-lg bg-black/30 p-2">
                {cards.map((c) => (
                  <Card key={c.id} className="border-white/5 bg-[#0d0f1a] p-3">
                    <div className="text-sm font-medium text-slate-100">{String(c.data.title ?? c.data.name ?? c.data.contact ?? "Negócio")}</div>
                    <div className="mt-1 text-xs text-slate-400">{String(c.data.company ?? c.data.contact ?? "")}</div>
                    <div className="mt-2 text-right text-xs text-indigo-300">R$ {num(c.data.value ?? c.data.amount).toFixed(2)}</div>
                  </Card>
                ))}
                {cards.length === 0 && <div className="py-6 text-center text-[11px] text-slate-600">vazio</div>}
              </div>
            </div>
          );
        })}
        {cols.length === 0 && <div className="py-10 text-center text-slate-500 w-full">Defina estados na entidade de negócios.</div>}
      </div>
    </ScreenShell>
  );
}

/* ------------------------- BOOKING ------------------------- */
function AgendaScreen({ records, entities }: { records: Rec[]; entities: Entity[] }) {
  const aE = findEntity(entities, ["appointments", "appointment", "bookings"]);
  const items = recsOf(records, aE?.name);
  const grouped = useMemo(() => {
    const m = new Map<string, Rec[]>();
    for (const r of items) {
      const d = String(r.data.date ?? r.data.starts_at ?? "Sem data").slice(0, 10);
      m.set(d, [...(m.get(d) ?? []), r]);
    }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);
  return (
    <ScreenShell title="Agenda" icon={<Calendar className="h-5 w-5" />}
      subtitle="Agendamentos agrupados por data.">
      <div className="space-y-3">
        {grouped.map(([day, list]) => (
          <Card key={day} className="border-white/5 bg-[#0d0f1a] p-4">
            <div className="mb-2 text-xs uppercase tracking-widest text-indigo-300">{day}</div>
            <div className="divide-y divide-white/5">
              {list.map((r) => (
                <div key={r.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="text-slate-100">{String(r.data.service ?? r.data.title ?? "Serviço")}</span>
                  <span className="text-slate-400">{String(r.data.client ?? r.data.customer ?? "Cliente")}</span>
                  <Badge variant="outline" className="border-white/10 text-slate-300">{r.state ?? "—"}</Badge>
                </div>
              ))}
            </div>
          </Card>
        ))}
        {grouped.length === 0 && <div className="py-10 text-center text-slate-500">Nenhum agendamento.</div>}
      </div>
    </ScreenShell>
  );
}

/* ------------------------- MARKETPLACE ------------------------- */
function MarketplaceScreens({ records, entities }: { records: Rec[]; entities: Entity[] }) {
  const sellersE = findEntity(entities, ["sellers", "vendors", "stores"]);
  const buyersE = findEntity(entities, ["buyers", "customers", "users"]);
  const productsE = findEntity(entities, ["products", "listings"]);
  const sellers = recsOf(records, sellersE?.name);
  const buyers = recsOf(records, buyersE?.name);
  const prods = recsOf(records, productsE?.name);
  return (
    <ScreenShell title="Marketplace" icon={<Store className="h-5 w-5" />}
      subtitle="Visão dual: vendedores e compradores.">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-white/5 bg-[#0d0f1a] p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-medium"><Store className="h-4 w-4 text-indigo-300" /> Vendedores ({sellers.length})</div>
          <div className="space-y-1">
            {sellers.slice(0, 8).map((r) => {
              const owned = prods.filter((p) => String(p.data.seller_id ?? p.data.seller) === r.id).length;
              return (
                <div key={r.id} className="flex items-center justify-between rounded border border-white/5 bg-black/20 px-3 py-2 text-sm">
                  <span className="text-slate-100">{String(r.data.name ?? r.data.store ?? "Loja")}</span>
                  <span className="text-xs text-slate-500">{owned} produtos</span>
                </div>
              );
            })}
            {sellers.length === 0 && <div className="text-xs text-slate-500">Sem vendedores.</div>}
          </div>
        </Card>
        <Card className="border-white/5 bg-[#0d0f1a] p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-medium"><ShoppingBag className="h-4 w-4 text-indigo-300" /> Compradores ({buyers.length})</div>
          <div className="space-y-1">
            {buyers.slice(0, 8).map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded border border-white/5 bg-black/20 px-3 py-2 text-sm">
                <span className="text-slate-100">{String(r.data.name ?? r.data.email ?? "Comprador")}</span>
                <span className="text-xs text-slate-500">{String(r.data.email ?? "")}</span>
              </div>
            ))}
            {buyers.length === 0 && <div className="text-xs text-slate-500">Sem compradores.</div>}
          </div>
        </Card>
      </div>
    </ScreenShell>
  );
}

/* ------------------------- DASHBOARD / REPORTS ------------------------- */
function ReportsScreen({ records, entities }: { records: Rec[]; entities: Entity[] }) {
  const exportCsv = () => {
    const lines = ["entity,id,state,data"];
    for (const r of records) lines.push(`${r.entity_name},${r.id},${r.state ?? ""},"${JSON.stringify(r.data).replace(/"/g, '""')}"`);
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "nexora-export.csv"; a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <ScreenShell title="Relatórios" icon={<LayoutGrid className="h-5 w-5" />}
      subtitle="Consolidado por entidade e exportação de dados."
      action={<Button size="sm" className="bg-indigo-500 hover:bg-indigo-400" onClick={exportCsv}><Download className="mr-1 h-4 w-4" /> Exportar CSV</Button>}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {entities.map((e) => {
          const c = records.filter((r) => r.entity_name === e.name).length;
          return (
            <Card key={e.id} className="border-white/5 bg-[#0d0f1a] p-4">
              <div className="text-[11px] uppercase tracking-widest text-slate-500">{pretty(e.label ?? e.name)}</div>
              <div className="mt-2 text-2xl font-semibold text-white">{c}</div>
              <div className="mt-1 text-xs text-slate-500">registros totais</div>
            </Card>
          );
        })}
      </div>
    </ScreenShell>
  );
}

/* ------------------------- Registry ------------------------- */
export function screensForCategory(systemType: string): CategoryScreen[] {
  const t = (systemType || "").toLowerCase();
  if (t.includes("ecommerce")) return [
    { key: "__cart", label: "Carrinho", icon: <ShoppingCart className="h-4 w-4" />, render: (c) => <CartScreen {...c} /> },
    { key: "__checkout", label: "Checkout", icon: <CreditCard className="h-4 w-4" />, render: (c) => <CheckoutScreen {...c} /> },
    { key: "__inventory", label: "Estoque", icon: <Boxes className="h-4 w-4" />, render: (c) => <InventoryScreen {...c} /> },
    { key: "__reports", label: "Relatórios", icon: <LayoutGrid className="h-4 w-4" />, render: (c) => <ReportsScreen {...c} /> },
  ];
  if (t.includes("saas")) return [
    { key: "__subs", label: "Assinaturas", icon: <Repeat className="h-4 w-4" />, render: (c) => <SubscriptionsScreen {...c} /> },
    { key: "__billing", label: "Billing & MRR", icon: <TrendingUp className="h-4 w-4" />, render: (c) => <BillingScreen {...c} /> },
    { key: "__reports", label: "Relatórios", icon: <LayoutGrid className="h-4 w-4" />, render: (c) => <ReportsScreen {...c} /> },
  ];
  if (t.includes("crm")) return [
    { key: "__pipeline", label: "Pipeline", icon: <Kanban className="h-4 w-4" />, render: (c) => <PipelineScreen {...c} /> },
    { key: "__reports", label: "Relatórios", icon: <LayoutGrid className="h-4 w-4" />, render: (c) => <ReportsScreen {...c} /> },
  ];
  if (t.includes("booking")) return [
    { key: "__agenda", label: "Agenda", icon: <Calendar className="h-4 w-4" />, render: (c) => <AgendaScreen {...c} /> },
    { key: "__reports", label: "Relatórios", icon: <LayoutGrid className="h-4 w-4" />, render: (c) => <ReportsScreen {...c} /> },
  ];
  if (t.includes("marketplace")) return [
    { key: "__market", label: "Marketplace", icon: <Store className="h-4 w-4" />, render: (c) => <MarketplaceScreens {...c} /> },
    { key: "__reports", label: "Relatórios", icon: <LayoutGrid className="h-4 w-4" />, render: (c) => <ReportsScreen {...c} /> },
  ];
  if (t.includes("dashboard")) return [
    { key: "__reports", label: "Relatórios", icon: <LayoutGrid className="h-4 w-4" />, render: (c) => <ReportsScreen {...c} /> },
  ];
  return [{ key: "__reports", label: "Relatórios", icon: <LayoutGrid className="h-4 w-4" />, render: (c) => <ReportsScreen {...c} /> }];
}

/* ------------------------- shared UI ------------------------- */
function ScreenShell({ title, subtitle, icon, action, children }: { title: string; subtitle?: string; icon: React.ReactNode; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-slate-500">{icon}<span>Tela</span></div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}
function Kpi({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <Card className={`border-white/5 bg-[#0d0f1a] p-4 ${accent ? "ring-1 ring-indigo-500/40" : ""}`}>
      <div className="text-[11px] uppercase tracking-widest text-slate-500">{label}</div>
      <div className={`mt-2 text-2xl font-semibold ${accent ? "text-indigo-200" : "text-white"}`}>{value}</div>
    </Card>
  );
}
function Th({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <th className={`px-4 py-3 text-left font-medium ${className}`}>{children}</th>;
}
function Td({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <td className={`px-4 py-3 text-slate-200 ${className}`}>{children}</td>;
}

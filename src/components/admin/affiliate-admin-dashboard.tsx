import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  affiliateOverview, affiliateSubmitConversion, affiliateProofUrl, affiliateRequestPayout,
} from "@/lib/affiliate.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import {
  LayoutDashboard, UserPlus, Receipt, Wallet, Banknote, Loader2, ShieldCheck, ExternalLink,
} from "lucide-react";

const money = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const STATUS_STYLE: Record<string, string> = {
  APPROVED: "bg-emerald-500/15 text-emerald-500",
  PAID_OUT: "bg-emerald-500/15 text-emerald-500",
  PENDING_OWNER_REVIEW: "bg-amber-500/15 text-amber-500",
  AI_REVIEW: "bg-amber-500/15 text-amber-500",
  SUBMITTED: "bg-muted text-muted-foreground",
  REJECTED: "bg-destructive/15 text-destructive",
  DUPLICATE: "bg-destructive/15 text-destructive",
  FRAUD_REVIEW: "bg-destructive/15 text-destructive",
};
const STATUS_LABEL: Record<string, string> = {
  APPROVED: "Aprovada", PAID_OUT: "Paga", PENDING_OWNER_REVIEW: "Em análise do Owner",
  AI_REVIEW: "Análise IA", SUBMITTED: "Enviada", REJECTED: "Rejeitada",
  DUPLICATE: "Duplicada", FRAUD_REVIEW: "Suspeita de fraude",
};

type Overview = Awaited<ReturnType<typeof affiliateOverview>>;

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="transition-shadow hover:shadow-lg">
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-bold tracking-tight">{value}</p>
        {hint && <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

export function AffiliateAdminDashboard() {
  const load = useServerFn(affiliateOverview);
  const submit = useServerFn(affiliateSubmitConversion);
  const proofUrl = useServerFn(affiliateProofUrl);
  const requestPayout = useServerFn(affiliateRequestPayout);

  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("dashboard");
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({ customerReference: "", transactionId: "", conversionDate: new Date().toISOString().slice(0, 10) });
  const [file, setFile] = useState<File | null>(null);
  const [payoutOpen, setPayoutOpen] = useState(false);
  const [payoutConsent, setPayoutConsent] = useState(false);

  const refresh = async () => {
    try { setData(await load({} as never)); } catch (e) { toast.error((e as Error).message); }
    finally { setLoading(false); }
  };
  useEffect(() => { void refresh(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const conversions = data?.conversions ?? [];
  const pendingCommission = data?.pendingCents ?? 0;
  const ranking = useMemo(() => conversions.slice(0, 5), [conversions]);

  const onSubmit = async () => {
    if (!file) return toast.error("Envie a comprovação da venda.");
    setSending(true);
    try {
      const b64 = await new Promise<string>((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result));
        r.onerror = rej;
        r.readAsDataURL(file);
      });
      const out = await submit({ data: { ...form, proofBase64: b64, proofName: file.name } });
      if (out.status === "PENDING_OWNER_REVIEW") toast.success("Conversão enviada. Aguardando aprovação do Owner.");
      else toast.warning(`Status: ${STATUS_LABEL[out.status] ?? out.status}${out.reason ? ` — ${out.reason}` : ""}`);
      setForm({ customerReference: "", transactionId: "", conversionDate: new Date().toISOString().slice(0, 10) });
      setFile(null);
      await refresh();
      setTab("vendas");
    } catch (e) { toast.error((e as Error).message); }
    finally { setSending(false); }
  };

  const openProof = async (conversionId: string) => {
    const { url } = await proofUrl({ data: { conversionId } });
    if (url) window.open(url, "_blank", "noopener");
    else toast.error("Comprovação indisponível.");
  };

  const onPayout = async () => {
    if (!payoutConsent) return;
    setPayoutOpen(false);
    setPayoutConsent(false);
    try {
      const out = await requestPayout({} as never);
      window.open(out.whatsapp, "_blank", "noopener");
      toast.success(`Saque de ${money(out.amountCents)} solicitado.`);
      await refresh();
    } catch (e) { toast.error((e as Error).message); }
  };

  if (loading) {
    return <div className="grid min-h-[60vh] place-items-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-3 sm:p-6">
      <header className="flex flex-wrap items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-primary to-accent">
          <ShieldCheck className="h-5 w-5 text-primary-foreground" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight">Admin Dashboard</h1>
          <p className="text-xs text-muted-foreground">{data?.affiliate.email} · comissão oficial 50% do plano Pro</p>
        </div>
        <Badge variant="secondary" className="ml-auto">Plano Pro · R$ 29,90 · comissão R$ 14,95</Badge>
      </header>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex w-full flex-wrap justify-start">
          <TabsTrigger value="dashboard"><LayoutDashboard className="mr-1.5 h-4 w-4" />Dashboard</TabsTrigger>
          <TabsTrigger value="converter"><UserPlus className="mr-1.5 h-4 w-4" />Converter cliente</TabsTrigger>
          <TabsTrigger value="vendas"><Receipt className="mr-1.5 h-4 w-4" />Minhas vendas</TabsTrigger>
          <TabsTrigger value="comissoes"><Wallet className="mr-1.5 h-4 w-4" />Comissões</TabsTrigger>
          <TabsTrigger value="saques"><Banknote className="mr-1.5 h-4 w-4" />Saques</TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard" className="space-y-4 pt-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Clientes convertidos" value={String(data?.stats.converted ?? 0)} />
            <Stat label="Vendas aprovadas" value={String(data?.stats.approved ?? 0)} />
            <Stat label="Vendas pendentes" value={String(data?.stats.pending ?? 0)} />
            <Stat label="Vendas rejeitadas" value={String(data?.stats.rejected ?? 0)} />
            <Stat label="Comissão acumulada" value={money(data?.balance.approved_cents ?? 0)} />
            <Stat label="Disponível para saque" value={money(data?.balance.available_cents ?? 0)} />
            <Stat label="Em processamento" value={money(data?.balance.reserved_cents ?? 0)} />
            <Stat label="Já sacado" value={money(data?.balance.paid_cents ?? 0)} />
          </div>
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <p className="text-xs text-muted-foreground">Valor disponível para saque</p>
                <p className="text-2xl font-bold">{money(data?.balance.available_cents ?? 0)}</p>
              </div>
              <Button size="lg" onClick={() => { setPayoutConsent(false); setPayoutOpen(true); }} disabled={(data?.balance.available_cents ?? 0) <= 0}>
                <Banknote className="mr-2 h-4 w-4" />Solicitar saque
              </Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-sm">Últimas conversões e comprovações</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {ranking.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma conversão registrada ainda.</p>}
              {ranking.map((c) => (
                <div key={c.id} className="flex items-center gap-3 rounded-lg border border-border/50 p-2.5 text-sm">
                  <span className="flex-1 truncate">{c.customer_reference}</span>
                  <span className="text-muted-foreground">{money(c.commission_amount_cents)}</span>
                  <Badge className={STATUS_STYLE[c.status] ?? ""} variant="secondary">{STATUS_LABEL[c.status] ?? c.status}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="converter" className="pt-4">
          <Card className="max-w-xl">
            <CardHeader><CardTitle className="text-sm">Registrar nova conversão</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label>Cliente convertido</Label>
                <Input value={form.customerReference} placeholder="Nome ou e-mail do cliente"
                  onChange={(e) => setForm({ ...form, customerReference: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Identificador da venda (referência)</Label>
                <Input value={form.transactionId} placeholder="ID da transação / PIX"
                  onChange={(e) => setForm({ ...form, transactionId: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Plano adquirido</Label>
                  <Input value="Pro — R$ 29,90" readOnly disabled />
                </div>
                <div className="space-y-1.5">
                  <Label>Data da conversão</Label>
                  <Input type="date" value={form.conversionDate}
                    onChange={(e) => setForm({ ...form, conversionDate: e.target.value })} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Comprovação (obrigatória)</Label>
                <Input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                <p className="text-[11px] text-muted-foreground">
                  A comissão é calculada exclusivamente pelo servidor e só entra no saldo após aprovação do Owner.
                </p>
              </div>
              <Button onClick={onSubmit} disabled={sending} className="w-full">
                {sending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Enviar conversão
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="vendas" className="pt-4">
          <Card>
            <CardContent className="overflow-x-auto p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Cliente</TableHead><TableHead>Plano</TableHead><TableHead>Valor</TableHead>
                    <TableHead>Comissão</TableHead><TableHead>Data</TableHead><TableHead>Status</TableHead><TableHead /> 
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {conversions.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="max-w-[160px] truncate">{c.customer_reference}</TableCell>
                      <TableCell>Pro</TableCell>
                      <TableCell>{money(c.sale_amount_cents)}</TableCell>
                      <TableCell>{money(c.commission_amount_cents)}</TableCell>
                      <TableCell>{new Date(c.conversion_date).toLocaleDateString("pt-BR")}</TableCell>
                      <TableCell><Badge variant="secondary" className={STATUS_STYLE[c.status] ?? ""}>{STATUS_LABEL[c.status] ?? c.status}</Badge></TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Button size="sm" variant="ghost" onClick={() => void openProof(c.id)}>Ver comprovação</Button>
                        {c.matched_transaction_id && (
                          <Badge variant="outline" className="ml-1 gap-1"><ExternalLink className="h-3 w-3" />{c.matched_transaction_id}</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {conversions.length === 0 && (
                    <TableRow><TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">Nenhuma venda registrada.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="comissoes" className="space-y-3 pt-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Comissão total aprovada" value={money(data?.balance.approved_cents ?? 0)} />
            <Stat label="Disponível para saque" value={money(data?.balance.available_cents ?? 0)} />
            <Stat label="Já recebido" value={money(data?.balance.paid_cents ?? 0)} />
            <Stat label="Pendentes de aprovação" value={money(pendingCommission)} />
          </div>
          <p className="text-xs text-muted-foreground">
            Período atual: {new Date().toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}. Todo evento financeiro é imutável e auditável.
          </p>
        </TabsContent>

        <TabsContent value="saques" className="space-y-4 pt-4">
          <Card>
            <CardContent className="flex flex-wrap items-center gap-4 p-4">
              <div>
                <p className="text-xs text-muted-foreground">Valor disponível para saque</p>
                <p className="text-2xl font-bold">{money(data?.balance.available_cents ?? 0)}</p>
              </div>
              <Button className="ml-auto" onClick={() => { setPayoutConsent(false); setPayoutOpen(true); }} disabled={(data?.balance.available_cents ?? 0) <= 0}>
                SOLICITAR SAQUE
              </Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-sm">Histórico de saques</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {(data?.payouts ?? []).map((p) => (
                <div key={p.id} className="flex items-center gap-3 rounded-lg border border-border/50 p-2.5 text-sm">
                  <span>{money(p.amount_cents)}</span>
                  <span className="text-muted-foreground">{p.period}</span>
                  <Badge variant="secondary" className="ml-auto">{p.status}</Badge>
                </div>
              ))}
              {(data?.payouts ?? []).length === 0 && <p className="text-sm text-muted-foreground">Nenhum saque solicitado.</p>}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <AlertDialog open={payoutOpen} onOpenChange={(o) => { setPayoutOpen(o); if (!o) setPayoutConsent(false); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar solicitação de saque</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 text-sm">
                <p>
                  Você está solicitando o saque de{" "}
                  <strong className="text-foreground">{money(data?.balance.available_cents ?? 0)}</strong>.
                </p>
                <p>
                  Ao confirmar, abriremos o WhatsApp do financeiro da Nexora com a mensagem
                  de solicitação já preenchida em seu nome.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <label className="flex items-start gap-2.5 rounded-lg border border-border/60 p-3 text-sm">
            <Checkbox checked={payoutConsent} onCheckedChange={(v) => setPayoutConsent(v === true)} />
            <span className="text-muted-foreground">
              Confirmo o valor de <strong className="text-foreground">{money(data?.balance.available_cents ?? 0)}</strong> e
              autorizo abrir o WhatsApp para solicitar o pagamento.
            </span>
          </label>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={!payoutConsent} onClick={() => void onPayout()}>
              Confirmar e abrir WhatsApp
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

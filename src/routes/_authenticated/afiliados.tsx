import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ownerAffiliateCenter, ownerDecideConversion, ownerUpdatePayout, ownerSetAffiliateStatus } from "@/lib/affiliate-owner.functions";
import { affiliateProofUrl } from "@/lib/affiliate.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Loader2, ShieldAlert } from "lucide-react";

export const Route = createFileRoute("/_authenticated/afiliados")({
  head: () => ({
    meta: [
      { title: "Gestão de Afiliados — Nexora" },
      { name: "description", content: "Centro de gestão de administradores afiliados: aprovações, comissões, saques e auditoria." },
      { property: "og:title", content: "Gestão de Afiliados — Nexora" },
      { property: "og:description", content: "Aprovação de vendas, comissões e saques dos administradores Nexora." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

const money = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
type Center = Awaited<ReturnType<typeof ownerAffiliateCenter>>;

function Page() {
  const load = useServerFn(ownerAffiliateCenter);
  const decide = useServerFn(ownerDecideConversion);
  const payout = useServerFn(ownerUpdatePayout);
  const setStatus = useServerFn(ownerSetAffiliateStatus);
  const proofUrl = useServerFn(affiliateProofUrl);

  const [data, setData] = useState<Center | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "denied">("loading");

  const refresh = async () => {
    try { setData(await load({} as never)); setState("ok"); } catch { setState("denied"); }
  };
  useEffect(() => { void refresh(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const act = async (fn: () => Promise<unknown>) => {
    try { await fn(); await refresh(); toast.success("Atualizado."); }
    catch (e) { toast.error((e as Error).message); }
  };

  const openProof = async (conversionId: string) => {
    const { url } = await proofUrl({ data: { conversionId } });
    if (url) window.open(url, "_blank", "noopener"); else toast.error("Comprovação indisponível.");
  };

  if (state === "loading") return <div className="grid min-h-[60vh] place-items-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (state === "denied") return (
    <div className="grid min-h-[60vh] place-items-center text-center">
      <div className="space-y-2"><ShieldAlert className="mx-auto h-8 w-8 text-destructive" />
        <h1 className="text-lg font-semibold">Acesso restrito ao Owner</h1></div>
    </div>
  );

  const t = data!.totals;
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <header>
        <h1 className="text-xl font-bold tracking-tight">Gestão de Afiliados</h1>
        <p className="text-xs text-muted-foreground">Aprovação soberana de comissões, saques e auditoria antifraude.</p>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Administradores", String(t.admins)], ["Conversões", String(t.conversions)],
          ["Aguardando aprovação", String(t.pending)], ["Suspeitas de fraude", String(t.fraud)],
          ["Aprovadas", String(t.approved)], ["Rejeitadas", String(t.rejected)],
          ["Saques pendentes", String(t.payouts_pending)], ["Comissão total", money(t.commission_cents)],
        ].map(([l, v]) => (
          <Card key={l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{l}</p><p className="mt-1 text-2xl font-bold">{v}</p></CardContent></Card>
        ))}
      </div>

      <Tabs defaultValue="pendentes">
        <TabsList className="flex w-full flex-wrap justify-start">
          <TabsTrigger value="pendentes">Aprovações</TabsTrigger>
          <TabsTrigger value="admins">Administradores</TabsTrigger>
          <TabsTrigger value="saques">Saques</TabsTrigger>
          <TabsTrigger value="auditoria">Auditoria</TabsTrigger>
        </TabsList>

        <TabsContent value="pendentes" className="pt-4">
          <Card><CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Cliente</TableHead><TableHead>Comissão</TableHead><TableHead>Transação</TableHead>
                <TableHead>Status</TableHead><TableHead>Motivo</TableHead><TableHead /></TableRow></TableHeader>
              <TableBody>
                {data!.conversions.filter((c) => !["PAID_OUT"].includes(c.status)).map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="max-w-[160px] truncate">{c.customer_reference}</TableCell>
                    <TableCell>{money(c.commission_amount_cents)}</TableCell>
                    <TableCell className="text-xs">{c.matched_transaction_id ?? c.transaction_id ?? "—"}{c.transaction_match ? " ✓" : ""}</TableCell>
                    <TableCell><Badge variant="secondary">{c.status}</Badge></TableCell>
                    <TableCell className="max-w-[180px] truncate text-xs text-muted-foreground">{c.rejection_reason ?? "—"}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Button size="sm" variant="ghost" onClick={() => void openProof(c.id)}>Comprovação</Button>
                      <Button size="sm" variant="ghost" onClick={() => void act(() => decide({ data: { conversionId: c.id, action: "APPROVE" } }))}>Aprovar</Button>
                      <Button size="sm" variant="ghost" className="text-destructive"
                        onClick={() => void act(() => decide({ data: { conversionId: c.id, action: "REJECT", reason: "Rejeitado pelo Owner" } }))}>Rejeitar</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="admins" className="pt-4">
          <Card><CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader><TableRow>
                <TableHead>E-mail</TableHead><TableHead>Conversões</TableHead><TableHead>Aprovação</TableHead>
                <TableHead>Comissão</TableHead><TableHead>Disponível</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
              <TableBody>
                {data!.affiliates.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="max-w-[200px] truncate">{a.email}</TableCell>
                    <TableCell>{a.conversions}</TableCell>
                    <TableCell>{a.approval_rate}%</TableCell>
                    <TableCell>{money(a.commission_cents)}</TableCell>
                    <TableCell>{money(a.available_cents)}</TableCell>
                    <TableCell><Badge variant="secondary">{a.suspended ? "Suspenso" : a.active ? "Ativo" : "Inativo"}</Badge></TableCell>
                    <TableCell>
                      <Button size="sm" variant="ghost"
                        onClick={() => void act(() => setStatus({ data: { affiliateId: a.id, suspended: !a.suspended } }))}>
                        {a.suspended ? "Reativar" : "Suspender"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="saques" className="pt-4">
          <Card><CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader><TableRow><TableHead>Valor</TableHead><TableHead>Período</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
              <TableBody>
                {data!.payouts.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{money(p.amount_cents)}</TableCell>
                    <TableCell>{p.period}</TableCell>
                    <TableCell><Badge variant="secondary">{p.status}</Badge></TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Button size="sm" variant="ghost" onClick={() => void act(() => payout({ data: { payoutId: p.id, status: "PROCESSING" } }))}>Processar</Button>
                      <Button size="sm" variant="ghost" onClick={() => void act(() => payout({ data: { payoutId: p.id, status: "PAID" } }))}>Pago</Button>
                      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => void act(() => payout({ data: { payoutId: p.id, status: "REJECTED" } }))}>Rejeitar</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="auditoria" className="pt-4">
          <Card><CardHeader><CardTitle className="text-sm">Log imutável</CardTitle></CardHeader>
            <CardContent className="space-y-1.5 text-xs">
              {data!.audit.map((l) => (
                <div key={l.id} className="flex gap-2 rounded border border-border/40 p-2">
                  <span className="font-mono">{new Date(l.created_at).toLocaleString("pt-BR")}</span>
                  <span className="font-medium">{l.action}</span>
                  <span className="truncate text-muted-foreground">{l.entity_type} {l.entity_id}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

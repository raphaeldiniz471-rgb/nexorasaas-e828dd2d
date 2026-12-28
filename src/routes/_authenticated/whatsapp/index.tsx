import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { MessageCircle, Plus, Send, Settings2, FileText, Copy, ExternalLink, Zap, Link2, RotateCw, AlertCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  waListQueue, waCreateQueueItem, waListTemplates, waPrepareMessage,
  waMarkSent, waStats, waUpdateQueueStatus, waQuickSendWelcome, waPreviewWelcome,
} from "@/lib/whatsapp.functions";

export const Route = createFileRoute("/_authenticated/whatsapp/")({
  head: () => ({ meta: [
    { title: "WhatsApp — Nexora" },
    { name: "description", content: "Fila de atendimento e acompanhamento de mensagens." },
    { property: "og:title", content: "WhatsApp — Nexora" },
    { property: "og:description", content: "Fila de atendimento e acompanhamento de mensagens." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: WhatsAppDashboard,
});

const STATUS_LABEL: Record<string, string> = {
  novo: "Novo Cliente",
  pendente: "Mensagem Pendente",
  enviando: "Enviando",
  enviado: "Mensagem Enviada",
  aguardando: "Aguardando Resposta",
  finalizado: "Atendimento Finalizado",
  erro: "Erro",
  cancelado: "Cancelado",
};

const STATUS_COLOR: Record<string, string> = {
  novo: "bg-primary/15 text-primary",
  pendente: "bg-warning/15 text-warning",
  enviado: "bg-success/15 text-success",
  aguardando: "bg-primary/15 text-primary",
  finalizado: "bg-muted text-muted-foreground",
  erro: "bg-destructive/15 text-destructive",
};

function WhatsAppDashboard() {
  const qc = useQueryClient();
  const [range, setRange] = useState<"today" | "yesterday" | "7d" | "all">("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [q, setQ] = useState("");
  const [openNew, setOpenNew] = useState(false);
  const [sendTarget, setSendTarget] = useState<any>(null);
  const [welcomePreview, setWelcomePreview] = useState<
    | { queue_id: string; customer_name: string; message: string; phone: string; wa_link: string; resend: boolean }
    | null
  >(null);

  const listFn = useServerFn(waListQueue);
  const statsFn = useServerFn(waStats);
  const previewWelcome = useServerFn(waPreviewWelcome);
  const quickSend = useServerFn(waQuickSendWelcome);

  const previewMut = useMutation({
    mutationFn: (row: any) =>
      previewWelcome({ data: { queue_id: row.id } }).then((res) => ({
        queue_id: row.id,
        customer_name: res.customer_name,
        message: res.message,
        phone: res.phone,
        wa_link: res.wa_link,
        resend: row.status === "enviado" || row.status === "erro",
      })),
    onSuccess: (payload) => setWelcomePreview(payload),
    onError: (e: any) => toast.error("Não foi possível gerar o preview", { description: e?.message }),
  });

  const quickSendMut = useMutation({
    mutationFn: (queueId: string) => quickSend({ data: { queue_id: queueId } }),
    onSuccess: (res) => {
      toast.success(res.resent ? `Reenvio #${res.attempts} registrado` : "Boas-vindas enviada", {
        description: "Status atualizado para Mensagem Enviada.",
      });
      setWelcomePreview(null);
      qc.invalidateQueries({ queryKey: ["wa-queue"] });
      qc.invalidateQueries({ queryKey: ["wa-stats"] });
    },
    onError: (e: any) => {
      // O servidor já reverteu o status para 'erro' — apenas alerta o admin.
      toast.error("Falha no envio — status marcado como Erro", {
        description: e?.message ?? "O provedor não confirmou a entrega. Nenhum reenvio duplicado foi criado.",
        icon: <AlertCircle className="h-4 w-4" />,
      });
      qc.invalidateQueries({ queryKey: ["wa-queue"] });
      qc.invalidateQueries({ queryKey: ["wa-stats"] });
    },
  });

  const { data: rows = [] } = useQuery({
    queryKey: ["wa-queue", range, statusFilter, q],
    queryFn: () => listFn({ data: { range, status: statusFilter === "all" ? undefined : statusFilter, q: q || undefined } }),
  });
  const { data: stats } = useQuery({
    queryKey: ["wa-stats"],
    queryFn: () => statsFn(),
    refetchInterval: 30_000,
  });

  const kpis = useMemo(() => ([
    { label: "Compras do dia", value: stats?.purchases_today ?? 0 },
    { label: "Mensagens pendentes", value: stats?.pending ?? 0 },
    { label: "Mensagens enviadas hoje", value: stats?.sent_today ?? 0 },
    { label: "Taxa de envio", value: `${stats?.send_rate ?? 0}%` },
  ]), [stats]);

  return (
    <div className="nx-suite mx-auto max-w-7xl space-y-6">
      <div className="nx-suite-heading flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <MessageCircle className="h-6 w-6 text-success" />
            WhatsApp
          </h1>
          <p className="text-sm text-muted-foreground">Fila de atendimento e envio de mensagens.</p>
        </div>
        <div className="nx-suite-actions flex gap-2">
          <Button asChild variant="outline"><Link to="/whatsapp/templates"><FileText className="h-4 w-4 mr-2" />Templates</Link></Button>
          <Button asChild variant="outline"><Link to="/configuracoes/whatsapp"><Settings2 className="h-4 w-4 mr-2" />Configurações</Link></Button>
          <Button onClick={() => setOpenNew(true)}><Plus className="h-4 w-4 mr-2" />Nova compra</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {kpis.map((k) => (
          <Card key={k.label} className="p-4">
            <div className="text-xs text-muted-foreground">{k.label}</div>
            <div className="nx-suite-stat text-2xl font-semibold mt-2">{k.value}</div>
          </Card>
        ))}
      </div>

      <section className="nx-suite-band p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
          <div>
            <Label className="text-xs">Período</Label>
            <Select value={range} onValueChange={(v: any) => setRange(v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="today">Hoje</SelectItem>
                <SelectItem value="yesterday">Ontem</SelectItem>
                <SelectItem value="7d">Últimos 7 dias</SelectItem>
                <SelectItem value="all">Todos</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Status</Label>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                {Object.entries(STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="md:col-span-2">
            <Label className="text-xs">Buscar (nome/telefone)</Label>
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar..." />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground border-b border-border/40">
                <th className="py-2 pr-3">Cliente</th>
                <th className="py-2 pr-3">Telefone</th>
                <th className="py-2 pr-3">Produto</th>
                <th className="py-2 pr-3">Valor</th>
                <th className="py-2 pr-3">Data</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r: any) => {
                const isNew = r.status === "novo" || r.status === "pendente";
                const isError = r.status === "erro";
                const alreadySent = r.status === "enviado";
                const rowClass = isError
                  ? "bg-destructive/5 border-l-2 border-l-red-500"
                  : isNew
                    ? "bg-success/5 border-l-2 border-l-emerald-500"
                    : "";
                const busy = previewMut.isPending && previewMut.variables?.id === r.id;
                return (
                <tr key={r.id} className={`border-b border-border/20 hover:bg-muted/30 ${rowClass}`}>
                  <td className="py-2 pr-3 font-medium">{r.customer_name}</td>
                  <td className="py-2 pr-3">{r.phone}</td>
                  <td className="py-2 pr-3">{r.product ?? "—"}</td>
                  <td className="py-2 pr-3">{r.amount != null ? `R$ ${Number(r.amount).toFixed(2)}` : "—"}</td>
                  <td className="py-2 pr-3">{new Date(r.purchase_date).toLocaleDateString("pt-BR")}</td>
                  <td className="py-2 pr-3">
                    <Badge className={STATUS_COLOR[r.status] ?? "bg-muted"} variant="secondary">
                      {isError && <AlertCircle className="h-3 w-3 mr-1 inline" />}
                      {STATUS_LABEL[r.status] ?? r.status}
                    </Badge>
                  </td>
                  <td className="py-2 pr-3 text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        title="Copiar link público de agradecimento"
                        onClick={() => {
                          const url = `${window.location.origin}/obrigado/${r.id}`;
                          navigator.clipboard.writeText(url).catch(() => {});
                          toast.success("Link de agradecimento copiado", { description: url });
                        }}
                      >
                        <Link2 className="h-3 w-3" />
                      </Button>
                      {(alreadySent || isError) ? (
                        <Button
                          size="sm"
                          variant={isError ? "destructive" : "secondary"}
                          title={isError ? "Tentar novamente (reenvio, sem duplicar)" : "Reenviar boas-vindas (sem duplicar)"}
                          disabled={busy}
                          onClick={() => previewMut.mutate(r)}
                        >
                          <RotateCw className="h-3 w-3 mr-1" />Reenviar
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          title="Preview + envio do template de boas-vindas"
                          disabled={busy}
                          onClick={() => previewMut.mutate(r)}
                        >
                          <Zap className="h-3 w-3 mr-1" />Boas-vindas
                        </Button>
                      )}
                      <Button size="sm" onClick={() => setSendTarget(r)}>
                        <Send className="h-3 w-3 mr-1" />Enviar
                      </Button>
                    </div>
                  </td>
                </tr>
                );
              })}
              {rows.length === 0 && (
                <tr><td colSpan={7} className="py-8 text-center text-muted-foreground">Nenhuma compra na fila.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <NewPurchaseDialog open={openNew} onOpenChange={setOpenNew} onDone={() => { qc.invalidateQueries({ queryKey: ["wa-queue"] }); qc.invalidateQueries({ queryKey: ["wa-stats"] }); }} />
      <SendDialog item={sendTarget} onOpenChange={(o) => !o && setSendTarget(null)} onDone={() => { qc.invalidateQueries({ queryKey: ["wa-queue"] }); qc.invalidateQueries({ queryKey: ["wa-stats"] }); setSendTarget(null); }} />

      <Dialog open={!!welcomePreview} onOpenChange={(o) => !o && setWelcomePreview(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {welcomePreview?.resend ? <RotateCw className="h-4 w-4 text-warning" /> : <Zap className="h-4 w-4 text-success" />}
              {welcomePreview?.resend ? "Reenviar" : "Enviar"} boas-vindas · {welcomePreview?.customer_name}
            </DialogTitle>
          </DialogHeader>
          {welcomePreview && (
            <div className="space-y-3">
              <div className="text-xs text-muted-foreground">Preview · {welcomePreview.phone}</div>
              <Card className="p-3 bg-muted/40 max-h-72 overflow-y-auto">
                <pre className="whitespace-pre-wrap text-sm font-sans">{welcomePreview.message}</pre>
              </Card>
              {welcomePreview.resend && (
                <div className="text-xs text-warning dark:text-warning flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" />
                  Este é um reenvio. O registro existente será atualizado (sem duplicar).
                </div>
              )}
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setWelcomePreview(null)}>Cancelar</Button>
            <Button
              variant="outline"
              onClick={() => {
                if (!welcomePreview) return;
                navigator.clipboard.writeText(welcomePreview.message).catch(() => {});
                toast.success("Copiado");
              }}
            >
              <Copy className="h-4 w-4 mr-1" />Copiar
            </Button>
            <Button
              disabled={!welcomePreview || quickSendMut.isPending}
              onClick={() => {
                if (!welcomePreview) return;
                // Abrir a janela DENTRO do gesto do clique para não ser bloqueado.
                const win = window.open(welcomePreview.wa_link, "_blank", "noopener,noreferrer");
                if (!win) {
                  toast.error("Popup bloqueado", { description: "Permita popups deste site e tente novamente." });
                }
                quickSendMut.mutate(welcomePreview.queue_id);
              }}
            >
              <ExternalLink className="h-4 w-4 mr-1" />
              {welcomePreview?.resend ? "Confirmar reenvio" : "Confirmar e abrir WhatsApp"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function NewPurchaseDialog({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  const [f, setF] = useState({ customer_name: "", phone: "", product: "", amount: "" });
  const create = useServerFn(waCreateQueueItem);
  const m = useMutation({
    mutationFn: () => create({ data: {
      customer_name: f.customer_name,
      phone: f.phone,
      product: f.product || null,
      amount: f.amount ? Number(f.amount) : null,
    } }),
    onSuccess: () => { toast.success("Compra registrada na fila"); setF({ customer_name: "", phone: "", product: "", amount: "" }); onDone(); onOpenChange(false); },
    onError: (e: any) => toast.error(e.message),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Nova compra</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div><Label>Nome do cliente *</Label><Input value={f.customer_name} onChange={(e) => setF({ ...f, customer_name: e.target.value })} /></div>
          <div><Label>Telefone *</Label><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="(21) 99999-9999" /></div>
          <div><Label>Produto</Label><Input value={f.product} onChange={(e) => setF({ ...f, product: e.target.value })} /></div>
          <div><Label>Valor</Label><Input type="number" step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={() => m.mutate()} disabled={!f.customer_name || !f.phone || m.isPending}>Registrar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SendDialog({ item, onOpenChange, onDone }: { item: any; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  const listTpls = useServerFn(waListTemplates);
  const prepare = useServerFn(waPrepareMessage);
  const mark = useServerFn(waMarkSent);
  const updateStatus = useServerFn(waUpdateQueueStatus);

  const { data: templates = [] } = useQuery({
    queryKey: ["wa-templates-active"],
    queryFn: () => listTpls(),
    enabled: !!item,
  });

  const [templateId, setTemplateId] = useState<string>("");
  const [body, setBody] = useState<string>("");
  const [preview, setPreview] = useState<{ message: string; phone: string; waLink?: string } | null>(null);

  const buildPreview = useMutation({
    mutationFn: async () => {
      const res = await prepare({ data: {
        queue_id: item.id,
        template_id: templateId || null,
        override_body: body || null,
      } });
      return res;
    },
    onSuccess: (res) => setPreview({ message: res.message, phone: res.phone, waLink: res.result.waLink }),
    onError: (e: any) => toast.error(e.message),
  });

  const send = useMutation({
    mutationFn: async () => {
      if (!preview) throw new Error("Gere a pré-visualização primeiro");
      await navigator.clipboard.writeText(preview.message).catch(() => {});
      window.open(preview.waLink ?? `https://wa.me/${preview.phone}?text=${encodeURIComponent(preview.message)}`, "_blank");
      return { ok: true };
    },
  });

  const confirmSent = useMutation({
    mutationFn: async () => {
      if (!preview) return;
      await mark({ data: {
        queue_id: item.id,
        template_id: templateId || null,
        phone: preview.phone,
        message: preview.message,
        provider: "manual",
      } });
    },
    onSuccess: () => { toast.success("Registrado como enviado"); onDone(); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={!!item} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>Enviar mensagem — {item?.customer_name}</DialogTitle></DialogHeader>
        {item && (
          <div className="grid gap-3">
            <div className="grid grid-cols-3 gap-3 text-sm">
              <div><Label className="text-xs">Nome</Label><div>{item.customer_name}</div></div>
              <div><Label className="text-xs">Telefone</Label><div>{item.phone}</div></div>
              <div><Label className="text-xs">Produto</Label><div>{item.product ?? "—"}</div></div>
            </div>
            <div>
              <Label>Template</Label>
              <Select value={templateId} onValueChange={setTemplateId}>
                <SelectTrigger><SelectValue placeholder="Selecionar template..." /></SelectTrigger>
                <SelectContent>
                  {templates.filter((t: any) => t.is_active).map((t: any) => (
                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Mensagem (opcional — sobrescreve o template)</Label>
              <Textarea rows={5} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Ex: Olá {{primeiro_nome}}, obrigado pela compra de {{produto}}!" />
              <p className="text-xs text-muted-foreground mt-1">
                Variáveis: {"{{nome}}, {{primeiro_nome}}, {{telefone}}, {{produto}}, {{valor}}, {{data_compra}}, {{empresa}}"}
              </p>
            </div>
            <Button variant="outline" onClick={() => buildPreview.mutate()} disabled={buildPreview.isPending}>
              Gerar pré-visualização
            </Button>
            {preview && (
              <Card className="p-3 bg-muted/40">
                <div className="text-xs text-muted-foreground mb-1">Pré-visualização · {preview.phone}</div>
                <pre className="whitespace-pre-wrap text-sm">{preview.message}</pre>
              </Card>
            )}
          </div>
        )}
        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Fechar</Button>
          <Button variant="outline" onClick={() => updateStatus({ data: { id: item.id, status: "aguardando" } }).then(() => { toast.success("Status atualizado"); onDone(); })}>
            Marcar aguardando
          </Button>
          <Button variant="outline" disabled={!preview} onClick={() => { if (preview) { navigator.clipboard.writeText(preview.message); toast.success("Copiado"); } }}>
            <Copy className="h-4 w-4 mr-1" />Copiar
          </Button>
          <Button disabled={!preview} onClick={() => send.mutate()}>
            <ExternalLink className="h-4 w-4 mr-1" />Abrir WhatsApp
          </Button>
          <Button disabled={!preview || confirmSent.isPending} onClick={() => confirmSent.mutate()}>
            Marcar enviado
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

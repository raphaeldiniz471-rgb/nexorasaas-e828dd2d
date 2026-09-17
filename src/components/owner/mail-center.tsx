/**
 * NEXORA MAIL CENTER — interface exclusiva do proprietário.
 * Nenhum dado é simulado: tudo vem das funções server-side.
 */
import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Inbox, Send, Megaphone, FileEdit, CalendarClock, Tag, LayoutTemplate,
  BarChart3, Settings, Star, Archive, Trash2, RefreshCw, Loader2, Search,
  Mail, ArrowLeft, Plus, Eye, XCircle, Download,
} from "lucide-react";
import {
  mailList, mailThread, mailUpdateMessage, mailDeleteMessage, mailSend, mailReply,
  mailDrafts, mailSaveDraft, mailDeleteDraft, mailEvents, mailSaveEvent,
  mailTemplates, mailSaveTemplate, mailDeleteTemplate, mailAudiencePreview,
  mailSearchUsers, mailCampaigns, mailCampaignDetail, mailCampaignCreate,
  mailCampaignSendTest, mailCampaignCancel, mailMetrics, mailSettings,
  mailInboundEvents, mailReprocessInboundEvent,
  type MailFolder,
} from "@/lib/mail-center.functions";


type SectionKey =
  | "inbox" | "inbound" | "sent" | "campaigns" | "drafts" | "scheduled"
  | "events" | "templates" | "metrics" | "settings";

const NAV: { key: SectionKey; label: string; icon: typeof Inbox }[] = [
  { key: "inbox", label: "Caixa de entrada", icon: Inbox },
  { key: "inbound", label: "Entrada (eventos)", icon: Download },
  { key: "sent", label: "Enviados", icon: Send },
  { key: "campaigns", label: "Disparos", icon: Megaphone },
  { key: "drafts", label: "Rascunhos", icon: FileEdit },
  { key: "scheduled", label: "Agendados", icon: CalendarClock },
  { key: "events", label: "Eventos", icon: Tag },
  { key: "templates", label: "Templates", icon: LayoutTemplate },
  { key: "metrics", label: "Métricas", icon: BarChart3 },
  { key: "settings", label: "Configurações", icon: Settings },
];


const FOLDERS: { key: MailFolder; label: string }[] = [
  { key: "inbox", label: "Todos" },
  { key: "unread", label: "Não lidos" },
  { key: "read", label: "Lidos" },
  { key: "starred", label: "Favoritos" },
  { key: "archived", label: "Arquivados" },
  { key: "failed", label: "Com falha" },
];

const dt = (v: string | null) =>
  v ? new Date(v).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—";

const STATUS_LABEL: Record<string, string> = {
  draft: "Rascunho", scheduled: "Agendado", queued: "Na fila", sending: "Enviando",
  completed: "Concluído", completed_with_failures: "Concluído com falhas",
  failed: "Falhou", cancelled: "Cancelado",
};

export function MailCenter() {
  const [section, setSection] = useState<SectionKey>("inbox");
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
      <Card className="h-fit min-w-0 p-2 lg:sticky lg:top-4">
        <div className="px-3 py-3">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Nexora</p>
          <p className="font-semibold">Mail Center</p>
        </div>
        <nav className="grid grid-cols-1 gap-1">
          {NAV.map((n) => (
            <Button
              key={n.key}
              type="button"
              variant="ghost"
              onClick={() => setSection(n.key)}
              className={`h-auto w-full min-w-0 justify-start gap-2 px-3 py-2 text-left text-sm ${
                section === n.key
                  ? "bg-white/10 text-foreground hover:bg-white/10"
                  : "text-muted-foreground"
              }`}
            >
              <n.icon className="h-4 w-4 shrink-0" />
              <span className="min-w-0 whitespace-normal">{n.label}</span>
            </Button>
          ))}
        </nav>
      </Card>
      <div className="min-w-0">
        {section === "inbox" && <MailboxSection folderScope="inbox" />}
        {section === "inbound" && <InboundEventsSection />}
        {section === "sent" && <MailboxSection folderScope="sent" />}

        {section === "campaigns" && <CampaignsSection />}
        {section === "drafts" && <DraftsSection />}
        {section === "scheduled" && <CampaignsSection onlyScheduled />}
        {section === "events" && <EventsSection />}
        {section === "templates" && <TemplatesSection />}
        {section === "metrics" && <MetricsSection />}
        {section === "settings" && <SettingsSection />}
      </div>
    </div>
  );
}

/* ------------------------------ Caixa / Enviados --------------------------- */

function MailboxSection({ folderScope }: { folderScope: "inbox" | "sent" }) {
  const qc = useQueryClient();
  const listFn = useServerFn(mailList);
  const updateFn = useServerFn(mailUpdateMessage);
  const deleteFn = useServerFn(mailDeleteMessage);
  const [folder, setFolder] = useState<MailFolder>(folderScope === "sent" ? "sent" : "inbox");
  const [search, setSearch] = useState("");
  const [openThread, setOpenThread] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);

  const q = useQuery({
    queryKey: ["mail-list", folder, search],
    queryFn: () => listFn({ data: { folder, search } }),
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["mail-list"] });

  if (openThread) {
    return <ThreadView threadId={openThread} onBack={() => { setOpenThread(null); refresh(); }} />;
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:flex sm:items-center">
        <div className="relative min-w-0 sm:flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Pesquisar remetente, assunto ou conteúdo"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Button variant="outline" size="sm" onClick={refresh}>
          <RefreshCw className="h-4 w-4" />
        </Button>
        <Button className="col-span-2 w-full sm:col-span-1 sm:w-auto" size="sm" onClick={() => setComposing(true)}>
          <Plus className="mr-1 h-4 w-4" /> Novo e-mail
        </Button>
      </div>

      {folderScope === "inbox" && (
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {FOLDERS.map((f) => (
            <Button
              key={f.key}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFolder(f.key)}
              className={`min-w-0 justify-center text-xs ${
                folder === f.key
                  ? "border-white/20 bg-white/10"
                  : "border-white/10 text-muted-foreground"
              }`}
            >
              {f.label}
            </Button>
          ))}
        </div>
      )}

      {q.isLoading ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
      ) : q.isError ? (
        <Card className="p-6 text-sm text-red-400">Não foi possível carregar as mensagens.</Card>
      ) : !q.data?.messages.length ? (
        <Card className="p-10 text-center">
          <Mail className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">
            Nenhuma mensagem por aqui ainda.
          </p>
        </Card>
      ) : (
        <div className="space-y-2">
          {(q.data.messages as any[]).map((m) => (
            <Card
              key={m.id}
              className={`cursor-pointer p-4 transition hover:bg-white/[0.04] ${
                !m.is_read && m.direction === "inbound" ? "border-l-2 border-l-amber-400" : ""
              }`}
              onClick={async () => {
                if (m.direction === "inbound" && !m.is_read) {
                  await updateFn({ data: { id: m.id, is_read: true } });
                }
                if (m.thread_id) setOpenThread(m.thread_id);
              }}
            >
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {m.direction === "inbound"
                      ? m.sender_name || m.sender_email
                      : `Para ${m.recipient_email}`}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {m.direction === "inbound" ? m.sender_email : m.sender_email}
                  </p>
                  <p className="mt-1 truncate text-sm">{m.subject}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {(m.content_text ?? "").slice(0, 140)}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <span className="text-xs text-muted-foreground">{dt(m.created_at)}</span>
                  <div className="flex items-center gap-1">
                    {m.status === "failed" && <Badge variant="destructive">Falhou</Badge>}
                    <button
                      title="Favoritar"
                      onClick={async (e) => {
                        e.stopPropagation();
                        await updateFn({ data: { id: m.id, is_starred: !m.is_starred } });
                        refresh();
                      }}
                    >
                      <Star className={`h-4 w-4 ${m.is_starred ? "text-amber-400" : "text-muted-foreground"}`} />
                    </button>
                    <button
                      title="Arquivar"
                      onClick={async (e) => {
                        e.stopPropagation();
                        await updateFn({ data: { id: m.id, is_archived: !m.is_archived } });
                        refresh();
                      }}
                    >
                      <Archive className="h-4 w-4 text-muted-foreground" />
                    </button>
                    <button
                      title="Excluir"
                      onClick={async (e) => {
                        e.stopPropagation();
                        await deleteFn({ data: { id: m.id } });
                        toast.success("Mensagem excluída");
                        refresh();
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </button>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ComposerDialog open={composing} onOpenChange={setComposing} onSent={refresh} />
    </div>
  );
}

function ThreadView({ threadId, onBack }: { threadId: string; onBack: () => void }) {
  const threadFn = useServerFn(mailThread);
  const replyFn = useServerFn(mailReply);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const q = useQuery({ queryKey: ["mail-thread", threadId], queryFn: () => threadFn({ data: { threadId } }) });

  const lastInbound = useMemo(() => {
    const list = (q.data?.messages ?? []) as any[];
    return [...list].reverse().find((m) => m.direction === "inbound");
  }, [q.data]);

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}>
        <ArrowLeft className="mr-1 h-4 w-4" /> Voltar
      </Button>
      {q.isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <>
          <h2 className="text-lg font-semibold">{(q.data?.thread as any)?.subject ?? "Conversa"}</h2>
          <div className="space-y-3">
            {((q.data?.messages ?? []) as any[]).map((m) => (
              <Card
                key={m.id}
                className={`p-4 ${m.direction === "outbound" ? "border-white/10 bg-white/[0.04]" : ""}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    {m.direction === "outbound" ? "Nexora" : m.sender_name || m.sender_email}
                    {" · "}
                    {m.direction === "outbound" ? m.sender_email : m.sender_email}
                  </span>
                  <span>{dt(m.sent_at ?? m.received_at ?? m.created_at)}</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm">
                  {m.content_text || "(mensagem sem texto simples)"}
                </p>
              </Card>
            ))}
          </div>

          {lastInbound && (
            <Card className="p-4">
              <p className="text-sm font-medium">Responder como Nexora</p>
              <p className="mt-1 text-xs text-muted-foreground">
                A resposta sai pelo endereço oficial e continua nesta conversa.
              </p>
              <Textarea
                className="mt-3 min-h-[140px]"
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Escreva sua resposta"
              />
              <div className="mt-3 flex justify-end">
                <Button
                  disabled={sending || !reply.trim()}
                  onClick={async () => {
                    setSending(true);
                    try {
                      await replyFn({ data: { messageId: lastInbound.id, content: reply } });
                      toast.success("Resposta enviada");
                      setReply("");
                      await q.refetch();
                    } catch (e) {
                      toast.error((e as Error).message);
                    } finally {
                      setSending(false);
                    }
                  }}
                >
                  {sending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Send className="mr-1 h-4 w-4" />}
                  Enviar resposta
                </Button>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

/* -------------------------------- Compositor ------------------------------ */

function ComposerDialog({
  open, onOpenChange, onSent,
}: { open: boolean; onOpenChange: (v: boolean) => void; onSent: () => void }) {
  const sendFn = useServerFn(mailSend);
  const draftFn = useServerFn(mailSaveDraft);
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);

  const reset = () => { setTo(""); setSubject(""); setContent(""); setPreview(false); };

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) reset(); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto">
        <DialogHeader><DialogTitle>Novo e-mail</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Input placeholder="Destinatário" value={to} onChange={(e) => setTo(e.target.value)} />
          <Input placeholder="Assunto" value={subject} onChange={(e) => setSubject(e.target.value)} />
          {preview ? (
            <Card className="max-h-[320px] overflow-auto bg-[#0a0a0a] p-6">
              <p className="text-sm font-semibold">{subject || "(sem assunto)"}</p>
              <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{content}</p>
            </Card>
          ) : (
            <Textarea
              className="min-h-[220px]"
              placeholder="Mensagem"
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
          )}
        </div>
        <DialogFooter className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
          <Button variant="ghost" onClick={() => { onOpenChange(false); reset(); }}>Descartar</Button>
          <Button variant="outline" onClick={() => setPreview((v) => !v)}>
            <Eye className="mr-1 h-4 w-4" /> {preview ? "Editar" : "Visualizar"}
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await draftFn({ data: { recipient: to, subject, content } });
                toast.success("Rascunho salvo");
                onOpenChange(false); reset();
              } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
            }}
          >
            Salvar rascunho
          </Button>
          <Button
            disabled={busy || !to.trim() || !subject.trim()}
            onClick={async () => {
              setBusy(true);
              try {
                await sendFn({ data: { to, subject, content } });
                toast.success("E-mail enviado");
                onOpenChange(false); reset(); onSent();
              } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
            }}
          >
            {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Send className="mr-1 h-4 w-4" />} Enviar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* --------------------------------- Disparos -------------------------------- */

function CampaignsSection({ onlyScheduled }: { onlyScheduled?: boolean }) {
  const qc = useQueryClient();
  const listFn = useServerFn(mailCampaigns);
  const cancelFn = useServerFn(mailCampaignCancel);
  const detailFn = useServerFn(mailCampaignDetail);
  const [creating, setCreating] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["mail-campaigns"],
    queryFn: () => listFn(),
    refetchInterval: 15_000,
  });
  const detail = useQuery({
    queryKey: ["mail-campaign", detailId],
    queryFn: () => {
      if (!detailId) throw new Error("Disparo não selecionado");
      return detailFn({ data: { id: detailId } });
    },
    enabled: Boolean(detailId),
  });

  const rows = ((q.data?.campaigns ?? []) as any[]).filter((c) =>
    onlyScheduled ? c.status === "scheduled" : true,
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <h2 className="min-w-0 text-lg font-semibold">{onlyScheduled ? "Agendados" : "Histórico de disparos"}</h2>
        <Button className="w-full sm:w-auto" size="sm" onClick={() => setCreating(true)}>
          <Plus className="mr-1 h-4 w-4" /> Novo disparo
        </Button>
      </div>

      {q.isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : q.isError ? (
        <Card className="space-y-3 p-6 text-center">
          <p className="text-sm text-destructive">Não foi possível carregar o histórico de disparos.</p>
          <Button variant="outline" size="sm" onClick={() => q.refetch()}>
            <RefreshCw className="mr-1 h-4 w-4" /> Tentar novamente
          </Button>
        </Card>
      ) : !rows.length ? (
        <Card className="p-6 text-center text-sm text-muted-foreground sm:p-10">
          Nenhum disparo {onlyScheduled ? "agendado" : "registrado"} ainda.
        </Card>
      ) : (
        <div className="space-y-2">
          {rows.map((c) => (
            <Card key={c.id} className="p-4">
               <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{c.subject}</p>
                  <p className="text-xs text-muted-foreground">
                    {c.mail_events?.name ?? "Sem evento"} ·{" "}
                    {c.audience_type === "all" ? "Todos os usuários" : c.audience_type === "admins" ? "Administradores" : "Usuário específico"}
                    {" · "}{dt(c.created_at)}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {c.recipient_count} destinatários · {c.sent_count} enviados · {c.failed_count} falhas
                    {c.scheduled_at ? ` · agendado para ${dt(c.scheduled_at)}` : ""}
                  </p>
                </div>
                 <div className="flex min-w-0 flex-wrap items-center gap-2 sm:justify-end">
                  <Badge variant={c.status === "failed" ? "destructive" : "secondary"}>
                    {STATUS_LABEL[c.status] ?? c.status}
                  </Badge>
                  <Button variant="outline" size="sm" onClick={() => setDetailId(c.id)}>Detalhes</Button>
                  {["draft", "scheduled", "queued"].includes(c.status) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={async () => {
                        try {
                          await cancelFn({ data: { id: c.id } });
                          toast.success("Disparo cancelado");
                          qc.invalidateQueries({ queryKey: ["mail-campaigns"] });
                        } catch (e) { toast.error((e as Error).message); }
                      }}
                    >
                      <XCircle className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <NewCampaignDialog open={creating} onOpenChange={setCreating} />

      <Dialog open={Boolean(detailId)} onOpenChange={(v) => !v && setDetailId(null)}>
         <DialogContent className="max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto">
          <DialogHeader><DialogTitle>Detalhes do disparo</DialogTitle></DialogHeader>
          {detail.isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <div className="space-y-3 text-sm">
              <p className="font-medium">{(detail.data?.campaign as any)?.subject}</p>
              <p className="text-xs text-muted-foreground">
                {STATUS_LABEL[(detail.data?.campaign as any)?.status] ?? ""} ·{" "}
                {(detail.data?.campaign as any)?.sent_count} enviados ·{" "}
                {(detail.data?.campaign as any)?.failed_count} falhas
              </p>
              <div className="max-h-[300px] space-y-1 overflow-auto">
                {((detail.data?.recipients ?? []) as any[]).map((r) => (
                  <div key={r.email} className="flex items-center justify-between gap-2 rounded border border-white/5 px-3 py-2 text-xs">
                    <span className="truncate">{r.email}</span>
                    <span className="text-muted-foreground">
                      {r.status === "sent" ? `enviado ${dt(r.sent_at)}` : r.status === "failed" ? "falhou" : r.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function NewCampaignDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const qc = useQueryClient();
  const eventsFn = useServerFn(mailEvents);
  const templatesFn = useServerFn(mailTemplates);
  const previewFn = useServerFn(mailAudiencePreview);
  const searchFn = useServerFn(mailSearchUsers);
  const createFn = useServerFn(mailCampaignCreate);
  const testFn = useServerFn(mailCampaignSendTest);
  const draftFn = useServerFn(mailSaveDraft);

  const [eventId, setEventId] = useState<string>("");
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");
  const [audience, setAudience] = useState<"all" | "user" | "admins">("all");
  const [userQuery, setUserQuery] = useState("");
  const [audienceUserId, setAudienceUserId] = useState<string | null>(null);
  const [scheduledAt, setScheduledAt] = useState("");
  const [preview, setPreview] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  const events = useQuery({ queryKey: ["mail-events"], queryFn: () => eventsFn(), enabled: open });
  const templates = useQuery({ queryKey: ["mail-templates"], queryFn: () => templatesFn(), enabled: open });
  const audiencePreview = useQuery({
    queryKey: ["mail-audience", audience, audienceUserId],
    queryFn: () => previewFn({ data: { audienceType: audience, audienceUserId } }),
    enabled: open && (audience !== "user" || Boolean(audienceUserId)),
  });
  const users = useQuery({
    queryKey: ["mail-users", userQuery],
    queryFn: () => searchFn({ data: { query: userQuery } }),
    enabled: open && audience === "user" && userQuery.trim().length >= 2,
  });

  const submit = async (mode: "now" | "schedule" | "draft") => {
    setBusy(true);
    try {
      await createFn({
        data: {
          eventId: eventId || null,
          subject, content, audienceType: audience,
          audienceUserId, mode,
          scheduledAt: mode === "schedule" ? scheduledAt : null,
        },
      });
      toast.success(
        mode === "now" ? "Disparo iniciado" : mode === "schedule" ? "Disparo agendado" : "Rascunho salvo",
      );
      qc.invalidateQueries({ queryKey: ["mail-campaigns"] });
      setConfirm(false);
      onOpenChange(false);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
         <DialogContent className="max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto">
          <DialogHeader><DialogTitle>Novo disparo</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-xs text-muted-foreground">Evento</p>
                <Select value={eventId} onValueChange={setEventId}>
                  <SelectTrigger><SelectValue placeholder="Selecione o evento" /></SelectTrigger>
                  <SelectContent>
                    {((events.data?.events ?? []) as any[])
                      .filter((e) => e.is_active)
                      .map((e) => <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <p className="mb-1 text-xs text-muted-foreground">Público</p>
                <Select value={audience} onValueChange={(v) => setAudience(v as typeof audience)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os usuários</SelectItem>
                    <SelectItem value="user">Usuário específico</SelectItem>
                    <SelectItem value="admins">Administradores</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {audience === "user" && (
              <div>
                <Input
                  placeholder="Pesquisar por e-mail"
                  value={userQuery}
                  onChange={(e) => { setUserQuery(e.target.value); setAudienceUserId(null); }}
                />
                <div className="mt-2 space-y-1">
                  {((users.data?.users ?? []) as any[]).map((u) => (
                    <button
                      key={u.id}
                      onClick={() => { setAudienceUserId(u.id); setUserQuery(u.email); }}
                      className={`block w-full rounded border px-3 py-2 text-left text-xs ${
                        audienceUserId === u.id ? "border-white/30 bg-white/10" : "border-white/5"
                      }`}
                    >
                      {u.email}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {Boolean((templates.data?.templates ?? []).length) && (
              <div>
                <p className="mb-1 text-xs text-muted-foreground">Usar template</p>
                <Select
                  onValueChange={(id) => {
                    const t = ((templates.data?.templates ?? []) as any[]).find((x) => x.id === id);
                    if (t) { setSubject(t.subject); setContent(t.content); }
                  }}
                >
                  <SelectTrigger><SelectValue placeholder="Nenhum" /></SelectTrigger>
                  <SelectContent>
                    {((templates.data?.templates ?? []) as any[]).map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <Input placeholder="Assunto do e-mail" value={subject} onChange={(e) => setSubject(e.target.value)} />
            {preview ? (
              <Card className="max-h-[300px] overflow-auto bg-[#0a0a0a] p-6">
                <p className="text-sm font-semibold">{subject || "(sem assunto)"}</p>
                <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{content}</p>
              </Card>
            ) : (
              <Textarea
                className="min-h-[200px]"
                placeholder="Mensagem"
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-xs text-muted-foreground">Agendar envio (opcional)</p>
                <Input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
              </div>
              <div className="self-end text-xs text-muted-foreground">
                {audiencePreview.data
                  ? `${audiencePreview.data.count} destinatário(s) elegível(is)`
                  : "Calculando público…"}
              </div>
            </div>
          </div>

           <DialogFooter className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
            <Button variant="outline" onClick={() => setPreview((v) => !v)}>
              <Eye className="mr-1 h-4 w-4" /> {preview ? "Editar" : "Visualizar e-mail"}
            </Button>
            <Button
              variant="outline"
              disabled={busy || !subject.trim()}
              onClick={async () => {
                setBusy(true);
                try {
                  const r = await testFn({ data: { subject, content } });
                  toast.success(`Teste enviado para ${r.to}`);
                } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
              }}
            >
              Enviar teste
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await draftFn({
                    data: {
                      subject, content, eventId: eventId || null,
                      audienceType: audience, audienceUserId,
                    },
                  });
                  toast.success("Rascunho salvo");
                  qc.invalidateQueries({ queryKey: ["mail-drafts"] });
                  onOpenChange(false);
                } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
              }}
            >
              Salvar rascunho
            </Button>
            {scheduledAt ? (
              <Button disabled={busy} onClick={() => submit("schedule")}>
                <CalendarClock className="mr-1 h-4 w-4" /> Agendar envio
              </Button>
            ) : (
              <Button disabled={busy || !subject.trim() || !content.trim()} onClick={() => setConfirm(true)}>
                <Send className="mr-1 h-4 w-4" /> Enviar agora
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirm} onOpenChange={setConfirm}>
         <DialogContent className="max-h-[90dvh] w-[calc(100%-1.5rem)] overflow-y-auto">
          <DialogHeader><DialogTitle>Confirmar disparo</DialogTitle></DialogHeader>
          <div className="space-y-2 text-sm">
            <p><span className="text-muted-foreground">Evento:</span>{" "}
              {((events.data?.events ?? []) as any[]).find((e) => e.id === eventId)?.name ?? "Sem evento"}</p>
            <p><span className="text-muted-foreground">Assunto:</span> {subject}</p>
            <p><span className="text-muted-foreground">Público:</span>{" "}
              {audience === "all" ? "Todos os usuários" : audience === "admins" ? "Administradores" : "Usuário específico"}</p>
            <p className="font-medium">
              Você está prestes a enviar este e-mail para {audiencePreview.data?.count ?? 0} usuário(s).
            </p>
            <Card className="max-h-[180px] overflow-auto p-4 text-xs text-muted-foreground whitespace-pre-wrap">
              {content.slice(0, 600)}
            </Card>
          </div>
           <DialogFooter className="grid grid-cols-1 gap-2 sm:flex">
            <Button variant="ghost" onClick={() => setConfirm(false)}>Cancelar</Button>
            <Button disabled={busy} onClick={() => submit("now")}>
              {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null} Confirmar e enviar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* -------------------------------- Rascunhos ------------------------------- */

function DraftsSection() {
  const qc = useQueryClient();
  const listFn = useServerFn(mailDrafts);
  const saveFn = useServerFn(mailSaveDraft);
  const delFn = useServerFn(mailDeleteDraft);
  const sendFn = useServerFn(mailSend);
  const q = useQuery({ queryKey: ["mail-drafts"], queryFn: () => listFn() });
  const [editing, setEditing] = useState<any | null>(null);

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Rascunhos</h2>
      {q.isLoading ? <Skeleton className="h-24 w-full" /> : !q.data?.drafts.length ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">Nenhum rascunho salvo.</Card>
      ) : (
        <div className="space-y-2">
          {(q.data.drafts as any[]).map((d) => (
             <Card key={d.id} className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{d.subject || "(sem assunto)"}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {d.recipient ? `Para ${d.recipient}` : d.audience_type ? "Disparo" : "Sem destinatário"} · {dt(d.updated_at)}
                </p>
              </div>
               <div className="flex min-w-0 flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setEditing(d)}>Continuar</Button>
                <Button
                  variant="ghost" size="sm"
                  onClick={async () => {
                    await delFn({ data: { id: d.id } });
                    qc.invalidateQueries({ queryKey: ["mail-drafts"] });
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={Boolean(editing)} onOpenChange={(v) => !v && setEditing(null)}>
         <DialogContent className="max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto">
          <DialogHeader><DialogTitle>Rascunho</DialogTitle></DialogHeader>
          {editing && (
            <div className="space-y-3">
              <Input
                placeholder="Destinatário"
                value={editing.recipient ?? ""}
                onChange={(e) => setEditing({ ...editing, recipient: e.target.value })}
              />
              <Input
                placeholder="Assunto"
                value={editing.subject ?? ""}
                onChange={(e) => setEditing({ ...editing, subject: e.target.value })}
              />
              <Textarea
                className="min-h-[200px]"
                value={editing.content ?? ""}
                onChange={(e) => setEditing({ ...editing, content: e.target.value })}
              />
            </div>
          )}
           <DialogFooter className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
            <Button
              variant="outline"
              onClick={async () => {
                await saveFn({
                  data: {
                    id: editing.id, recipient: editing.recipient, subject: editing.subject,
                    content: editing.content,
                  },
                });
                toast.success("Rascunho atualizado");
                qc.invalidateQueries({ queryKey: ["mail-drafts"] });
                setEditing(null);
              }}
            >
              Salvar
            </Button>
            <Button
              disabled={!editing?.recipient || !editing?.subject}
              onClick={async () => {
                try {
                  await sendFn({
                    data: {
                      to: editing.recipient, subject: editing.subject,
                      content: editing.content, draftId: editing.id,
                    },
                  });
                  toast.success("E-mail enviado");
                  qc.invalidateQueries({ queryKey: ["mail-drafts"] });
                  setEditing(null);
                } catch (e) { toast.error((e as Error).message); }
              }}
            >
              <Send className="mr-1 h-4 w-4" /> Enviar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* --------------------------------- Eventos -------------------------------- */

function EventsSection() {
  const qc = useQueryClient();
  const listFn = useServerFn(mailEvents);
  const saveFn = useServerFn(mailSaveEvent);
  const q = useQuery({ queryKey: ["mail-events"], queryFn: () => listFn() });
  const [form, setForm] = useState({ name: "", category: "comunicado", description: "" });

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Eventos</h2>
      <Card className="space-y-3 p-4">
        <p className="text-sm font-medium">Criar evento</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input placeholder="Nome" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input placeholder="Categoria" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          <Input placeholder="Descrição" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <Button
          size="sm"
          onClick={async () => {
            try {
              await saveFn({ data: { name: form.name, category: form.category, description: form.description } });
              toast.success("Evento criado");
              setForm({ name: "", category: "comunicado", description: "" });
              qc.invalidateQueries({ queryKey: ["mail-events"] });
            } catch (e) { toast.error((e as Error).message); }
          }}
        >
          <Plus className="mr-1 h-4 w-4" /> Criar evento
        </Button>
      </Card>

      {q.isLoading ? <Skeleton className="h-24 w-full" /> : (
        <div className="space-y-2">
          {((q.data?.events ?? []) as any[]).map((e) => (
             <Card key={e.id} className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div>
                <p className="text-sm font-medium">{e.name}</p>
                <p className="text-xs text-muted-foreground">{e.category} · {e.description ?? "sem descrição"}</p>
              </div>
              <Button
                variant="outline" size="sm"
                onClick={async () => {
                  await saveFn({
                    data: { id: e.id, name: e.name, category: e.category, description: e.description, is_active: !e.is_active },
                  });
                  qc.invalidateQueries({ queryKey: ["mail-events"] });
                }}
              >
                {e.is_active ? "Desativar" : "Ativar"}
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------- Templates ------------------------------- */

function TemplatesSection() {
  const qc = useQueryClient();
  const listFn = useServerFn(mailTemplates);
  const saveFn = useServerFn(mailSaveTemplate);
  const delFn = useServerFn(mailDeleteTemplate);
  const q = useQuery({ queryKey: ["mail-templates"], queryFn: () => listFn() });
  const [form, setForm] = useState<{ id?: string; name: string; category: string; subject: string; content: string }>({
    name: "", category: "", subject: "", content: "",
  });

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Templates</h2>
      <Card className="space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Input placeholder="Nome do modelo" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input placeholder="Categoria" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
        </div>
        <Input placeholder="Assunto" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
        <Textarea className="min-h-[160px]" placeholder="Conteúdo" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
         <div className="grid grid-cols-1 gap-2 sm:flex">
          <Button
            size="sm"
            onClick={async () => {
              try {
                await saveFn({ data: form });
                toast.success(form.id ? "Modelo atualizado" : "Modelo criado");
                setForm({ name: "", category: "", subject: "", content: "" });
                qc.invalidateQueries({ queryKey: ["mail-templates"] });
              } catch (e) { toast.error((e as Error).message); }
            }}
          >
            {form.id ? "Salvar modelo" : "Criar modelo"}
          </Button>
          {form.id && (
            <Button variant="ghost" size="sm" onClick={() => setForm({ name: "", category: "", subject: "", content: "" })}>
              Cancelar edição
            </Button>
          )}
        </div>
      </Card>

      {q.isLoading ? <Skeleton className="h-24 w-full" /> : !q.data?.templates.length ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">Nenhum modelo criado.</Card>
      ) : (
        <div className="space-y-2">
          {(q.data.templates as any[]).map((t) => (
             <Card key={t.id} className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{t.name}</p>
                <p className="truncate text-xs text-muted-foreground">{t.subject}</p>
              </div>
               <div className="grid grid-cols-2 gap-2 sm:flex">
                <Button variant="outline" size="sm" onClick={() => setForm({ id: t.id, name: t.name, category: t.category ?? "", subject: t.subject, content: t.content })}>
                  Editar
                </Button>
                <Button
                  variant="outline" size="sm"
                  onClick={async () => {
                    await saveFn({ data: { name: `${t.name} (cópia)`, category: t.category, subject: t.subject, content: t.content } });
                    qc.invalidateQueries({ queryKey: ["mail-templates"] });
                  }}
                >
                  Duplicar
                </Button>
                <Button
                  variant="ghost" size="sm"
                  onClick={async () => {
                    await delFn({ data: { id: t.id } });
                    qc.invalidateQueries({ queryKey: ["mail-templates"] });
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* --------------------------- Métricas / Configuração ---------------------- */

function MetricsSection() {
  const fn = useServerFn(mailMetrics);
  const q = useQuery({ queryKey: ["mail-metrics"], queryFn: () => fn() });
  if (q.isLoading) return <Skeleton className="h-32 w-full" />;
  const d = q.data;
  if (!d) return <Card className="p-6 text-sm text-red-400">Não foi possível carregar as métricas.</Card>;
  const blocks: [string, [string, number][]][] = [
    ["Disparos", [["Campanhas", d.campaigns.total], ["Destinatários", d.campaigns.recipients], ["Enviados", d.campaigns.sent], ["Falhas", d.campaigns.failed]]],
    ["Conversas", [["Recebidos", d.messages.received], ["Não lidos", d.messages.unread], ["Respostas enviadas", d.messages.sent], ["Falhas", d.messages.failed]]],
    ["Automáticos", [["Enviados", d.transactional.sent], ["Na fila", d.transactional.pending], ["Falhas", d.transactional.failed]]],
  ];
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Métricas</h2>
      {blocks.map(([title, items]) => (
        <Card key={title} className="p-4">
          <p className="text-sm font-medium">{title}</p>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {items.map(([label, value]) => (
              <div key={label} className="rounded-lg border border-white/5 p-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-lg font-semibold">{value}</p>
              </div>
            ))}
          </div>
        </Card>
      ))}
      <p className="text-xs text-muted-foreground">{d.note}</p>
    </div>
  );
}

function SettingsSection() {
  const fn = useServerFn(mailSettings);
  const q = useQuery({ queryKey: ["mail-settings"], queryFn: () => fn() });
  if (q.isLoading) return <Skeleton className="h-32 w-full" />;
  const d = q.data;
  if (!d) return <Card className="p-6 text-sm text-red-400">Não foi possível carregar as configurações.</Card>;
  const rows: [string, string][] = [
    ["Endereço oficial", d.officialAddress],
    ["Envio", d.providerConfigured ? "Ativo" : "Pendente de configuração"],
    ["Recebimento", d.inboundConfigured ? "Ativo" : "Pendente: falta o segredo do webhook de entrada"],
    ["Endereço do webhook de entrada", d.inboundEndpoint],
    ["Processamento de disparos", d.dispatchEndpoint],
  ];
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Configurações</h2>
      <Card className="divide-y divide-white/5">
        {rows.map(([label, value]) => (
           <div key={label} className="grid grid-cols-1 gap-1 p-4 text-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-2">
            <span className="text-muted-foreground">{label}</span>
             <span className="min-w-0 break-all font-medium sm:text-right">{value}</span>
          </div>
        ))}
      </Card>
      <p className="text-xs text-muted-foreground">
        As credenciais de envio ficam somente no servidor e nunca aparecem aqui.
      </p>
    </div>
  );
}

/* --------------------------- Entrada (eventos) ----------------------------- */

const INBOUND_STATUS: Record<string, string> = {
  pending: "Aguardando",
  processed: "Processado",
  duplicate: "Duplicado",
  ignored: "Ignorado",
  failed: "Falhou",
};

type InboundEventRow = {
  id: string;
  event_id: string;
  event_type: string;
  message_id: string | null;
  from_email: string;
  from_name: string | null;
  to_emails: string[] | null;
  subject: string | null;
  received_at: string;
  status: string;
  attempts: number;
  error: string | null;
  processed_at: string | null;
};

function InboundEventsSection() {
  const qc = useQueryClient();
  const list = useServerFn(mailInboundEvents);
  const reprocess = useServerFn(mailReprocessInboundEvent);
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["mail-inbound", status, search],
    queryFn: () => list({ data: { status, search, limit: 100 } }),
    refetchInterval: 15_000,
  });

  const rows = (query.data?.events ?? []) as InboundEventRow[];

  const onReprocess = async (id: string) => {
    setBusy(id);
    try {
      await reprocess({ data: { id } });
      toast.success("Evento reprocessado.");
      await qc.invalidateQueries({ queryKey: ["mail-inbound"] });
      await qc.invalidateQueries({ queryKey: ["mail-list"] });
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card className="min-w-0 p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <div className="min-w-0">
          <p className="font-semibold">Entrada (eventos)</p>
          <p className="text-xs text-muted-foreground">
            Cada e-mail recebido pelo provedor é registrado aqui antes de virar mensagem.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => query.refetch()}
          disabled={query.isFetching}
        >
          {query.isFetching ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
        </Button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="col-span-2 flex min-w-0 items-center gap-2 rounded-md border border-white/10 px-2 sm:col-span-1">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar remetente ou assunto"
            className="border-0 bg-transparent px-0 focus-visible:ring-0"
          />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="col-span-2 sm:col-span-1">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os status</SelectItem>
            <SelectItem value="pending">Aguardando</SelectItem>
            <SelectItem value="processed">Processado</SelectItem>
            <SelectItem value="duplicate">Duplicado</SelectItem>
            <SelectItem value="failed">Falhou</SelectItem>
            <SelectItem value="ignored">Ignorado</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="mt-4 grid gap-2">
        {query.isLoading && <Skeleton className="h-20 w-full" />}
        {query.isError && (
          <div className="grid gap-2 rounded-md border border-white/10 p-4 text-sm">
            <p>Não foi possível carregar os eventos recebidos.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => query.refetch()}>
              Tentar novamente
            </Button>
          </div>
        )}
        {!query.isLoading && !query.isError && rows.length === 0 && (
          <p className="rounded-md border border-white/10 p-4 text-sm text-muted-foreground">
            Nenhum e-mail recebido ainda.
          </p>
        )}
        {rows.map((row) => (
          <div key={row.id} className="grid min-w-0 gap-1 rounded-md border border-white/10 p-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Badge variant="outline" className="shrink-0">
                {INBOUND_STATUS[row.status] ?? row.status}
              </Badge>
              <span className="min-w-0 break-words text-sm font-medium">
                {row.subject?.trim() || "(sem assunto)"}
              </span>
            </div>
            <p className="break-words text-xs text-muted-foreground">
              De {row.from_email} para {(row.to_emails ?? []).join(", ") || "—"}
            </p>
            <p className="text-xs text-muted-foreground">
              Recebido em {dt(row.received_at)}
              {row.attempts > 0 ? ` · tentativas: ${row.attempts}` : ""}
            </p>
            {row.error && (
              <p className="break-words text-xs text-red-400">Erro: {row.error}</p>
            )}
            {(row.status === "failed" || row.status === "pending") && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-1 w-full sm:w-auto"
                disabled={busy === row.id}
                onClick={() => onReprocess(row.id)}
              >
                {busy === row.id ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="mr-2 h-4 w-4" />
                )}
                Reprocessar
              </Button>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}

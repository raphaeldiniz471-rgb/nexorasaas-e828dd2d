import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { PageShell } from "@/components/page-shell";
import { Plus, Trash2, Calendar as CalIcon, MapPin, Sparkles, AlertTriangle, CheckCircle2, Clock, Loader2, Copy, RefreshCw, Link as LinkIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { getAgendaInsights } from "@/lib/agenda-ai.functions";
import { getMyCalendarFeed, rotateMyCalendarFeed } from "@/lib/calendar-feed.functions";

export const Route = createFileRoute("/_authenticated/agendamentos")({ component: Agendamentos });

type Appointment = {
  id: string; title: string; starts_at: string; ends_at: string | null;
  location: string | null; description: string | null;
  status: "pending" | "in_progress" | "completed";
  priority: "low" | "medium" | "high" | "urgent";
  category: string | null; all_day: boolean;
};

const PRIORITY_STYLE: Record<string, string> = {
  low: "bg-slate-500/15 text-slate-300",
  medium: "bg-sky-500/15 text-sky-300",
  high: "bg-amber-500/15 text-amber-300",
  urgent: "bg-rose-500/15 text-rose-300",
};
const STATUS_STYLE: Record<string, string> = {
  pending: "bg-violet-500/15 text-violet-300",
  in_progress: "bg-amber-500/15 text-amber-300",
  completed: "bg-emerald-500/15 text-emerald-300",
};
const STATUS_LABEL: Record<string, string> = { pending: "Pendente", in_progress: "Em andamento", completed: "Concluído" };
const PRIORITY_LABEL: Record<string, string> = { low: "Baixa", medium: "Média", high: "Alta", urgent: "Urgente" };

function Agendamentos() {
  const qc = useQueryClient();
  const { data: items = [] } = useQuery({
    queryKey: ["appointments"],
    queryFn: async () => {
      const { data, error } = await supabase.from("appointments").select("*").order("starts_at", { ascending: true });
      if (error) throw error;
      return data as Appointment[];
    },
    staleTime: 3 * 60_000,
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: Appointment["status"] }) => {
      const { error } = await supabase.from("appointments").update({
        status, completed_at: status === "completed" ? new Date().toISOString() : null,
      }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["appointments"] }),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("appointments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["appointments"] }); toast.success("Excluído"); },
  });

  return (
    <PageShell title="Agenda" description="Calendário, prioridades e IA de produtividade." actions={<div className="flex gap-2"><SubscribeButton /><NewApptDialog /></div>}>
      <Tabs defaultValue="calendar" className="space-y-4">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="calendar">Calendário</TabsTrigger>
          <TabsTrigger value="today">Hoje</TabsTrigger>
          <TabsTrigger value="board">Status</TabsTrigger>
          <TabsTrigger value="ai"><Sparkles className="h-3.5 w-3.5 mr-1" />IA</TabsTrigger>
        </TabsList>

        <TabsContent value="calendar"><CalendarView items={items} /></TabsContent>
        <TabsContent value="today"><TodayList items={items} onStatus={(id, s) => setStatus.mutate({ id, status: s })} onDelete={(id) => del.mutate(id)} /></TabsContent>
        <TabsContent value="board"><StatusBoard items={items} onStatus={(id, s) => setStatus.mutate({ id, status: s })} /></TabsContent>
        <TabsContent value="ai"><AIPanel /></TabsContent>
      </Tabs>
    </PageShell>
  );
}

/* ---------- CALENDAR MONTH GRID ---------- */
function CalendarView({ items }: { items: Appointment[] }) {
  const [cursor, setCursor] = useState(() => { const d = new Date(); d.setDate(1); return d; });
  const monthLabel = cursor.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  const days = useMemo(() => {
    const first = new Date(cursor); first.setDate(1);
    const startOffset = first.getDay(); // 0 sun
    const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    const cells: { date: Date; inMonth: boolean }[] = [];
    for (let i = 0; i < startOffset; i++) {
      const d = new Date(first); d.setDate(d.getDate() - (startOffset - i)); cells.push({ date: d, inMonth: false });
    }
    for (let i = 1; i <= daysInMonth; i++) cells.push({ date: new Date(cursor.getFullYear(), cursor.getMonth(), i), inMonth: true });
    while (cells.length % 7 !== 0 || cells.length < 42) {
      const last = cells[cells.length - 1].date; const d = new Date(last); d.setDate(d.getDate() + 1);
      cells.push({ date: d, inMonth: d.getMonth() === cursor.getMonth() });
      if (cells.length >= 42) break;
    }
    return cells;
  }, [cursor]);

  const byDay = useMemo(() => {
    const m = new Map<string, Appointment[]>();
    items.forEach((a) => {
      const k = new Date(a.starts_at).toDateString();
      m.set(k, [...(m.get(k) ?? []), a]);
    });
    return m;
  }, [items]);

  const today = new Date().toDateString();

  return (
    <div className="rounded-2xl border border-border/60 bg-card/60 p-3 sm:p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="font-semibold capitalize">{monthLabel}</div>
        <div className="flex gap-1">
          <Button size="icon" variant="ghost" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}><ChevronLeft className="h-4 w-4" /></Button>
          <Button size="sm" variant="outline" onClick={() => { const d = new Date(); d.setDate(1); setCursor(d); }}>Hoje</Button>
          <Button size="icon" variant="ghost" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}><ChevronRight className="h-4 w-4" /></Button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-px text-[10px] sm:text-xs text-muted-foreground mb-1">
        {["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"].map(d => <div key={d} className="px-1 py-1 text-center font-medium">{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-px bg-border/30 rounded-lg overflow-hidden">
        {days.map((cell, i) => {
          const k = cell.date.toDateString();
          const evs = byDay.get(k) ?? [];
          const isToday = k === today;
          return (
            <div key={i} className={`min-h-[70px] sm:min-h-[100px] bg-card/80 p-1 sm:p-1.5 flex flex-col gap-0.5 ${cell.inMonth ? "" : "opacity-40"}`}>
              <div className={`text-[10px] sm:text-xs font-medium ${isToday ? "h-5 w-5 rounded-full bg-primary text-primary-foreground grid place-items-center" : ""}`}>{cell.date.getDate()}</div>
              {evs.slice(0, 3).map(ev => (
                <div key={ev.id} className={`truncate text-[9px] sm:text-[10px] px-1 py-0.5 rounded ${STATUS_STYLE[ev.status]}`} title={ev.title}>
                  {!ev.all_day && new Date(ev.starts_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) + " "}{ev.title}
                </div>
              ))}
              {evs.length > 3 && <div className="text-[9px] text-muted-foreground">+{evs.length - 3}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- TODAY LIST ---------- */
function TodayList({ items, onStatus, onDelete }: { items: Appointment[]; onStatus: (id: string, s: Appointment["status"]) => void; onDelete: (id: string) => void }) {
  const today = new Date().toDateString();
  const todayItems = items.filter(a => new Date(a.starts_at).toDateString() === today);
  const upcoming = items.filter(a => new Date(a.starts_at) > new Date() && new Date(a.starts_at).toDateString() !== today).slice(0, 10);
  const overdue = items.filter(a => a.status !== "completed" && new Date(a.starts_at) < new Date(new Date().setHours(0,0,0,0)));

  return (
    <div className="space-y-6">
      {overdue.length > 0 && (
        <Section title={`Atrasados (${overdue.length})`} tone="rose">
          {overdue.map(a => <ApptRow key={a.id} a={a} onStatus={onStatus} onDelete={onDelete} />)}
        </Section>
      )}
      <Section title={`Hoje (${todayItems.length})`} tone="violet">
        {todayItems.length === 0
          ? <EmptyState text="Nada para hoje. Aproveite para planejar a semana." />
          : todayItems.map(a => <ApptRow key={a.id} a={a} onStatus={onStatus} onDelete={onDelete} />)}
      </Section>
      <Section title="Próximos" tone="sky">
        {upcoming.length === 0 ? <EmptyState text="Sem compromissos futuros." /> : upcoming.map(a => <ApptRow key={a.id} a={a} onStatus={onStatus} onDelete={onDelete} />)}
      </Section>
    </div>
  );
}

function Section({ title, tone, children }: any) {
  const t: Record<string, string> = { rose: "text-rose-300", violet: "text-violet-300", sky: "text-sky-300" };
  return (
    <div>
      <h3 className={`text-xs font-semibold uppercase mb-2 ${t[tone]}`}>{title}</h3>
      <div className="space-y-2">{children}</div>
    </div>
  );
}
function EmptyState({ text }: { text: string }) {
  return <div className="rounded-xl border border-dashed border-border/60 p-6 text-center text-sm text-muted-foreground">{text}</div>;
}

function ApptRow({ a, onStatus, onDelete }: { a: Appointment; onStatus: (id: string, s: Appointment["status"]) => void; onDelete: (id: string) => void }) {
  const dt = new Date(a.starts_at);
  const overdue = a.status !== "completed" && dt < new Date(new Date().setHours(0,0,0,0));
  return (
    <div className="rounded-xl border border-border/60 bg-card/60 p-3 sm:p-4 flex items-start sm:items-center gap-3 sm:gap-4 flex-wrap sm:flex-nowrap">
      <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-lg bg-violet-500/15 text-violet-300 grid place-items-center text-center shrink-0">
        <div>
          <div className="text-sm sm:text-base font-bold leading-none">{dt.getDate()}</div>
          <div className="text-[9px] uppercase mt-1">{dt.toLocaleDateString("pt-BR", { month: "short" })}</div>
        </div>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`font-medium text-sm sm:text-base truncate ${a.status === "completed" ? "line-through opacity-60" : ""}`}>{a.title}</span>
          <Badge variant="secondary" className={`${PRIORITY_STYLE[a.priority]} text-[10px] border-0`}>{PRIORITY_LABEL[a.priority]}</Badge>
          {overdue && <Badge className="bg-rose-500/20 text-rose-300 text-[10px] border-0">Atrasado</Badge>}
        </div>
        <div className="text-xs text-muted-foreground flex items-center gap-2 mt-1 flex-wrap">
          <Clock className="h-3 w-3" /><span>{a.all_day ? "Dia inteiro" : dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
          {a.location && <><MapPin className="h-3 w-3" /><span className="truncate">{a.location}</span></>}
          {a.category && <span className="px-1.5 py-0.5 rounded bg-muted">{a.category}</span>}
        </div>
        {a.description && <div className="text-xs text-muted-foreground mt-1 line-clamp-2">{a.description}</div>}
      </div>
      <div className="flex items-center gap-1 ml-auto">
        <Select value={a.status} onValueChange={(v) => onStatus(a.id, v as Appointment["status"])}>
          <SelectTrigger className={`h-8 w-full sm:w-[130px] text-xs ${STATUS_STYLE[a.status]} border-0`}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="pending">Pendente</SelectItem>
            <SelectItem value="in_progress">Em andamento</SelectItem>
            <SelectItem value="completed">Concluído</SelectItem>
          </SelectContent>
        </Select>
        <Button size="icon" variant="ghost" onClick={() => onDelete(a.id)}><Trash2 className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}

/* ---------- STATUS BOARD ---------- */
function StatusBoard({ items, onStatus }: { items: Appointment[]; onStatus: (id: string, s: Appointment["status"]) => void }) {
  const cols: Appointment["status"][] = ["pending", "in_progress", "completed"];
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
      {cols.map(col => {
        const list = items.filter(a => a.status === col);
        return (
          <div key={col} className="rounded-2xl border border-border/60 bg-card/40 p-3 min-h-[200px]">
            <div className={`text-xs font-semibold uppercase mb-3 px-2 py-1 rounded inline-block ${STATUS_STYLE[col]}`}>{STATUS_LABEL[col]} ({list.length})</div>
            <div className="space-y-2">
              {list.map(a => (
                <div key={a.id} className="rounded-lg border border-border/60 bg-card p-2.5">
                  <div className="text-sm font-medium truncate">{a.title}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">{new Date(a.starts_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</div>
                  <div className="flex gap-1 mt-2">
                    {cols.filter(c => c !== col).map(c => (
                      <Button key={c} size="sm" variant="outline" className="h-6 text-[10px] px-2" onClick={() => onStatus(a.id, c)}>→ {STATUS_LABEL[c]}</Button>
                    ))}
                  </div>
                </div>
              ))}
              {list.length === 0 && <div className="text-xs text-muted-foreground text-center py-6">Vazio</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- AI PANEL ---------- */
function AIPanel() {
  const ai = useServerFn(getAgendaInsights);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const run = async () => {
    setLoading(true);
    try { const r = await ai({ data: undefined as any }); setData(r); }
    catch (e: any) { toast.error(e?.message ?? "Falha na IA"); }
    finally { setLoading(false); }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-violet-500/30 bg-gradient-to-br from-violet-500/10 to-card/60 p-5 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-violet-500/20 text-violet-300 grid place-items-center"><Sparkles className="h-5 w-5" /></div>
          <div>
            <div className="font-semibold">IA de Produtividade</div>
            <div className="text-xs text-muted-foreground">Analisa seus compromissos e projetos e sugere o plano do dia.</div>
          </div>
        </div>
        <Button onClick={run} disabled={loading}>{loading ? <><Loader2 className="h-4 w-4 mr-1 animate-spin" />Analisando...</> : "Analisar agora"}</Button>
      </div>
      {data && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Card title="Resumo da semana" icon={CalIcon}><p className="text-sm">{data.summary}</p></Card>
          <Card title="Sugestão" icon={Sparkles}><p className="text-sm">{data.suggestion}</p></Card>
          <Card title="Prioridades" icon={CheckCircle2}>
            <ul className="space-y-1.5 text-sm">{data.priorities?.map((p: string, i: number) => <li key={i} className="flex gap-2"><span className="text-violet-300">{i+1}.</span>{p}</li>)}</ul>
          </Card>
          <Card title="Alertas" icon={AlertTriangle}>
            {data.alerts?.length ? <ul className="space-y-1.5 text-sm">{data.alerts.map((a: string, i: number) => <li key={i} className="flex gap-2 text-amber-300"><AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />{a}</li>)}</ul> : <p className="text-sm text-muted-foreground">Sem alertas.</p>}
          </Card>
        </div>
      )}
    </div>
  );
}
function Card({ title, icon: Icon, children }: any) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card/60 p-4">
      <div className="flex items-center gap-2 mb-2 text-xs font-semibold uppercase text-muted-foreground"><Icon className="h-3.5 w-3.5" />{title}</div>
      {children}
    </div>
  );
}

/* ---------- SUBSCRIBE (ICS) ---------- */
function SubscribeButton() {
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const getFeed = useServerFn(getMyCalendarFeed);
  const rotate = useServerFn(rotateMyCalendarFeed);
  const url = token ? `${typeof window !== "undefined" ? window.location.origin : ""}/api/public/calendar/${token}/ics` : "";

  const load = async () => { try { const r = await getFeed({ data: undefined as any }); setToken(r.token); } catch (e: any) { toast.error(e?.message); } };

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (v) load(); }}>
      <DialogTrigger asChild><Button variant="outline" size="sm"><LinkIcon className="h-3.5 w-3.5 mr-1" />Sincronizar</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Sincronizar com Google / Apple / Outlook</DialogTitle></DialogHeader>
        <div className="space-y-3 text-sm">
          <p className="text-muted-foreground">Use esta URL para assinar sua agenda Nexora em qualquer calendário externo. As atualizações aparecem automaticamente (em geral a cada poucas horas, conforme o app).</p>
          <div className="flex gap-2">
            <Input readOnly value={url} placeholder="Carregando..." />
            <Button size="icon" variant="outline" onClick={() => { navigator.clipboard.writeText(url); toast.success("Copiado"); }}><Copy className="h-4 w-4" /></Button>
            <Button size="icon" variant="outline" onClick={async () => { const r = await rotate({ data: undefined as any }); setToken(r.token); toast.success("URL renovada"); }}><RefreshCw className="h-4 w-4" /></Button>
          </div>
          <div className="rounded-lg border border-border/60 bg-muted/30 p-3 text-xs space-y-2">
            <p><strong>Google Calendar:</strong> Outros calendários → + → Pela URL → cole acima.</p>
            <p><strong>Apple Calendar:</strong> Arquivo → Nova Assinatura de Calendário → cole.</p>
            <p><strong>Outlook:</strong> Adicionar calendário → Inscrever-se da Web → cole.</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- NEW APPT ---------- */
function NewApptDialog() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [priority, setPriority] = useState<Appointment["priority"]>("medium");
  const [allDay, setAllDay] = useState(false);

  const create = useMutation({
    mutationFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Sem usuário");
      const { error } = await supabase.from("appointments").insert({
        user_id: u.user.id, title,
        starts_at: new Date(startsAt).toISOString(),
        ends_at: endsAt ? new Date(endsAt).toISOString() : null,
        location: location || null, description: description || null,
        category: category || null, priority, all_day: allDay, status: "pending",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["appointments"] });
      toast.success("Compromisso criado"); setOpen(false);
      setTitle(""); setStartsAt(""); setEndsAt(""); setLocation(""); setDescription(""); setCategory(""); setPriority("medium"); setAllDay(false);
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-1" />Novo</Button></DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Novo compromisso</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Título</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Entregar site cliente X" /></div>
          <div className="grid grid-cols-2 gap-2">
            <div><Label>Início</Label><Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} /></div>
            <div><Label>Fim</Label><Input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} /></div>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />Dia inteiro</label>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>Prioridade</Label>
              <Select value={priority} onValueChange={(v: any) => setPriority(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Baixa</SelectItem>
                  <SelectItem value="medium">Média</SelectItem>
                  <SelectItem value="high">Alta</SelectItem>
                  <SelectItem value="urgent">Urgente</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div><Label>Categoria</Label><Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Cliente, Marketing..." /></div>
          </div>
          <div><Label>Local / Link</Label><Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Google Meet, endereço..." /></div>
          <div><Label>Descrição</Label><Textarea value={description} onChange={(e) => setDescription(e.target.value)} /></div>
        </div>
        <DialogFooter>
          <Button onClick={() => create.mutate()} disabled={!title || !startsAt || create.isPending}>
            {create.isPending ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

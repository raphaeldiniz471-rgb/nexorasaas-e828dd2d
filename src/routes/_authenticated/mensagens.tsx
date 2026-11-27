import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Search, Send, Paperclip, Smile, CheckCheck, Check, MessageSquare,
  FileText, Trash2, CornerUpLeft, X, ArrowLeft, Mic, MoreVertical, Headphones, CircleCheck, Clock3, RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { nxAiReply, nxAiToggle } from "@/lib/nx-ai-support.functions";
import { Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/mensagens")({
  head: () => ({ meta: [
    { title: "Mensagens · Nexora" },
    { name: "description", content: "Conversas e atendimento da sua conta Nexora em uma central de mensagens." },
    { property: "og:title", content: "Mensagens · Nexora" },
    { property: "og:description", content: "Conversas e atendimento da sua conta Nexora em uma central de mensagens." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Mensagens,
});

type Conversation = {
  id: string; user_id: string; status: string; assigned_admin_id: string | null;
  last_message_at: string; last_message_preview: string | null;
  unread_for_admin: number; unread_for_user: number;
  ai_enabled?: boolean;
  profile?: { full_name: string | null; avatar_url: string | null; last_seen_at: string | null };
};
type Message = {
  id: string; conversation_id: string; sender_id: string; sender_role: "user" | "admin";
  body: string | null; attachment_url: string | null; attachment_type: string | null;
  attachment_name: string | null; reply_to_id: string | null;
  read_at: string | null; created_at: string; is_ai?: boolean;
};

const EMOJIS = ["😀","😂","😍","👍","🙏","🔥","🎉","❤️","😎","🤔","👏","✅","🚀","💡","😢","😡"];

function ChatTool({ label, children, onClick, className = "" }: {
  label: string; children: React.ReactNode; onClick: () => void; className?: string;
}) {
  return <Tooltip><TooltipTrigger asChild>
    <Button type="button" variant="ghost" size="icon" aria-label={label} onClick={onClick} className={`nx-message-tool ${className}`}>{children}</Button>
  </TooltipTrigger><TooltipContent>{label}</TooltipContent></Tooltip>;
}

function timeAgo(d?: string | null) {
  if (!d) return "";
  const t = new Date(d).getTime(); const diff = Date.now() - t;
  if (diff < 60_000) return "agora";
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)}m`;
  if (diff < 86400_000) return new Date(d).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (diff < 7 * 86400_000) return `${Math.floor(diff / 86400_000)}d`;
  return new Date(d).toLocaleDateString("pt-BR");
}
function isOnline(seen?: string | null) {
  return seen ? Date.now() - new Date(seen).getTime() < 90_000 : false;
}

export function Mensagens() {
  const qc = useQueryClient();
  const [me, setMe] = useState<{ id: string; isAdmin: boolean } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [mobileList, setMobileList] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread" | "in_progress" | "resolved">("all");

  useEffect(() => {
    (async () => {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return;
      const uid = s.session.user.id;
      const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", uid).eq("role", "admin").maybeSingle();
      setMe({ id: uid, isAdmin: !!role });

      // Ensure own conversation if normal user
      if (!role) {
        await supabase.from("nx_conversations").upsert({ user_id: uid }, { onConflict: "user_id" });
      }
    })();
  }, []);

  // Heartbeat presence
  useEffect(() => {
    if (!me) return;
    const ping = () => supabase.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", me.id);
    ping(); const id = setInterval(ping, 30_000); return () => clearInterval(id);
  }, [me]);

  // Conversations
  const { data: conversations = [] } = useQuery<Conversation[]>({
    queryKey: ["nx-conversations", me?.id, me?.isAdmin],
    enabled: !!me,
    queryFn: async () => {
      const { data: convs } = await supabase.from("nx_conversations").select("*").order("last_message_at", { ascending: false });
      if (!convs?.length) return [];
      const ids = Array.from(new Set(convs.map((c) => c.user_id)));
      const { data: profs } = await supabase.from("profiles").select("id, full_name, avatar_url, last_seen_at").in("id", ids);
      const map = new Map((profs ?? []).map((p: any) => [p.id, p]));
      return convs.map((c: any) => ({ ...c, profile: map.get(c.user_id) }));
    },
  });

  // Atualização periódica protegida pelas políticas da tabela.
  useEffect(() => {
    if (!me) return;
    const id = setInterval(() => qc.invalidateQueries({ queryKey: ["nx-conversations"] }), 5000);
    return () => clearInterval(id);
  }, [me, qc]);

  // Auto-select first for admin / own for user
  useEffect(() => {
    if (selectedId || !conversations.length || !me) return;
    if (me.isAdmin) setSelectedId(conversations[0]?.id ?? null);
    else {
      const mine = conversations.find((c) => c.user_id === me.id);
      if (mine) setSelectedId(mine.id);
    }
  }, [conversations, selectedId, me]);

  const filtered = useMemo(() => {
    return conversations.filter((c) => {
      if (filter === "unread") { if ((me?.isAdmin ? c.unread_for_admin : c.unread_for_user) === 0) return false; }
      else if (filter !== "all" && c.status !== filter) return false;
      if (search) {
        const n = (c.profile?.full_name || "").toLowerCase();
        if (!n.includes(search.toLowerCase())) return false;
      }
      return true;
    });
  }, [conversations, filter, search, me]);

  const selected = conversations.find((c) => c.id === selectedId) || null;

  return (
    <TooltipProvider delayDuration={250}>
      <div className="nx-messages">
        <header className="nx-messages-heading flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="nx-messages-brand"><MessageSquare className="h-5 w-5" /></div>
            <div className="min-w-0"><p className="text-[10px] font-semibold text-muted-foreground">NEXORA · ATENDIMENTO</p><h1 className="text-2xl font-semibold">Mensagens</h1></div>
          </div>
          <span className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground"><Headphones className="h-4 w-4" />Central de conversas</span>
        </header>
        <div className="nx-messages-workspace">
          <aside aria-label="Conversas" className={`nx-messages-sidebar ${selected && !mobileList ? "hidden md:flex" : "flex"}`}>
            <div className="px-4 pt-5 pb-4 space-y-4 border-b border-border">
              <div className="flex items-center justify-between"><h2 className="text-base font-semibold">Conversas</h2><span className="nx-messages-count">{conversations.length}</span></div>
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input aria-label="Pesquisar conversa" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Pesquisar conversa" className="pl-9 h-10" />
              </div>
              <div className="nx-messages-filters" aria-label="Filtrar conversas">
                {([
                  { k: "all", l: "Todas" }, { k: "unread", l: "Não lidas" },
                  { k: "in_progress", l: "Em andamento" }, { k: "resolved", l: "Resolvidas" },
                ] as const).map((o) => <Button key={o.k} size="sm" variant="ghost" aria-pressed={filter === o.k} onClick={() => setFilter(o.k)} className="nx-messages-filter">{o.l}</Button>)}
              </div>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto">
              {filtered.length === 0 ? <div className="p-8 text-center text-xs text-muted-foreground"><MessageSquare className="h-7 w-7 mx-auto mb-3 opacity-40" />Nenhuma conversa.</div> : filtered.map((c) => {
                const unread = me?.isAdmin ? c.unread_for_admin : c.unread_for_user;
                const name = c.profile?.full_name || "Usuário";
                const initials = name.split(" ").slice(0, 2).map((x) => x[0]).join("").toUpperCase();
                const online = me?.isAdmin && isOnline(c.profile?.last_seen_at);
                return <Button key={c.id} variant="ghost" onClick={() => { setSelectedId(c.id); setMobileList(false); }} aria-pressed={selectedId === c.id} className="nx-messages-conversation">
                  <div className="relative shrink-0">
                    {me?.isAdmin && c.profile?.avatar_url ? <img src={c.profile.avatar_url} alt="" className="h-11 w-11 rounded-full object-cover" /> : <div className="nx-messages-avatar">{me?.isAdmin ? initials || "?" : <Headphones className="h-5 w-5" />}</div>}
                    {online && <span className="nx-messages-presence" />}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2"><span className="font-semibold text-sm truncate">{me?.isAdmin ? name : "Equipe Nexora"}</span><span className="text-[10px] text-muted-foreground shrink-0">{timeAgo(c.last_message_at)}</span></div>
                    <div className="flex items-center justify-between gap-2"><span className="text-xs text-muted-foreground truncate">{c.last_message_preview || "Sem mensagens"}</span>{unread > 0 && <Badge className="nx-messages-unread">{unread}</Badge>}</div>
                  </div>
                </Button>;
              })}
            </div>
          </aside>
          <section aria-label="Conversa selecionada" className={`nx-messages-pane ${selected && !mobileList ? "flex" : "hidden md:flex"}`}>
            {selected && me ? <ChatPane key={selected.id} conversation={selected} me={me} onBack={() => setMobileList(true)} /> : <div className="m-auto text-center p-8 text-muted-foreground"><div className="nx-messages-empty-mark"><MessageSquare className="h-8 w-8" /></div><h2 className="text-lg font-semibold text-foreground mt-5">Suas conversas</h2><p className="text-sm mt-2">Selecione uma conversa</p></div>}
          </section>
        </div>
      </div>
    </TooltipProvider>
  );
}

function ChatPane({ conversation, me, onBack }: {
  conversation: Conversation; me: { id: string; isAdmin: boolean }; onBack: () => void;
}) {
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [reply, setReply] = useState<Message | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const [aiThinking, setAiThinking] = useState(false);
  const [chatSearch, setChatSearch] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const aiReplyFn = useServerFn(nxAiReply);
  const aiToggleFn = useServerFn(nxAiToggle);
  const aiEnabled = conversation.ai_enabled !== false;

  const { data: messages = [] } = useQuery<Message[]>({
    queryKey: ["nx-messages", conversation.id],
    queryFn: async () => {
      const { data } = await supabase.from("nx_messages").select("*").eq("conversation_id", conversation.id).order("created_at");
      return (data ?? []) as Message[];
    },
  });

  // Atualização periódica protegida pelas políticas das tabelas.
  useEffect(() => {
    const refresh = async () => {
      qc.invalidateQueries({ queryKey: ["nx-messages", conversation.id] });
      const { data } = await supabase.from("nx_typing").select("*").eq("conversation_id", conversation.id);
      const other = (data ?? []).find((t: any) => t.user_id !== me.id && Date.now() - new Date(t.updated_at).getTime() < 5000);
      setTyping(!!other);
    };
    const id = setInterval(refresh, 3000);
    return () => clearInterval(id);
  }, [conversation.id, me.id, qc]);

  // Mark read + autoscroll
  useEffect(() => {
    const el = scrollRef.current; if (el) el.scrollTop = el.scrollHeight;
    (async () => {
      const otherRole = me.isAdmin ? "user" : "admin";
      const unread = messages.filter((m) => m.sender_role === otherRole && !m.read_at).map((m) => m.id);
      if (unread.length) {
        await supabase.from("nx_messages").update({ read_at: new Date().toISOString() }).in("id", unread);
      }
      const patch = me.isAdmin ? { unread_for_admin: 0 } : { unread_for_user: 0 };
      await supabase.from("nx_conversations").update(patch).eq("id", conversation.id);
    })();
  }, [messages, conversation.id, me]);

  const lastTypingPingRef = useRef(0);
  const onType = (v: string) => {
    setText(v);
    const now = Date.now();
    if (now - lastTypingPingRef.current > 2500) {
      lastTypingPingRef.current = now;
      // Fire-and-forget: não bloqueia o teclado
      supabase.from("nx_typing").upsert({ conversation_id: conversation.id, user_id: me.id, updated_at: new Date().toISOString() }).then(() => {}, () => {});
    }
  };

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setText(""); setReply(null);
    const { error } = await supabase.from("nx_messages").insert({
      conversation_id: conversation.id, sender_id: me.id,
      sender_role: me.isAdmin ? "admin" : "user", body, reply_to_id: reply?.id ?? null,
    });
    if (error) { toast.error("Erro ao enviar mensagem"); return; }
    // User messages trigger Nexora AI Support
    if (!me.isAdmin && aiEnabled) {
      setAiThinking(true);
      try {
        await aiReplyFn({ data: { conversationId: conversation.id } });
      } catch (e) {
        console.error(e);
      } finally {
        setAiThinking(false);
        qc.invalidateQueries({ queryKey: ["nx-messages", conversation.id] });
      }
    }
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    e.target.value = "";
    if (f.size > 25 * 1024 * 1024) { toast.error("Arquivo muito grande (máx 25 MB)"); return; }
    const path = `${me.id}/${conversation.id}/${Date.now()}-${f.name.replace(/\s+/g, "_")}`;
    const { error: upErr } = await supabase.storage.from("nx-chat").upload(path, f, { contentType: f.type });
    if (upErr) { toast.error("Erro ao enviar anexo"); return; }
    const { data: signed } = await supabase.storage.from("nx-chat").createSignedUrl(path, 60 * 60 * 24 * 365);
    await supabase.from("nx_messages").insert({
      conversation_id: conversation.id, sender_id: me.id,
      sender_role: me.isAdmin ? "admin" : "user",
      attachment_url: signed?.signedUrl, attachment_type: f.type, attachment_name: f.name,
    });
  };

  const startAudio = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: "audio/webm" });
        const path = `${me.id}/${conversation.id}/${Date.now()}-audio.webm`;
        await supabase.storage.from("nx-chat").upload(path, blob, { contentType: "audio/webm" });
        const { data: signed } = await supabase.storage.from("nx-chat").createSignedUrl(path, 60 * 60 * 24 * 365);
        await supabase.from("nx_messages").insert({
          conversation_id: conversation.id, sender_id: me.id,
          sender_role: me.isAdmin ? "admin" : "user",
          attachment_url: signed?.signedUrl, attachment_type: "audio/webm", attachment_name: "Áudio",
        });
      };
      rec.start();
      toast("Gravando áudio... Clique novamente para parar.", { action: { label: "Parar", onClick: () => rec.stop() } });
    } catch { toast.error("Permissão de microfone negada"); }
  };

  const setStatus = async (status: "open" | "in_progress" | "resolved") => {
    await supabase.from("nx_conversations").update({ status, assigned_admin_id: me.id }).eq("id", conversation.id);
    toast.success(status === "resolved" ? "Conversa resolvida" : status === "in_progress" ? "Conversa em andamento" : "Conversa reaberta");
  };

  const removeConv = async () => {
    if (!confirm("Excluir esta conversa? Esta ação é permanente.")) return;
    await supabase.from("nx_conversations").delete().eq("id", conversation.id);
    onBack();
  };

  const name = conversation.profile?.full_name || "Usuário";
  const initials = name.split(" ").slice(0, 2).map((x) => x[0]).join("").toUpperCase();
  const online = isOnline(conversation.profile?.last_seen_at);

  const visible = chatSearch ? messages.filter((m) => (m.body || "").toLowerCase().includes(chatSearch.toLowerCase())) : messages;

  return (
    <>
      <div className="nx-messages-topbar">
        <ChatTool label="Voltar às conversas" onClick={onBack} className="md:hidden"><ArrowLeft className="h-5 w-5" /></ChatTool>
        <div className="relative shrink-0">
          {me.isAdmin && conversation.profile?.avatar_url ? <img src={conversation.profile.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" /> : <div className="nx-messages-avatar nx-messages-avatar-small">{me.isAdmin ? initials || "?" : <Headphones className="h-5 w-5" />}</div>}
          {me.isAdmin && online && <span className="nx-messages-presence" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold flex items-center gap-1.5 min-w-0"><span className="truncate">{me.isAdmin ? name : "Suporte Nexora"}</span>{aiEnabled && <span className="nx-messages-ai-label"><Sparkles className="h-3 w-3" />IA</span>}</div>
          <div className="text-[11px] text-muted-foreground truncate" role="status">{aiThinking ? <span className="text-primary">IA digitando...</span> : typing ? <span className="text-success">digitando...</span> : me.isAdmin ? (online ? "online" : conversation.profile?.last_seen_at ? `visto ${timeAgo(conversation.profile.last_seen_at)}` : "offline") : "Equipe Nexora"}</div>
        </div>
        <ChatTool label="Pesquisar na conversa" onClick={() => setShowSearch((s) => !s)}><Search className="h-4 w-4" /></ChatTool>
        {me.isAdmin && <DropdownMenu>
          <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" aria-label="Opções da conversa"><MoreVertical className="h-4 w-4" /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={async () => { await aiToggleFn({ data: { conversationId: conversation.id, enabled: !aiEnabled } }); qc.invalidateQueries({ queryKey: ["nx-conversations"] }); toast.success(aiEnabled ? "IA pausada — você assumiu" : "IA reativada"); }}><Sparkles />{aiEnabled ? "Pausar IA e assumir" : "Reativar IA"}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setStatus("in_progress")}><Clock3 />Em andamento</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setStatus("resolved")}><CircleCheck />Resolver conversa</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setStatus("open")}><RotateCcw />Reabrir conversa</DropdownMenuItem>
            <DropdownMenuItem onSelect={removeConv} className="text-destructive"><Trash2 />Excluir conversa</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>}
      </div>

      {showSearch && (
        <div className="px-3 py-2 border-b border-border/40 bg-card/40">
          <Input autoFocus value={chatSearch} onChange={(e) => setChatSearch(e.target.value)} aria-label="Pesquisar na conversa" placeholder="Pesquisar na conversa..." className="h-8" />
        </div>
      )}

      {/* Messages */}
      <div ref={scrollRef} className="nx-messages-thread">
        {visible.length === 0 && (
          <div className="text-center text-xs text-muted-foreground py-10">{chatSearch ? "Nenhuma mensagem encontrada." : "Nenhuma mensagem ainda."}</div>
        )}
        {visible.map((m) => {
          const mine = m.sender_id === me.id;
          const replyTo = m.reply_to_id ? messages.find((x) => x.id === m.reply_to_id) : null;
          return (
            <div key={m.id} className="space-y-3">
              {!chatSearch && (!visible[visible.indexOf(m) - 1] || new Date(visible[visible.indexOf(m) - 1]?.created_at ?? "").toDateString() !== new Date(m.created_at).toDateString()) && <div className="nx-messages-date"><span>{new Date(m.created_at).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" })}</span></div>}
              <div className={`flex ${mine ? "justify-end" : "justify-start"} group`}>
              <div className={`nx-messages-bubble ${mine ? "nx-messages-bubble-mine" : m.is_ai ? "nx-messages-bubble-ai" : ""}`}>
                {!mine && m.is_ai && (
                  <div className="flex items-center gap-1 text-[10px] font-semibold text-primary mb-0.5"><Sparkles className="h-2.5 w-2.5" />Nexora AI</div>
                )}
                {replyTo && (
                  <div className={`text-[11px] border-l-2 pl-2 mb-1 opacity-80 ${mine ? "border-success" : "border-primary"}`}>
                    <div className="font-medium">{replyTo.sender_role === "admin" ? "Equipe Nexora" : "Cliente"}</div>
                    <div className="truncate max-w-[200px]">{replyTo.body || replyTo.attachment_name}</div>
                  </div>
                )}
                {m.attachment_url && m.attachment_type?.startsWith("image/") && (
                  <a href={m.attachment_url} target="_blank" rel="noreferrer"><img src={m.attachment_url} alt="" className="rounded-lg max-h-60 mb-1" /></a>
                )}
                {m.attachment_url && m.attachment_type?.startsWith("video/") && (
                  <video src={m.attachment_url} controls className="rounded-lg max-h-60 mb-1" />
                )}
                {m.attachment_url && m.attachment_type?.startsWith("audio/") && (
                  <audio src={m.attachment_url} controls className="mb-1" />
                )}
                {m.attachment_url && !m.attachment_type?.match(/^(image|video|audio)\//) && (
                  <a href={m.attachment_url} target="_blank" rel="noreferrer" className="flex items-center gap-2 underline">
                    <FileText className="h-4 w-4" /> {m.attachment_name || "Arquivo"}
                  </a>
                )}
                {m.body && <div className="whitespace-pre-wrap break-words">{m.body}</div>}
                <div className={`flex items-center justify-end gap-1 mt-1 text-[10px] ${mine ? "text-foreground/70" : "text-muted-foreground"}`}>
                  <span>{new Date(m.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
                  {mine && (m.read_at ? <CheckCheck className="h-3 w-3 text-primary" /> : <Check className="h-3 w-3" />)}
                </div>
                <ChatTool label="Responder mensagem" onClick={() => setReply(m)} className="nx-messages-reply"><CornerUpLeft className="h-3 w-3" /></ChatTool>
              </div>
            </div>
            </div>
          );
        })}
        {aiThinking && (
          <div className="flex justify-start">
            <div className="nx-messages-bubble nx-messages-bubble-ai flex items-center gap-2">
              <Sparkles className="h-3 w-3 text-primary animate-pulse" />
              <span className="flex gap-1">
                <span className="h-1.5 w-1.5 bg-primary rounded-full animate-bounce" />
                <span className="h-1.5 w-1.5 bg-primary rounded-full animate-bounce [animation-delay:0.15s]" />
                <span className="h-1.5 w-1.5 bg-primary rounded-full animate-bounce [animation-delay:0.3s]" />
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Reply preview */}
      {reply && (
        <div className="px-3 py-2 border-t border-border/40 bg-muted/30 flex items-center gap-2">
          <CornerUpLeft className="h-4 w-4 text-muted-foreground" />
          <div className="flex-1 min-w-0 text-xs">
            <div className="font-medium">Respondendo a {reply.sender_role === "admin" ? "Equipe Nexora" : "Cliente"}</div>
            <div className="truncate text-muted-foreground">{reply.body || reply.attachment_name}</div>
          </div>
          <ChatTool label="Cancelar resposta" onClick={() => setReply(null)}><X className="h-4 w-4" /></ChatTool>
        </div>
      )}

      {/* Composer */}
      <div className="nx-messages-composer">
        {emojiOpen && (
          <div className="nx-messages-emojis">
            {EMOJIS.map((e) => (
              <Button key={e} variant="ghost" size="icon" aria-label={`Inserir ${e}`} className="text-xl" onClick={() => { setText((t) => t + e); setEmojiOpen(false); }}>{e}</Button>
            ))}
          </div>
        )}
        <div className="flex items-end gap-2">
          <ChatTool label="Emojis" onClick={() => setEmojiOpen((v) => !v)}><Smile className="h-5 w-5" /></ChatTool>
          <ChatTool label="Anexar arquivo" onClick={() => fileRef.current?.click()}><Paperclip className="h-5 w-5" /></ChatTool>
          <input ref={fileRef} type="file" hidden onChange={onFile} accept="image/*,video/*,audio/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip" />
          <textarea
            value={text}
            onChange={(e) => onType(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            aria-label="Mensagem"
            placeholder="Mensagem"
            rows={1}
            className="nx-messages-input"
          />
          {text.trim() ? (
            <Button onClick={send} size="icon" aria-label="Enviar mensagem" className="nx-messages-send"><Send className="h-4 w-4" /></Button>
          ) : (
            <ChatTool label="Gravar áudio" onClick={startAudio}><Mic className="h-5 w-5" /></ChatTool>
          )}
        </div>
      </div>
    </>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/page-shell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Search, Send, Paperclip, Smile, CheckCheck, Check, MessageSquare,
  Image as ImageIcon, FileText, Trash2, CornerUpLeft, X,
} from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { nxAiReply, nxAiToggle } from "@/lib/nx-ai-support.functions";
import { Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/mensagens")({ component: Mensagens });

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
    if (me.isAdmin) setSelectedId(conversations[0].id);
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
    <PageShell title="Mensagens" description="Central de atendimento em tempo real.">
      <div className="grid grid-cols-1 md:grid-cols-[340px_1fr] gap-0 h-[calc(100vh-180px)] min-h-[560px] rounded-2xl border border-border/60 bg-card/40 overflow-hidden">
        {/* Sidebar */}
        <aside className={`border-r border-border/40 flex flex-col ${selected ? "hidden md:flex" : "flex"}`}>
          <div className="p-3 border-b border-border/40 space-y-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Pesquisar conversa" className="pl-8 h-9" />
            </div>
            <div className="flex gap-1 text-xs">
              {[
                { k: "all", l: "Todas" }, { k: "unread", l: "Não lidas" },
                { k: "in_progress", l: "Em andamento" }, { k: "resolved", l: "Resolvidas" },
              ].map((o) => (
                <button key={o.k} onClick={() => setFilter(o.k as any)}
                  className={`px-2 py-1 rounded-md border ${filter === o.k ? "bg-primary text-primary-foreground border-primary" : "border-border/60 hover:bg-muted/40"}`}>
                  {o.l}
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">
                <MessageSquare className="h-7 w-7 mx-auto mb-2 opacity-40" />
                Nenhuma conversa.
              </div>
            ) : filtered.map((c) => {
              const unread = me?.isAdmin ? c.unread_for_admin : c.unread_for_user;
              const name = c.profile?.full_name || "Usuário";
              const initials = name.split(" ").slice(0, 2).map((x) => x[0]).join("").toUpperCase();
              const online = isOnline(c.profile?.last_seen_at);
              return (
                <button key={c.id} onClick={() => setSelectedId(c.id)}
                  className={`w-full flex items-center gap-3 px-3 py-3 border-b border-border/30 hover:bg-muted/40 text-left ${selectedId === c.id ? "bg-muted/40" : ""}`}>
                  <div className="relative shrink-0">
                    {c.profile?.avatar_url ? (
                      <img src={c.profile.avatar_url} alt="" className="h-11 w-11 rounded-full object-cover" />
                    ) : (
                      <div className="h-11 w-11 rounded-full bg-gradient-to-br from-violet-500 to-blue-500 grid place-items-center text-sm font-semibold text-white">{initials || "?"}</div>
                    )}
                    {online && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-card" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-medium text-sm truncate">{me?.isAdmin ? name : "Equipe Nexora"}</div>
                      <div className="text-[10px] text-muted-foreground shrink-0">{timeAgo(c.last_message_at)}</div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs text-muted-foreground truncate">{c.last_message_preview || "Sem mensagens"}</div>
                      {unread > 0 && <Badge className="h-5 min-w-[20px] px-1.5 text-[10px] bg-emerald-500 hover:bg-emerald-500">{unread}</Badge>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Conversation */}
        <section className={`flex flex-col bg-gradient-to-b from-background/40 to-card/20 ${selected ? "flex" : "hidden md:flex"}`}>
          {selected && me ? (
            <ChatPane conversation={selected} me={me} onBack={() => setSelectedId(null)} />
          ) : (
            <div className="m-auto text-center text-muted-foreground p-8">
              <MessageSquare className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <div className="font-medium">Selecione uma conversa</div>
              <div className="text-xs mt-1">Suas mensagens aparecem aqui em tempo real.</div>
            </div>
          )}
        </section>
      </div>
    </PageShell>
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
      {/* Header */}
      <div className="h-14 px-3 border-b border-border/40 flex items-center gap-3 bg-card/60 backdrop-blur">
        <button onClick={onBack} className="md:hidden text-muted-foreground"><X className="h-5 w-5" /></button>
        <div className="relative">
          {conversation.profile?.avatar_url ? (
            <img src={conversation.profile.avatar_url} alt="" className="h-9 w-9 rounded-full object-cover" />
          ) : (
            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-violet-500 to-blue-500 grid place-items-center text-xs font-semibold text-white">{initials || "?"}</div>
          )}
          {online && <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-card" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold truncate flex items-center gap-1.5">
            {me.isAdmin ? name : "Suporte Nexora"}
            {!me.isAdmin && aiEnabled && <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/30"><Sparkles className="h-2.5 w-2.5" />IA</span>}
          </div>
          <div className="text-[11px] text-muted-foreground">
            {aiThinking ? <span className="text-violet-300">IA digitando...</span> : typing ? <span className="text-emerald-400">digitando...</span> : online ? "online" : conversation.profile?.last_seen_at ? `visto ${timeAgo(conversation.profile.last_seen_at)}` : (!me.isAdmin && aiEnabled ? "responde em segundos" : "offline")}
          </div>
        </div>
        <button onClick={() => setShowSearch((s) => !s)} className="p-2 hover:bg-muted/40 rounded-md"><Search className="h-4 w-4" /></button>
        {me.isAdmin && (
          <>
            <Button size="sm" variant={aiEnabled ? "default" : "outline"} onClick={async () => { await aiToggleFn({ data: { conversationId: conversation.id, enabled: !aiEnabled } }); qc.invalidateQueries({ queryKey: ["nx-conversations"] }); toast.success(aiEnabled ? "IA pausada — você assumiu" : "IA reativada"); }} className="hidden sm:flex gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />{aiEnabled ? "IA on" : "Assumido"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setStatus("in_progress")} className="hidden sm:flex">Em andamento</Button>
            <Button size="sm" variant="outline" onClick={() => setStatus("resolved")} className="hidden sm:flex">Resolver</Button>
            <button onClick={removeConv} className="p-2 hover:bg-rose-500/10 text-rose-400 rounded-md"><Trash2 className="h-4 w-4" /></button>
          </>
        )}
      </div>

      {showSearch && (
        <div className="px-3 py-2 border-b border-border/40 bg-card/40">
          <Input autoFocus value={chatSearch} onChange={(e) => setChatSearch(e.target.value)} placeholder="Pesquisar na conversa..." className="h-8" />
        </div>
      )}

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-2">
        {visible.length === 0 && (
          <div className="text-center text-xs text-muted-foreground py-10">Nenhuma mensagem ainda. Diga olá! 👋</div>
        )}
        {visible.map((m) => {
          const mine = m.sender_id === me.id;
          const replyTo = m.reply_to_id ? messages.find((x) => x.id === m.reply_to_id) : null;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"} group`}>
              <div className={`max-w-[78%] rounded-2xl px-3 py-2 text-sm relative ${mine ? "bg-gradient-to-br from-emerald-600 to-emerald-700 text-white rounded-br-sm" : m.is_ai ? "bg-gradient-to-br from-violet-500/15 to-blue-500/10 border border-violet-500/30 rounded-bl-sm" : "bg-card border border-border/60 rounded-bl-sm"}`}>
                {!mine && m.is_ai && (
                  <div className="flex items-center gap-1 text-[10px] font-semibold text-violet-300 mb-0.5"><Sparkles className="h-2.5 w-2.5" />Nexora AI</div>
                )}
                {replyTo && (
                  <div className={`text-[11px] border-l-2 pl-2 mb-1 opacity-80 ${mine ? "border-white/60" : "border-primary"}`}>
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
                <div className={`flex items-center justify-end gap-1 mt-1 text-[10px] ${mine ? "text-white/70" : "text-muted-foreground"}`}>
                  <span>{new Date(m.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
                  {mine && (m.read_at ? <CheckCheck className="h-3 w-3 text-sky-300" /> : <Check className="h-3 w-3" />)}
                </div>
                <button onClick={() => setReply(m)} className="opacity-0 group-hover:opacity-100 absolute -top-2 -left-2 bg-card border border-border/60 rounded-full p-1 transition" title="Responder">
                  <CornerUpLeft className="h-3 w-3" />
                </button>
              </div>
            </div>
          );
        })}
        {aiThinking && (
          <div className="flex justify-start">
            <div className="bg-gradient-to-br from-violet-500/15 to-blue-500/10 border border-violet-500/30 rounded-2xl rounded-bl-sm px-3 py-2 text-sm flex items-center gap-2">
              <Sparkles className="h-3 w-3 text-violet-300 animate-pulse" />
              <span className="flex gap-1">
                <span className="h-1.5 w-1.5 bg-violet-300 rounded-full animate-bounce" />
                <span className="h-1.5 w-1.5 bg-violet-300 rounded-full animate-bounce [animation-delay:0.15s]" />
                <span className="h-1.5 w-1.5 bg-violet-300 rounded-full animate-bounce [animation-delay:0.3s]" />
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
          <button onClick={() => setReply(null)}><X className="h-4 w-4" /></button>
        </div>
      )}

      {/* Composer */}
      <div className="p-3 border-t border-border/40 bg-card/60 relative">
        {emojiOpen && (
          <div className="absolute bottom-16 left-3 bg-card border border-border/60 rounded-xl p-2 grid grid-cols-8 gap-1 shadow-lg">
            {EMOJIS.map((e) => (
              <button key={e} className="text-xl hover:bg-muted/40 rounded p-1" onClick={() => { setText((t) => t + e); setEmojiOpen(false); }}>{e}</button>
            ))}
          </div>
        )}
        <div className="flex items-end gap-2">
          <button onClick={() => setEmojiOpen((v) => !v)} className="p-2 hover:bg-muted/40 rounded-md text-muted-foreground"><Smile className="h-5 w-5" /></button>
          <button onClick={() => fileRef.current?.click()} className="p-2 hover:bg-muted/40 rounded-md text-muted-foreground"><Paperclip className="h-5 w-5" /></button>
          <input ref={fileRef} type="file" hidden onChange={onFile} accept="image/*,video/*,audio/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip" />
          <textarea
            value={text}
            onChange={(e) => onType(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="Mensagem"
            rows={1}
            className="flex-1 resize-none rounded-xl bg-muted/40 border border-border/40 px-3 py-2 text-sm outline-none focus:border-primary max-h-32"
          />
          {text.trim() ? (
            <Button onClick={send} size="icon" className="rounded-full"><Send className="h-4 w-4" /></Button>
          ) : (
            <Button onClick={startAudio} size="icon" variant="outline" className="rounded-full" title="Gravar áudio">
              <ImageIcon className="h-4 w-4 hidden" />
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
            </Button>
          )}
        </div>
      </div>
    </>
  );
}

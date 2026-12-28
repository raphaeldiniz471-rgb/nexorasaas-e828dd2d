import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Activity, ArrowLeft, Loader2, Plus, Trash2, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { AdminCreditsPanel } from "@/components/admin/admin-credits-panel";
import { AdminAiGatewayPanel } from "@/components/admin/admin-ai-gateway-panel";

export const Route = createFileRoute("/admin")({
  component: Admin,
  head: () => ({ meta: [{ title: "Admin" }, { name: "robots", content: "noindex" }] }),
});

type Module = { id: string; number: number; title: string; description: string | null; duration: string | null; position: number; published: boolean };
type Video = { id: string; module_id: string; title: string; url: string; duration: string | null; language: string; has_subtitles_pt: boolean; description: string | null; topic: string | null };
type Resource = { id: string; section: string; category: string | null; tool: string | null; title: string; description: string | null; content: string | null; url: string | null };

const SECTIONS = ["prompts","templates","copywriting","criativos","automacoes","ferramentas"];

function Admin() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) { navigate({ to: "/auth" }); return; }
      setUserId(s.session.user.id);
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", s.session.user.id).eq("role", "admin").maybeSingle();
      setIsAdmin(!!data);
      setChecking(false);
    })();
  }, [navigate]);

  const selfPromote = async () => {
    if (!userId) return;
    const { error } = await supabase.from("user_roles").insert({ user_id: userId, role: "admin" });
    if (error) { toast.error("Já existe um admin. Peça para te promover."); return; }
    toast.success("Você é admin");
    setIsAdmin(true);
  };

  if (checking) return <main className="grid min-h-screen place-items-center bg-background"><Loader2 className="h-6 w-6 animate-spin" /></main>;

  if (!isAdmin) {
    return (
      <main className="grid min-h-screen place-items-center bg-background p-6">
        <div className="card-premium max-w-md rounded-3xl p-8 text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-violet-300" />
          <h1 className="mt-4 text-xl font-semibold">Área restrita</h1>
          <p className="mt-2 text-sm text-muted-foreground">Se ainda não há nenhum admin, você pode se promover (apenas o primeiro).</p>
          <Button className="mt-6" onClick={selfPromote}>Tornar-me admin</Button>
          <Link to="/dashboard" className="mt-4 block text-xs text-muted-foreground hover:text-foreground">Voltar</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen bg-background text-foreground">
      <header className="border-b border-white/5 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 py-4">
          <Link to="/dashboard" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Área</Link>
          <h1 className="font-semibold">Admin</h1>
          <div className="w-12" />
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8">
        <Tabs defaultValue="credits">
          <TabsList className="bg-white/[0.03] border border-white/5 flex-wrap">
            <TabsTrigger value="credits"><Sparkles className="h-4 w-4 mr-1" /> Créditos Nexora</TabsTrigger>
            <TabsTrigger value="gateway"><Activity className="h-4 w-4 mr-1" /> AI Gateway</TabsTrigger>
            <TabsTrigger value="modules">Módulos</TabsTrigger>
            <TabsTrigger value="videos">Vídeos</TabsTrigger>
            <TabsTrigger value="resources">Recursos</TabsTrigger>
          </TabsList>
          <TabsContent value="credits" className="mt-6"><AdminCreditsPanel /></TabsContent>
          <TabsContent value="gateway" className="mt-6"><AdminAiGatewayPanel /></TabsContent>
          <TabsContent value="modules" className="mt-6"><ModulesPanel /></TabsContent>
          <TabsContent value="videos" className="mt-6"><VideosPanel /></TabsContent>
          <TabsContent value="resources" className="mt-6"><ResourcesPanel /></TabsContent>
        </Tabs>
      </div>
    </main>
  );
}

function ModulesPanel() {
  const [list, setList] = useState<Module[]>([]);
  const [form, setForm] = useState({ number: 1, title: "", description: "", duration: "" });
  const load = async () => {
    const { data } = await supabase.from("modules").select("*").order("position");
    setList((data ?? []) as Module[]);
  };
  useEffect(() => { load(); }, []);
  const add = async () => {
    if (!form.title) return toast.error("Título obrigatório");
    const { error } = await supabase.from("modules").insert({ ...form, position: list.length });
    if (error) return toast.error(error.message);
    setForm({ number: form.number + 1, title: "", description: "", duration: "" });
    load();
  };
  const del = async (id: string) => { await supabase.from("modules").delete().eq("id", id); load(); };
  return (
    <div className="space-y-6">
      <div className="card-premium rounded-2xl p-5 space-y-3">
        <h3 className="font-semibold">Novo módulo</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input type="number" placeholder="Nº" value={form.number} onChange={(e) => setForm({ ...form, number: +e.target.value })} />
          <Input placeholder="Duração (ex: 2h)" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} />
        </div>
        <Input placeholder="Título" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <Textarea placeholder="Descrição" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <Button onClick={add}><Plus className="h-4 w-4" /> Adicionar</Button>
      </div>
      <div className="space-y-2">
        {list.map((m) => (
          <div key={m.id} className="card-premium flex items-center justify-between rounded-xl p-4">
            <div><span className="text-xs text-muted-foreground">#{m.number}</span> <span className="font-medium">{m.title}</span></div>
            <Button size="sm" variant="ghost" onClick={() => del(m.id)}><Trash2 className="h-4 w-4 text-red-400" /></Button>
          </div>
        ))}
      </div>
    </div>
  );
}

function VideosPanel() {
  const [modules, setModules] = useState<Module[]>([]);
  const [list, setList] = useState<Video[]>([]);
  const [form, setForm] = useState({ module_id: "", title: "", url: "", duration: "", language: "pt", has_subtitles_pt: false, description: "", topic: "" });
  const load = async () => {
    const [{ data: m }, { data: v }] = await Promise.all([
      supabase.from("modules").select("*").order("position"),
      supabase.from("complementary_videos").select("*").order("position"),
    ]);
    setModules((m ?? []) as Module[]);
    setList((v ?? []) as Video[]);
  };
  useEffect(() => { load(); }, []);
  const add = async () => {
    if (!form.module_id || !form.title || !form.url) return toast.error("Módulo, título e URL");
    const { error } = await supabase.from("complementary_videos").insert(form);
    if (error) return toast.error(error.message);
    setForm({ ...form, title: "", url: "", duration: "", description: "", topic: "" });
    load();
  };
  const del = async (id: string) => { await supabase.from("complementary_videos").delete().eq("id", id); load(); };
  return (
    <div className="space-y-6">
      <div className="card-premium rounded-2xl p-5 space-y-3">
        <h3 className="font-semibold">Novo vídeo complementar</h3>
        <Select value={form.module_id} onValueChange={(v) => setForm({ ...form, module_id: v })}>
          <SelectTrigger><SelectValue placeholder="Selecione o módulo" /></SelectTrigger>
          <SelectContent>{modules.map((m) => <SelectItem key={m.id} value={m.id}>#{m.number} {m.title}</SelectItem>)}</SelectContent>
        </Select>
        <Input placeholder="Título" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <Input placeholder="URL (YouTube etc)" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
        <div className="grid gap-3 sm:grid-cols-3">
          <Input placeholder="Duração" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} />
          <Select value={form.language} onValueChange={(v) => setForm({ ...form, language: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="pt">Português</SelectItem>
              <SelectItem value="en">Inglês</SelectItem>
            </SelectContent>
          </Select>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.has_subtitles_pt} onChange={(e) => setForm({ ...form, has_subtitles_pt: e.target.checked })} />
            Legenda PT
          </label>
        </div>
        <Input placeholder="Tema" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} />
        <Textarea placeholder="Descrição" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <Button onClick={add}><Plus className="h-4 w-4" /> Adicionar</Button>
      </div>
      <div className="space-y-2">
        {list.map((v) => (
          <div key={v.id} className="card-premium flex items-center justify-between gap-2 rounded-xl p-4">
            <div className="min-w-0">
              <div className="truncate font-medium">{v.title}</div>
              <div className="text-xs text-muted-foreground">{v.language.toUpperCase()} {v.has_subtitles_pt && "· leg PT"} · {v.duration}</div>
            </div>
            <Button size="sm" variant="ghost" onClick={() => del(v.id)}><Trash2 className="h-4 w-4 text-red-400" /></Button>
          </div>
        ))}
      </div>
    </div>
  );
}

function ResourcesPanel() {
  const [list, setList] = useState<Resource[]>([]);
  const [form, setForm] = useState({ section: "prompts", category: "", tool: "", title: "", description: "", content: "", url: "" });
  const load = async () => {
    const { data } = await supabase.from("resource_items").select("*").order("created_at", { ascending: false });
    setList((data ?? []) as Resource[]);
  };
  useEffect(() => { load(); }, []);
  const add = async () => {
    if (!form.title) return toast.error("Título");
    const { error } = await supabase.from("resource_items").insert(form);
    if (error) return toast.error(error.message);
    setForm({ ...form, category: "", tool: "", title: "", description: "", content: "", url: "" });
    load();
  };
  const del = async (id: string) => { await supabase.from("resource_items").delete().eq("id", id); load(); };
  return (
    <div className="space-y-6">
      <div className="card-premium rounded-2xl p-5 space-y-3">
        <h3 className="font-semibold">Novo recurso</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <Select value={form.section} onValueChange={(v) => setForm({ ...form, section: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{SECTIONS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
          </Select>
          <Input placeholder="Categoria" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          <Input placeholder="Ferramenta" value={form.tool} onChange={(e) => setForm({ ...form, tool: e.target.value })} />
        </div>
        <Input placeholder="Título" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <Input placeholder="URL (opcional)" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
        <Textarea placeholder="Descrição" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <Textarea placeholder="Conteúdo / Prompt completo" rows={6} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
        <Button onClick={add}><Plus className="h-4 w-4" /> Adicionar</Button>
      </div>
      <div className="space-y-2">
        {list.map((r) => (
          <div key={r.id} className="card-premium flex items-center justify-between rounded-xl p-4">
            <div className="min-w-0">
              <span className="text-[10px] uppercase text-muted-foreground">{r.section}</span>
              <div className="truncate font-medium">{r.title}</div>
            </div>
            <Button size="sm" variant="ghost" onClick={() => del(r.id)}><Trash2 className="h-4 w-4 text-red-400" /></Button>
          </div>
        ))}
      </div>
    </div>
  );
}

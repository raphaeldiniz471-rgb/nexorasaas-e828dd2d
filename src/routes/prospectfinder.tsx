import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Search, LayoutDashboard, KanbanSquare, Coins, LogOut, MapPin, Star, Phone, Globe, Target, X, Download, Heart } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";
import { pxSearch, pxRoute } from "@/lib/prospect/prospect.functions";
import { approach, presence, scoreLabel } from "@/lib/prospect/score";

type Lead = Database["public"]["Tables"]["px_leads"]["Row"];
type SearchRow = Database["public"]["Tables"]["px_searches"]["Row"];

export const Route = createFileRoute("/prospectfinder")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Prospect Finder — encontre negócios sem site" },
      { name: "description", content: "Encontre empresas locais pelo Google, descubra quem não tem site e transforme em leads qualificados com CRM." },
      { property: "og:title", content: "Prospect Finder" },
      { property: "og:description", content: "Prospecção comercial com Google Maps, Opportunity Score e CRM integrado." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: App,
});

const CRM = [["novo", "Novo"], ["contatado", "Contatado"], ["negociacao", "Em negociação"], ["proposta", "Proposta enviada"], ["cliente", "Cliente"], ["perdido", "Perdido"]] as const;
const crmLabel = (s: string) => CRM.find((c) => c[0] === s)?.[1] ?? s;
const SITE: Record<string, [string, string]> = { ok: ["Possui site", "bg-emerald-500"], problem: ["Site com problemas", "bg-amber-400"], none: ["Sem site identificado", "bg-red-500"], unknown: ["Não verificado", "bg-muted-foreground"] };
const pinColor = (s: string) => (s === "ok" ? "#10b981" : s === "problem" ? "#f59e0b" : "#ef4444");

function Auth() {
  const [up, setUp] = useState(false); const [email, setEmail] = useState(""); const [pw, setPw] = useState(""); const [busy, setBusy] = useState(false);
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const { error } = up ? await supabase.auth.signUp({ email, password: pw, options: { emailRedirectTo: `${location.origin}/prospectfinder` } }) : await supabase.auth.signInWithPassword({ email, password: pw });
    setBusy(false); if (error) toast.error(error.message === "Invalid login credentials" ? "E-mail ou senha incorretos." : error.message);
  }
  async function reset() { if (!email) return toast.error("Digite seu e-mail."); await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/prospectfinder` }); toast.success("Enviamos o link para seu e-mail."); }
  return (
    <div className="flex min-h-screen bg-background">
      <div className="hidden flex-1 flex-col justify-between border-r bg-muted/30 p-12 lg:flex">
        <div className="flex items-center gap-2 font-semibold"><Target className="h-5 w-5 text-primary" />Prospect Finder</div>
        <div className="max-w-md space-y-4"><h1 className="text-4xl font-semibold tracking-tight">Encontre empresas que precisam de você.</h1><p className="text-muted-foreground">Pesquise negócios locais no Google, veja quem não tem site e organize a prospecção do primeiro contato até o fechamento.</p></div>
        <p className="text-xs text-muted-foreground">Dados públicos do Google Maps. Nada é inventado.</p>
      </div>
      <div className="flex flex-1 items-center justify-center p-6">
        <form onSubmit={go} className="w-full max-w-sm space-y-4">
          <h2 className="text-2xl font-semibold tracking-tight">{up ? "Criar conta" : "Entrar"}</h2>
          <Input type="email" placeholder="E-mail" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input type="password" placeholder="Senha" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} />
          <Button className="w-full" disabled={busy}>{up ? "Criar conta" : "Entrar"}</Button>
          <Button type="button" variant="outline" className="w-full" onClick={() => lovable.auth.signInWithOAuth("google", { redirect_uri: `${location.origin}/prospectfinder` })}>Continuar com Google</Button>
          <div className="flex justify-between text-sm"><button type="button" className="text-primary" onClick={() => setUp(!up)}>{up ? "Já tenho conta" : "Criar conta"}</button>{!up && <button type="button" className="text-muted-foreground" onClick={reset}>Esqueci a senha</button>}</div>
        </form>
      </div>
    </div>
  );
}

function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => { supabase.auth.getSession().then(({ data }) => setSession(data.session)); const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s)); return () => data.subscription.unsubscribe(); }, []);
  if (session === undefined) return <div className="flex min-h-screen items-center justify-center"><div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;
  return session ? <Shell /> : <Auth />;
}

function Shell() {
  const [tab, setTab] = useState<"dash" | "search" | "crm" | "credits">("dash");
  const [leads, setLeads] = useState<Lead[]>([]); const [searches, setSearches] = useState<SearchRow[]>([]); const [balance, setBalance] = useState<number | null>(null);
  const [open, setOpen] = useState<Lead | null>(null);
  const load = useCallback(async () => {
    const [l, s, c] = await Promise.all([supabase.from("px_leads").select("*").order("score", { ascending: false }).limit(1000), supabase.from("px_searches").select("*").order("created_at", { ascending: false }).limit(50), supabase.from("px_credits").select("balance").maybeSingle()]);
    setLeads(l.data ?? []); setSearches(s.data ?? []); setBalance(c.data?.balance ?? 100);
  }, []);
  useEffect(() => { void load(); }, [load]);
  async function patch(id: string, p: Partial<Lead>) {
    setLeads((ls) => ls.map((l) => (l.id === id ? { ...l, ...p } : l))); setOpen((o) => (o?.id === id ? { ...o, ...p } : o));
    const { error } = await supabase.from("px_leads").update({ ...p, updated_at: new Date().toISOString() }).eq("id", id); if (error) toast.error("Não foi possível salvar.");
  }
  const nav = [["dash", "Dashboard", LayoutDashboard], ["search", "Pesquisa", Search], ["crm", "CRM", KanbanSquare], ["credits", "Créditos", Coins]] as const;
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4">
          <div className="flex items-center gap-2 font-semibold"><Target className="h-5 w-5 text-primary" /><span className="hidden sm:inline">Prospect Finder</span></div>
          <nav className="flex flex-1 gap-1 overflow-x-auto">{nav.map(([k, l, I]) => <button key={k} onClick={() => setTab(k)} className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors ${tab === k ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground"}`}><I className="h-4 w-4" />{l}</button>)}</nav>
          <span className="rounded-full border px-3 py-1 text-xs tabular-nums">{balance ?? "…"} créditos</span>
          <button aria-label="Sair" onClick={() => supabase.auth.signOut()} className="text-muted-foreground hover:text-foreground"><LogOut className="h-4 w-4" /></button>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">
        {tab === "dash" && <Dashboard leads={leads} searches={searches} go={() => setTab("search")} />}
        {tab === "search" && <SearchView leads={leads} reload={load} onOpen={setOpen} patch={patch} />}
        {tab === "crm" && <CrmView leads={leads.filter((l) => l.crm_status !== "novo" || l.favorite || l.tags.length)} all={leads} onOpen={setOpen} patch={patch} />}
        {tab === "credits" && <Credits balance={balance} searches={searches} />}
      </main>
      {open && <LeadPanel lead={open} close={() => setOpen(null)} patch={patch} />}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) { return <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{value}</p></div>; }

function Dashboard({ leads, searches, go }: { leads: Lead[]; searches: SearchRow[]; go: () => void }) {
  const c = (f: (l: Lead) => boolean) => leads.filter(f).length;
  const clients = c((l) => l.crm_status === "cliente"), contacted = c((l) => l.crm_status !== "novo");
  const funnel = CRM.map(([k, l]) => [l, c((x) => x.crm_status === k)] as const); const max = Math.max(1, ...funnel.map((f) => f[1]));
  if (!leads.length) return <div className="mx-auto max-w-md py-24 text-center"><Target className="mx-auto mb-4 h-10 w-10 text-muted-foreground" /><h2 className="text-xl font-semibold">Nenhuma empresa ainda</h2><p className="mt-2 text-sm text-muted-foreground">Faça sua primeira pesquisa por nicho e cidade para começar a encontrar leads.</p><Button className="mt-6" onClick={go}>Nova pesquisa</Button></div>;
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between"><h1 className="text-2xl font-semibold tracking-tight">Visão geral</h1><Button onClick={go}><Search className="mr-1 h-4 w-4" />Nova pesquisa</Button></div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Empresas encontradas" value={leads.length} /><Stat label="Sem site" value={c((l) => l.site_status === "none")} /><Stat label="Sites problemáticos" value={c((l) => l.site_status === "problem")} /><Stat label="Leads qualificados (75+)" value={c((l) => l.score >= 75)} />
        <Stat label="Contatados" value={contacted} /><Stat label="Propostas" value={c((l) => l.crm_status === "proposta")} /><Stat label="Clientes" value={clients} /><Stat label="Conversão" value={`${contacted ? Math.round((clients / contacted) * 100) : 0}%`} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border bg-card p-5"><h3 className="mb-4 text-sm font-medium">Funil do CRM</h3><div className="space-y-2.5">{funnel.map(([l, n]) => <div key={l} className="flex items-center gap-3 text-sm"><span className="w-32 shrink-0 text-muted-foreground">{l}</span><div className="h-2 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(n / max) * 100}%` }} /></div><span className="w-8 text-right tabular-nums">{n}</span></div>)}</div></div>
        <div className="rounded-xl border bg-card p-5"><h3 className="mb-4 text-sm font-medium">Últimas pesquisas</h3><ul className="divide-y text-sm">{searches.slice(0, 6).map((s) => <li key={s.id} className="flex justify-between py-2"><span className="truncate">{s.query}</span><span className={s.error ? "text-destructive" : "text-muted-foreground"}>{s.error ? "falhou" : `${s.results} empresas`}</span></li>)}</ul></div>
      </div>
    </div>
  );
}

function useLeaflet() {
  const [L, setL] = useState<any>((window as any).L ?? null);
  useEffect(() => {
    if (L) return;
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"; document.head.appendChild(css);
    const s = document.createElement("script"); s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"; s.onload = () => setL((window as any).L); document.head.appendChild(s);
  }, [L]);
  return L;
}

function LeadMap({ leads, selected, onSelect }: { leads: Lead[]; selected: string | null; onSelect: (l: Lead) => void }) {
  const L = useLeaflet(); const el = useRef<HTMLDivElement>(null); const map = useRef<any>(null); const marks = useRef<Map<string, any>>(new Map());
  useEffect(() => {
    if (!L || !el.current) return;
    if (!map.current) { map.current = L.map(el.current).setView([-15.8, -47.9], 4); L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap" }).addTo(map.current); }
    marks.current.forEach((m) => m.remove()); marks.current.clear();
    const pts: [number, number][] = [];
    leads.forEach((l) => {
      if (l.lat == null || l.lng == null) return;
      const m = L.circleMarker([l.lat, l.lng], { radius: 8, color: "#fff", weight: 2, fillColor: pinColor(l.site_status), fillOpacity: 1 }).addTo(map.current);
      m.bindPopup(`<b>${l.name.replace(/</g, "&lt;")}</b><br/>${l.category ?? ""}<br/>⭐ ${l.rating ?? "—"} · ${SITE[l.site_status]?.[0]}<br/>🎯 ${l.score}/100`);
      m.on("click", () => onSelect(l)); marks.current.set(l.id, m); pts.push([l.lat, l.lng]);
    });
    if (pts.length) map.current.fitBounds(pts, { padding: [30, 30], maxZoom: 14 });
  }, [L, leads, onSelect]);
  useEffect(() => { const m = selected && marks.current.get(selected); if (m) { map.current.setView(m.getLatLng(), 15, { animate: true }); m.openPopup(); } }, [selected]);
  return <div ref={el} className="h-full min-h-[420px] w-full rounded-xl border bg-muted" />;
}

function LeadCard({ l, active, onClick, onOpen, patch }: { l: Lead; active: boolean; onClick: () => void; onOpen: () => void; patch: (id: string, p: Partial<Lead>) => void }) {
  const [label, dot] = SITE[l.site_status] ?? SITE.unknown;
  return (
    <div onClick={onClick} className={`cursor-pointer rounded-xl border bg-card p-4 transition-all hover:shadow-sm ${active ? "ring-2 ring-primary" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><p className="truncate font-medium">{l.name}</p><p className="text-xs text-muted-foreground">{l.category}</p></div>
        <div className="text-right"><p className="text-lg font-semibold tabular-nums">{l.score}</p><p className="text-[10px] text-muted-foreground">{scoreLabel(l.score)}</p></div>
      </div>
      <div className="mt-3 space-y-1 text-xs text-muted-foreground">
        {l.address && <p className="flex gap-1.5"><MapPin className="h-3.5 w-3.5 shrink-0" />{l.address}</p>}
        <p className="flex gap-3"><span className="flex items-center gap-1"><Star className="h-3.5 w-3.5" />{l.rating ?? "—"} ({l.reviews ?? 0})</span>{l.phone && <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{l.phone}</span>}</p>
        <p className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${dot}`} />{label}</p>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5" onClick={(e) => e.stopPropagation()}>
        <Button size="sm" variant="secondary" onClick={onOpen}>Ver detalhes</Button>
        {l.maps_url && <Button size="sm" variant="outline" asChild><a href={l.maps_url} target="_blank" rel="noreferrer">Google Maps</a></Button>}
        {l.website && <Button size="sm" variant="outline" asChild><a href={l.website} target="_blank" rel="noreferrer">Website</a></Button>}
        <Button size="sm" variant="outline" onClick={() => { patch(l.id, { crm_status: l.crm_status === "novo" ? "contatado" : l.crm_status, favorite: true }); toast.success("Adicionado ao CRM"); }}>Adicionar ao CRM</Button>
      </div>
    </div>
  );
}

function exportLeads(leads: Lead[], fmt: "csv" | "xls") {
  const head = ["Empresa", "Categoria", "Endereço", "Telefone", "Website", "Google Maps", "Avaliação", "Nº avaliações", "Score", "Status", "Tags", "Observações"];
  const rows = leads.map((l) => [l.name, l.category, l.address, l.phone, l.website, l.maps_url, l.rating, l.reviews, l.score, crmLabel(l.crm_status), l.tags.join(", "), l.notes].map((v) => String(v ?? "")));
  let blob: Blob;
  if (fmt === "csv") blob = new Blob(["\ufeff" + [head, ...rows].map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(";")).join("\n")], { type: "text/csv" });
  else { const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;"); blob = new Blob([`<table><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr>${rows.map((r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join("")}</tr>`).join("")}</table>`], { type: "application/vnd.ms-excel" }); }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `leads.${fmt}`; a.click();
}

function SearchView({ leads, reload, onOpen, patch }: { leads: Lead[]; reload: () => Promise<void>; onOpen: (l: Lead) => void; patch: (id: string, p: Partial<Lead>) => void }) {
  const search = useServerFn(pxSearch);
  const [niche, setNiche] = useState(""); const [loc, setLoc] = useState(""); const [radius, setRadius] = useState(5); const [busy, setBusy] = useState(false);
  const [view, setView] = useState<"both" | "list" | "map">("both"); const [sel, setSel] = useState<string | null>(null);
  const [f, setF] = useState({ site: "all", min: 0, rating: 0, reviews: 0, contact: "all", q: "" });
  async function run(e: React.FormEvent) {
    e.preventDefault(); if (busy) return; setBusy(true);
    try { const r = await search({ data: { niche, location: loc, radiusKm: radius } }); toast.success(`${r.found} empresas encontradas`); await reload(); }
    catch (err: any) { toast.error(err?.message ?? "Falha na pesquisa"); } finally { setBusy(false); }
  }
  const list = useMemo(() => leads.filter((l) => (f.site === "all" || l.site_status === f.site) && l.score >= f.min && (l.rating ?? 0) >= f.rating && (l.reviews ?? 0) >= f.reviews && (f.contact === "all" || (f.contact === "yes") === (l.crm_status !== "novo")) && (!f.q || `${l.name} ${l.category} ${l.address}`.toLowerCase().includes(f.q.toLowerCase()))), [leads, f]);
  const onSelect = useCallback((l: Lead) => { setSel(l.id); document.getElementById(`lead-${l.id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, []);
  const sel_cls = "h-9 rounded-md border bg-background px-2 text-sm";
  return (
    <div className="space-y-4">
      <form onSubmit={run} className="grid gap-2 rounded-xl border bg-card p-4 md:grid-cols-[1fr_1fr_120px_auto]">
        <Input required placeholder="Nicho (ex.: dentistas, barbearias)" value={niche} onChange={(e) => setNiche(e.target.value)} />
        <Input required placeholder="Cidade, bairro, estado ou CEP" value={loc} onChange={(e) => setLoc(e.target.value)} />
        <select className={sel_cls} value={radius} onChange={(e) => setRadius(+e.target.value)}>{[1, 3, 5, 10, 20, 50].map((r) => <option key={r} value={r}>{r} km</option>)}</select>
        <Button disabled={busy}>{busy ? "Pesquisando…" : "Pesquisar (10 créditos)"}</Button>
      </form>
      <div className="flex flex-wrap items-center gap-2">
        <Input className="h-9 w-48" placeholder="Filtrar por nome, bairro…" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <select className={sel_cls} value={f.site} onChange={(e) => setF({ ...f, site: e.target.value })}><option value="all">Todos os sites</option><option value="none">Sem site</option><option value="ok">Com site</option><option value="problem">Site problemático</option></select>
        <select className={sel_cls} value={f.min} onChange={(e) => setF({ ...f, min: +e.target.value })}><option value={0}>Qualquer score</option><option value={50}>Score 50+</option><option value={75}>Score 75+</option></select>
        <select className={sel_cls} value={f.rating} onChange={(e) => setF({ ...f, rating: +e.target.value })}><option value={0}>Qualquer nota</option><option value={4}>Nota 4+</option><option value={4.5}>Nota 4.5+</option></select>
        <select className={sel_cls} value={f.reviews} onChange={(e) => setF({ ...f, reviews: +e.target.value })}><option value={0}>Qualquer nº de avaliações</option><option value={20}>20+ avaliações</option><option value={100}>100+ avaliações</option></select>
        <select className={sel_cls} value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })}><option value="all">Contatados ou não</option><option value="yes">Contatados</option><option value="no">Não contatados</option></select>
        <div className="ml-auto flex gap-1">{(["list", "both", "map"] as const).map((v) => <Button key={v} size="sm" variant={view === v ? "default" : "outline"} onClick={() => setView(v)}>{v === "list" ? "Lista" : v === "map" ? "Mapa" : "Lista + mapa"}</Button>)}
          <Button size="sm" variant="outline" onClick={() => exportLeads(list, "csv")}><Download className="mr-1 h-3.5 w-3.5" />CSV</Button><Button size="sm" variant="outline" onClick={() => exportLeads(list, "xls")}>Excel</Button></div>
      </div>
      <p className="text-xs text-muted-foreground">{list.length} de {leads.length} empresas</p>
      <div className={`grid gap-4 ${view === "both" ? "lg:grid-cols-[minmax(0,420px)_1fr]" : ""}`}>
        {view !== "map" && <div className={`space-y-3 ${view === "both" ? "lg:max-h-[calc(100vh-260px)] lg:overflow-y-auto lg:pr-1" : "grid gap-3 space-y-0 md:grid-cols-2 xl:grid-cols-3"}`}>
          {busy && [0, 1, 2].map((i) => <div key={i} className="h-40 animate-pulse rounded-xl bg-muted" />)}
          {!busy && !list.length && <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">Nenhuma empresa aqui. Faça uma pesquisa ou ajuste os filtros.</p>}
          {list.map((l) => <div id={`lead-${l.id}`} key={l.id}><LeadCard l={l} active={sel === l.id} onClick={() => setSel(l.id)} onOpen={() => onOpen(l)} patch={patch} /></div>)}
        </div>}
        {view !== "list" && <div className="h-[60vh] lg:sticky lg:top-20 lg:h-[calc(100vh-260px)]"><LeadMap leads={list} selected={sel} onSelect={onSelect} /></div>}
      </div>
    </div>
  );
}

function LeadPanel({ lead: l, close, patch }: { lead: Lead; close: () => void; patch: (id: string, p: Partial<Lead>) => void }) {
  const route = useServerFn(pxRoute);
  const [ch, setCh] = useState<"whatsapp" | "email" | "instagram" | "ligacao">("whatsapp"); const [msg, setMsg] = useState(""); const [tag, setTag] = useState(""); const [dist, setDist] = useState("");
  const pres = presence(l);
  const ops = [l.site_status === "none" ? "❌ Website não identificado" : l.site_status === "problem" ? "⚠️ Site com problemas de acesso ou segurança" : "✅ Possui site ativo", pres !== "Boa" ? "⚠️ Presença digital limitada" : "✅ Boa presença digital", (l.reviews ?? 0) >= 20 ? "✅ Muitas avaliações" : null, l.score >= 75 ? "💰 Alto potencial comercial" : null].filter(Boolean);
  function distance() {
    if (l.lat == null || l.lng == null) return;
    navigator.geolocation.getCurrentPosition(async (p) => { try { const r = await route({ data: { from: { lat: p.coords.latitude, lng: p.coords.longitude }, to: { lat: l.lat!, lng: l.lng! } } }); setDist(`${r.km.toFixed(1)} km · ${r.minutes} min de carro`); } catch (e: any) { toast.error(e?.message); } }, () => toast.error("Permita o acesso à localização."));
  }
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-foreground/20 backdrop-blur-sm" onClick={close}>
      <aside className="h-full w-full max-w-lg overflow-y-auto border-l bg-background p-6 shadow-xl animate-in slide-in-from-right" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between"><div><h2 className="text-xl font-semibold tracking-tight">{l.name}</h2><p className="text-sm text-muted-foreground">{l.category}</p></div><button aria-label="Fechar" onClick={close}><X className="h-5 w-5" /></button></div>
        <div className="mt-5 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg border p-3"><p className="text-2xl font-semibold">{l.score}</p><p className="text-[10px] text-muted-foreground">Opportunity Score</p></div>
          <div className="rounded-lg border p-3"><p className="text-sm font-medium">{l.website ? "Encontrado" : "Não identificado"}</p><p className="text-[10px] text-muted-foreground">Website</p></div>
          <div className="rounded-lg border p-3"><p className="text-sm font-medium">{pres}</p><p className="text-[10px] text-muted-foreground">Presença digital</p></div>
        </div>
        <ul className="mt-4 space-y-1 text-sm">{ops.map((o) => <li key={o}>{o}</li>)}</ul>
        <div className="mt-5 space-y-1.5 text-sm">
          {l.address && <p className="flex gap-2"><MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />{l.address}</p>}
          {l.phone && <p className="flex gap-2"><Phone className="h-4 w-4 text-muted-foreground" /><a href={`tel:${l.phone}`}>{l.phone}</a></p>}
          {l.website && <p className="flex gap-2"><Globe className="h-4 w-4 text-muted-foreground" /><a className="truncate text-primary" href={l.website} target="_blank" rel="noreferrer">{l.website}</a></p>}
          <p className="flex gap-2"><Star className="h-4 w-4 text-muted-foreground" />{l.rating ?? "—"} · {l.reviews ?? 0} avaliações</p>
          {l.hours?.length ? <details><summary className="cursor-pointer text-muted-foreground">Horários</summary><ul className="mt-1 text-xs">{l.hours.map((h) => <li key={h}>{h}</li>)}</ul></details> : null}
          <div className="flex gap-2 pt-1">{l.maps_url && <Button size="sm" variant="outline" asChild><a href={l.maps_url} target="_blank" rel="noreferrer">Abrir no Google Maps</a></Button>}<Button size="sm" variant="outline" onClick={distance}>Distância até mim</Button></div>
          {dist && <p className="text-xs text-muted-foreground">{dist}</p>}
        </div>
        <section className="mt-6 space-y-2"><h3 className="text-sm font-medium">Gerar abordagem</h3>
          <div className="flex gap-1">{(["whatsapp", "email", "instagram", "ligacao"] as const).map((c) => <Button key={c} size="sm" variant={ch === c ? "default" : "outline"} onClick={() => { setCh(c); setMsg(approach(l, c)); }}>{c === "ligacao" ? "Ligação" : c === "whatsapp" ? "WhatsApp" : c === "email" ? "E-mail" : "Instagram"}</Button>)}</div>
          <Textarea rows={6} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Escolha um canal para gerar a mensagem com os dados reais desta empresa." />
          {msg && <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(msg); toast.success("Copiado"); }}>Copiar</Button>{ch === "whatsapp" && l.phone && <Button size="sm" asChild><a target="_blank" rel="noreferrer" href={`https://wa.me/55${l.phone.replace(/\D/g, "")}?text=${encodeURIComponent(msg)}`}>Enviar no WhatsApp</a></Button>}</div>}
        </section>
        <section className="mt-6 space-y-2"><h3 className="text-sm font-medium">CRM</h3>
          <div className="flex items-center gap-2"><select className="h-9 flex-1 rounded-md border bg-background px-2 text-sm" value={l.crm_status} onChange={(e) => patch(l.id, { crm_status: e.target.value })}>{CRM.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <Button size="sm" variant="outline" aria-label="Favorito" onClick={() => patch(l.id, { favorite: !l.favorite })}><Heart className={`h-4 w-4 ${l.favorite ? "fill-current text-destructive" : ""}`} /></Button></div>
          <div className="flex flex-wrap gap-1">{l.tags.map((t) => <button key={t} onClick={() => patch(l.id, { tags: l.tags.filter((x) => x !== t) })} className="rounded-full bg-muted px-2 py-0.5 text-xs">{t} ×</button>)}</div>
          <form onSubmit={(e) => { e.preventDefault(); if (tag.trim()) { patch(l.id, { tags: [...new Set([...l.tags, tag.trim()])] }); setTag(""); } }}><Input className="h-8" placeholder="Adicionar tag e Enter" value={tag} onChange={(e) => setTag(e.target.value)} /></form>
          <Textarea rows={3} placeholder="Notas, tarefas e histórico do contato" defaultValue={l.notes ?? ""} onBlur={(e) => e.target.value !== (l.notes ?? "") && patch(l.id, { notes: e.target.value })} />
        </section>
      </aside>
    </div>
  );
}

function CrmView({ leads, all, onOpen, patch }: { leads: Lead[]; all: Lead[]; onOpen: (l: Lead) => void; patch: (id: string, p: Partial<Lead>) => void }) {
  if (!leads.length) return <p className="py-24 text-center text-sm text-muted-foreground">Seu CRM está vazio. Use "Adicionar ao CRM" nos resultados da pesquisa.</p>;
  return (
    <div className="space-y-3"><div className="flex justify-end"><Button size="sm" variant="outline" onClick={() => exportLeads(all, "csv")}><Download className="mr-1 h-3.5 w-3.5" />Exportar tudo</Button></div>
      <div className="flex gap-3 overflow-x-auto pb-2">{CRM.map(([k, label]) => { const col = leads.filter((l) => l.crm_status === k); return (
        <div key={k} className="w-64 shrink-0 rounded-xl bg-muted/50 p-2" onDragOver={(e) => e.preventDefault()} onDrop={(e) => patch(e.dataTransfer.getData("id"), { crm_status: k })}>
          <p className="px-1 pb-2 text-xs font-medium text-muted-foreground">{label} · {col.length}</p>
          <div className="space-y-2">{col.map((l) => <div key={l.id} draggable onDragStart={(e) => e.dataTransfer.setData("id", l.id)} onClick={() => onOpen(l)} className="cursor-grab rounded-lg border bg-card p-3 text-sm shadow-sm"><p className="font-medium">{l.name}</p><p className="text-xs text-muted-foreground">🎯 {l.score} · {SITE[l.site_status]?.[0]}</p>{l.tags.length > 0 && <p className="mt-1 text-[10px] text-muted-foreground">{l.tags.join(" · ")}</p>}</div>)}</div>
        </div>); })}</div>
    </div>
  );
}

function Credits({ balance, searches }: { balance: number | null; searches: SearchRow[] }) {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border bg-card p-6"><p className="text-sm text-muted-foreground">Créditos disponíveis</p><p className="text-4xl font-semibold tabular-nums">{balance ?? "…"}</p><p className="mt-1 text-xs text-muted-foreground">Cada pesquisa usa 10 créditos (até 20 empresas). Pesquisas que falham não são cobradas.</p></div>
      <div className="grid gap-3 md:grid-cols-3">{[["Inicial", "100 créditos", "Grátis"], ["Pro", "1.000 créditos", "Em breve"], ["Agência", "5.000 créditos", "Em breve"]].map(([n, c, p]) => <div key={n} className="rounded-xl border p-5"><p className="font-medium">{n}</p><p className="mt-2 text-2xl font-semibold">{c}</p><p className="text-sm text-muted-foreground">{p}</p></div>)}</div>
      <div className="rounded-xl border bg-card"><h3 className="border-b p-4 text-sm font-medium">Histórico de consumo</h3><ul className="divide-y text-sm">{searches.map((s) => <li key={s.id} className="flex justify-between gap-3 p-3"><span className="truncate">{s.query}<span className="block text-xs text-muted-foreground">{new Date(s.created_at).toLocaleString("pt-BR")}{s.error ? ` — ${s.error}` : ""}</span></span><span className="shrink-0 tabular-nums">−{s.cost}</span></li>)}{!searches.length && <li className="p-4 text-muted-foreground">Nenhuma pesquisa ainda.</li>}</ul></div>
    </div>
  );
}

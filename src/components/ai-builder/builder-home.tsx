import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Search, Plus, FolderOpen, Layers, CalendarDays, Zap, BarChart3, Rocket, Play, PlusCircle, Clock, ArrowRight, ChevronRight, Box, Settings, CheckCircle2, Home, Sparkles, Workflow, LayoutGrid } from "lucide-react";
import { getCreditsState, listLedger } from "@/lib/credits.functions";

type P = { id: string; name: string; updated_at?: string; created_at?: string };
const DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const fmt = (n: number) => n.toLocaleString("pt-BR");
const ago = (d?: string) => {
  if (!d) return "";
  const m = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));
  return m < 1 ? "agora" : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} dia${m >= 2880 ? "s" : ""}`;
};
const TONES = ["from-blue-600 to-blue-800", "from-teal-500 to-teal-700", "from-amber-500 to-orange-700", "from-violet-500 to-violet-800"];

/** Painel inicial do Criador: só dados reais (carteira, extrato e projetos). */
export function BuilderHome(props: {
  name: string; projects: P[]; onNew: () => void; onOpen: (id: string) => void;
  onProjects: () => void; onWorkspace: () => void; onMenu: () => void;
}) {
  const stateFn = useServerFn(getCreditsState);
  const ledgerFn = useServerFn(listLedger);
  const credits = useQuery({ queryKey: ["credits-state"], queryFn: () => stateFn(), staleTime: 15_000 });
  const ledger = useQuery({ queryKey: ["credits-ledger"], queryFn: () => ledgerFn(), staleTime: 30_000 });
  const [q, setQ] = useState("");

  const week = useMemo(() => {
    const out = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (6 - i)); return { d, used: 0 }; });
    let gens = 0, topup = 0;
    for (const r of ledger.data ?? []) {
      const t = new Date(r.created_at); t.setHours(0, 0, 0, 0);
      const slot = out.find((o) => o.d.getTime() === t.getTime());
      if (!slot) continue;
      if (r.delta < 0) { slot.used += -r.delta; gens++; } else topup += r.delta;
    }
    return { days: out, total: out.reduce((s, o) => s + o.used, 0), gens, topup };
  }, [ledger.data]);
  const max = Math.max(1, ...week.days.map((d) => d.used));
  const created7 = props.projects.filter((p) => p.created_at && Date.now() - new Date(p.created_at).getTime() < 7 * 864e5).length;
  const list = props.projects.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));
  const c = credits.data;
  const daily = c?.daily ?? 0, allow = c?.cycleAllowance ?? 0;
  const card = "rounded-2xl border border-blue-400/15 bg-[linear-gradient(160deg,rgba(18,30,64,.75),rgba(8,13,30,.85))] shadow-[0_20px_60px_-30px_rgba(37,99,235,.55)] backdrop-blur";

  return (
    <div className="relative -mx-4 -my-3 min-h-full overflow-hidden bg-[radial-gradient(ellipse_at_80%_0%,rgba(37,99,235,.28),transparent_55%),linear-gradient(180deg,#050a1a,#03060f)] px-4 pb-6 pt-4 text-slate-100 lg:px-8">
      {/* Globo */}
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-28 h-[340px] w-[340px] rounded-full bg-[radial-gradient(circle_at_35%_35%,#3b82f6_0%,#1e3a8a_35%,#0b1640_62%,transparent_70%)] opacity-80 shadow-[0_0_120px_30px_rgba(37,99,235,.35)] lg:-top-40 lg:right-0 lg:h-[520px] lg:w-[520px]">
        <div className="absolute inset-0 rounded-full bg-[radial-gradient(rgba(255,214,140,.7)_1px,transparent_1.5px)] [background-size:14px_14px] opacity-25 [mask-image:radial-gradient(circle,black_45%,transparent_68%)]" />
        <div className="absolute left-1/2 top-1/2 h-[38%] w-[130%] -translate-x-1/2 -translate-y-1/2 -rotate-12 rounded-[50%] border border-blue-300/30" />
      </div>

      <div className="relative flex items-center gap-3">
        <div className="flex h-11 min-w-0 flex-1 items-center gap-3 rounded-xl border border-white/10 bg-white/[.04] px-4 lg:max-w-xl">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar projetos..." className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400" />
        </div>
        <Link to="/perfil" className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/15 bg-slate-800 text-sm font-bold">{(props.name || "?").slice(0, 2).toUpperCase()}</Link>
      </div>

      <div className="relative mt-7 max-w-xl">
        <h1 className="text-3xl font-bold leading-tight tracking-tight lg:text-5xl">Bem-vindo de volta,<br /><span className="text-blue-500">{props.name || "criador"}!</span></h1>
        <p className="mt-3 text-sm text-slate-300 lg:text-lg">Sua criatividade, agora potencializada com a força da Nexora.</p>
        <div className="mt-5 flex items-center gap-4">
          <button type="button" onClick={props.onNew} className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold shadow-[0_0_30px_rgba(37,99,235,.6)] hover:bg-blue-500"><Plus className="h-4 w-4" /> Criar Novo Projeto</button>
          <button type="button" onClick={props.onProjects} className="inline-flex items-center gap-2 text-sm text-slate-200"><span className="grid h-10 w-10 place-items-center rounded-full border border-white/20"><Play className="h-4 w-4 fill-current" /></span> Ver projetos</button>
        </div>
      </div>

      <div className="relative mt-7 grid grid-cols-3 gap-2 lg:gap-5">
        <Link to="/creditos" className={`${card} p-3 lg:p-5`}>
          <div className="flex items-center gap-2 text-xs lg:text-base"><Layers className="h-5 w-5 shrink-0 text-blue-400" /> Créditos Disponíveis</div>
          <div className="mt-2 text-2xl font-bold tabular-nums lg:text-5xl">{c ? (c.unlimited ? "∞" : fmt(c.total)) : "—"}</div>
          <div className="mt-1 text-[10px] text-slate-400 lg:text-sm">extras: {fmt(c?.bonus ?? 0)}</div>
        </Link>
        <div className={`${card} border-emerald-400/30 bg-[linear-gradient(160deg,rgba(6,60,55,.7),rgba(5,20,24,.85))] p-3 lg:p-5`}>
          <div className="flex items-center gap-2 text-xs lg:text-base"><CalendarDays className="h-5 w-5 shrink-0 text-cyan-300" /> Construção Diária</div>
          <div className="mt-2 text-xl font-bold tabular-nums lg:text-5xl">{fmt(daily)}{allow ? ` / ${fmt(allow)}` : ""}</div>
          {allow > 0 && daily >= allow && <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300 lg:text-xs"><CheckCircle2 className="h-3 w-3" /> Limite Atingido</div>}
        </div>
        <div className={`${card} border-violet-400/30 bg-[linear-gradient(160deg,rgba(40,25,90,.7),rgba(12,10,30,.85))] p-3 lg:p-5`}>
          <div className="flex items-center gap-2 text-xs lg:text-base"><Zap className="h-5 w-5 shrink-0 text-violet-300" /> Uso dos Últimos 7 Dias</div>
          <div className="mt-2 text-2xl font-bold tabular-nums lg:text-5xl">{fmt(week.total)}</div>
          <div className="mt-1 text-[10px] text-slate-400 lg:text-sm">créditos consumidos</div>
        </div>
      </div>

      <div className="relative mt-4 grid gap-4 lg:mt-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-5">
        <div className={`${card} p-4 lg:p-6`}>
          <div className="flex items-center gap-3 text-base font-semibold lg:text-lg"><BarChart3 className="h-6 w-6 text-blue-400" /> Performance Geral <span className="ml-auto rounded-lg border border-white/10 px-3 py-1 text-xs font-normal text-slate-300">Últimos 7 dias</span></div>
          <div className="mt-5 flex h-44 items-end gap-3 border-b border-blue-400/20 lg:h-52">
            {week.days.map((d) => (
              <div key={d.d.toISOString()} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-xs tabular-nums text-slate-200">{d.used}</span>
                <div className="w-full max-w-16 rounded-t-md bg-gradient-to-b from-blue-500 to-blue-700 shadow-[0_0_18px_rgba(37,99,235,.45)]" style={{ height: `${Math.max(3, (d.used / max) * 80)}%` }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-3">{week.days.map((d) => <span key={d.d.toISOString()} className="flex-1 text-center text-xs text-slate-400">{DAYS[d.d.getDay()]}</span>)}</div>
        </div>

        <div className={`${card} p-4 lg:p-6`}>
          <div className="flex items-center gap-3 text-base font-semibold lg:text-lg"><Zap className="h-6 w-6 text-blue-400" /> Resumo Rápido</div>
          <div className="mt-3 divide-y divide-white/10">
            {[
              { I: Rocket, l: "Projetos criados - 7 dias", v: fmt(created7), t: "text-blue-300 bg-blue-600/25" },
              { I: Play, l: "Gerações de IA - 7 dias", v: fmt(week.gens), t: "text-blue-300 bg-blue-500/15" },
              { I: PlusCircle, l: "Recargas - 7 dias", v: `+${fmt(week.topup)}`, t: "text-emerald-300 bg-emerald-500/15" },
              { I: Clock, l: "Total de projetos", v: fmt(props.projects.length), t: "text-violet-300 bg-violet-500/15" },
            ].map(({ I, l, v, t }) => (
              <div key={l} className="flex items-center gap-3 py-2.5"><span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${t}`}><I className="h-5 w-5" /></span><span className="min-w-0 flex-1 truncate text-sm text-slate-300">{l}</span><span className="font-semibold tabular-nums">{v}</span></div>
            ))}
          </div>
        </div>

        <div className={`${card} p-4 lg:p-6`}>
          <div className="flex items-center gap-3 text-base font-semibold lg:text-lg"><FolderOpen className="h-6 w-6 text-blue-400" /> Meus Projetos ({props.projects.length})
            <button type="button" onClick={props.onProjects} className="ml-auto inline-flex items-center gap-1 text-sm font-normal text-slate-300 hover:text-white">Ver todos <ArrowRight className="h-4 w-4" /></button></div>
          <div className="mt-3 divide-y divide-white/10">
            {list.length === 0 && <div className="py-6 text-center text-sm text-slate-400">{q ? "Nenhum projeto encontrado." : "Nenhum projeto ainda — crie o primeiro."}</div>}
            {list.slice(0, 5).map((p, i) => (
              <button key={p.id} type="button" onClick={() => props.onOpen(p.id)} className="flex w-full items-center gap-3 py-3 text-left hover:bg-white/[.03]">
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-gradient-to-br ${TONES[i % 4]} text-sm font-bold`}>{p.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase()}</span>
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{p.name}</span><span className="block truncate text-xs text-slate-400">Editado {ago(p.updated_at)}</span></span>
                <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
              </button>
            ))}
          </div>
        </div>

        <div className={`${card} p-4 lg:p-6`}>
          <div className="flex items-center gap-3 text-base font-semibold lg:text-lg"><Zap className="h-6 w-6 text-blue-400" /> Ações Rápidas</div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button type="button" onClick={props.onNew} className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl bg-blue-600 p-3 text-sm shadow-[0_0_24px_rgba(37,99,235,.5)] hover:bg-blue-500"><Plus className="h-6 w-6" /> Criar Novo Projeto</button>
            <button type="button" onClick={props.onWorkspace} className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border border-white/10 bg-white/[.04] p-3 text-sm hover:bg-white/[.08]"><Box className="h-6 w-6 text-blue-300" /> Acessar Workspace</button>
            <Link to="/relatorios" className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border border-white/10 bg-white/[.04] p-3 text-sm hover:bg-white/[.08]"><BarChart3 className="h-6 w-6 text-blue-300" /> Ver Relatórios</Link>
            <Link to="/configuracoes" className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border border-white/10 bg-white/[.04] p-3 text-sm hover:bg-white/[.08]"><Settings className="h-6 w-6 text-blue-300" /> Configurações</Link>
          </div>
        </div>
      </div>

      <nav className="relative mt-5 grid grid-cols-5 rounded-2xl border border-white/10 bg-white/[.03] py-2 text-[11px] text-slate-400 lg:hidden">
        <span className="flex flex-col items-center gap-1 text-blue-400"><Home className="h-5 w-5" />Início</span>
        <button type="button" onClick={props.onProjects} className="flex flex-col items-center gap-1"><FolderOpen className="h-5 w-5" />Projetos</button>
        <Link to="/assistente" className="flex flex-col items-center gap-1"><Sparkles className="h-5 w-5" />Assistente IA</Link>
        <Link to="/assistente" className="flex flex-col items-center gap-1"><Workflow className="h-5 w-5" />Automações</Link>
        <button type="button" onClick={props.onMenu} className="flex flex-col items-center gap-1"><LayoutGrid className="h-5 w-5" />Mais</button>
      </nav>
    </div>
  );
}

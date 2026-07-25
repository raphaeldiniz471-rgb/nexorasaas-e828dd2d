import {
  LayoutDashboard, Wallet, FolderKanban, Users, Calendar, Settings,
  Search, Bell, ChevronRight,
} from "lucide-react";

/** Moldura padrão de janela de software (mesma linguagem da referência). */
export function WindowFrame({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl border border-border/70 bg-card/60 overflow-hidden ${className}`}>
      <div className="flex items-center gap-2 border-b border-border/60 px-3 py-2">
        <span className="h-2 w-2 rounded-full bg-muted-foreground/40" />
        <span className="h-2 w-2 rounded-full bg-muted-foreground/25" />
        <span className="h-2 w-2 rounded-full bg-muted-foreground/15" />
        {title && <span className="ml-2 truncate text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{title}</span>}
      </div>
      {children}
    </div>
  );
}

const SPARK = [12, 18, 15, 26, 22, 34, 30, 44, 39, 52, 48, 66, 61, 78];

export function Sparkline({ height = 56 }: { height?: number }) {
  const max = Math.max(...SPARK);
  const pts = SPARK.map((v, i) => `${(i / (SPARK.length - 1)) * 100},${100 - (v / max) * 92}`).join(" ");
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ height }} className="w-full">
      <polyline points={pts} fill="none" stroke="var(--primary)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function BarsChart({ height = 64 }: { height?: number }) {
  const bars = [40, 62, 35, 78, 55, 90, 47, 70, 58, 84];
  return (
    <div className="flex items-end gap-1.5" style={{ height }}>
      {bars.map((b, i) => (
        <div key={i} className="flex-1 rounded-sm bg-primary/70" style={{ height: `${b}%` }} />
      ))}
    </div>
  );
}

/** Dashboard completo — sidebar, KPIs, gráfico, tabela e notificações. */
export function DashboardMockup() {
  const nav = [
    { icon: LayoutDashboard, label: "Dashboard", active: true },
    { icon: Wallet, label: "Financeiro" },
    { icon: FolderKanban, label: "Projetos" },
    { icon: Users, label: "CRM" },
    { icon: Calendar, label: "Agenda" },
    { icon: Settings, label: "Configurações" },
  ];
  const kpis = [
    { l: "Receita", v: "R$ 48.750,00", d: "+14,5%" },
    { l: "Clientes", v: "1.250", d: "+12,1%" },
    { l: "Projetos", v: "24", d: "+8,1%" },
    { l: "Conversão", v: "18,6%", d: "+6,4%" },
  ];
  const rows = [
    ["Clínica Vet Aurora", "Ativo", "R$ 4.200", "14/05"],
    ["Studio Bauhaus", "Onboarding", "R$ 2.850", "12/05"],
    ["LevelUp Fitness", "Ativo", "R$ 6.100", "09/05"],
    ["Movex Logística", "Proposta", "R$ 9.400", "05/05"],
  ];
  return (
    <WindowFrame title="Nexora — Dashboard">
      <div className="grid grid-cols-[92px_minmax(0,1fr)] sm:grid-cols-[132px_minmax(0,1fr)]">
        <aside className="border-r border-border/60 p-2 sm:p-3">
          <div className="mb-3 flex items-center gap-2 px-1">
            <span className="h-4 w-4 rounded bg-primary" />
            <span className="truncate text-[11px] font-semibold">Nexora</span>
          </div>
          <ul className="space-y-0.5">
            {nav.map((n) => (
              <li
                key={n.label}
                className={`flex items-center gap-1.5 rounded-md px-1.5 py-1.5 text-[10px] ${
                  n.active ? "bg-primary/15 text-foreground" : "text-muted-foreground"
                }`}
              >
                <n.icon className="h-3 w-3 shrink-0" />
                <span className="truncate">{n.label}</span>
              </li>
            ))}
          </ul>
        </aside>
        <div className="min-w-0 p-2 sm:p-3">
          <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <div className="flex min-w-0 items-center gap-1.5 rounded-md border border-border/60 px-2 py-1 text-[10px] text-muted-foreground">
              <Search className="h-3 w-3 shrink-0" /> <span className="truncate">Buscar…</span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Bell className="h-3 w-3 text-muted-foreground" />
              <span className="h-4 w-4 rounded-full bg-primary/40" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {kpis.map((k) => (
              <div key={k.l} className="rounded-lg border border-border/60 p-2">
                <div className="text-[9px] uppercase tracking-wider text-muted-foreground">{k.l}</div>
                <div className="mt-1 truncate text-[12px] font-semibold">{k.v}</div>
                <div className="text-[9px] text-primary">{k.d}</div>
              </div>
            ))}
          </div>
          <div className="mt-2 grid gap-2 lg:grid-cols-[1.6fr_1fr]">
            <div className="rounded-lg border border-border/60 p-2">
              <div className="mb-1 text-[10px] text-muted-foreground">Receita nos últimos 7 dias</div>
              <Sparkline height={64} />
            </div>
            <div className="rounded-lg border border-border/60 p-2">
              <div className="mb-1 text-[10px] text-muted-foreground">Atividades recentes</div>
              <ul className="space-y-1.5">
                {["Novo cliente cadastrado", "Pagamento recebido", "Projeto atualizado"].map((a) => (
                  <li key={a} className="flex items-center gap-1.5 text-[9px] text-muted-foreground">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                    <span className="truncate">{a}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="mt-2 rounded-lg border border-border/60 p-2">
            <div className="mb-1 flex items-center justify-between text-[10px] text-muted-foreground">
              <span>Contas ativas</span>
              <span className="flex items-center gap-1">Ver tudo <ChevronRight className="h-3 w-3" /></span>
            </div>
            <table className="w-full text-left text-[9px]">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="py-1 font-normal">Cliente</th>
                  <th className="py-1 font-normal">Status</th>
                  <th className="py-1 font-normal">MRR</th>
                  <th className="py-1 font-normal">Data</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r[0]} className="border-t border-border/40">
                    <td className="truncate py-1">{r[0]}</td>
                    <td className="py-1">
                      <span className="rounded border border-border/60 px-1 py-0.5 text-[8px] text-muted-foreground">{r[1]}</span>
                    </td>
                    <td className="py-1">{r[2]}</td>
                    <td className="py-1 text-muted-foreground">{r[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </WindowFrame>
  );
}

/** Mockups menores usados na grade de módulos. */
export function ModuleMockup({ variant }: { variant: "finance" | "projects" | "reports" | "crm" | "agenda" }) {
  if (variant === "reports") {
    return (
      <WindowFrame title="Relatórios">
        <div className="space-y-2 p-3">
          <BarsChart height={72} />
          <div className="grid grid-cols-3 gap-2">
            {["Ticket médio", "Churn", "LTV"].map((l) => (
              <div key={l} className="rounded-md border border-border/60 p-1.5">
                <div className="truncate text-[8px] text-muted-foreground">{l}</div>
                <div className="text-[11px] font-semibold">—</div>
              </div>
            ))}
          </div>
        </div>
      </WindowFrame>
    );
  }
  if (variant === "agenda") {
    return (
      <WindowFrame title="Agenda">
        <div className="grid grid-cols-5 gap-1 p-3">
          {Array.from({ length: 20 }).map((_, i) => (
            <div
              key={i}
              className={`h-6 rounded-sm border border-border/50 ${i % 7 === 3 ? "bg-primary/40" : i % 5 === 0 ? "bg-primary/15" : ""}`}
            />
          ))}
        </div>
      </WindowFrame>
    );
  }
  if (variant === "crm") {
    return (
      <WindowFrame title="CRM">
        <div className="grid grid-cols-3 gap-2 p-3">
          {["Leads", "Negociação", "Fechado"].map((c) => (
            <div key={c} className="space-y-1.5">
              <div className="truncate text-[8px] uppercase tracking-wider text-muted-foreground">{c}</div>
              {[0, 1].map((i) => (
                <div key={i} className="rounded-md border border-border/60 p-1.5">
                  <div className="h-1 w-3/4 rounded bg-muted-foreground/30" />
                  <div className="mt-1 h-1 w-1/2 rounded bg-muted-foreground/15" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </WindowFrame>
    );
  }
  if (variant === "projects") {
    return (
      <WindowFrame title="Projetos">
        <div className="space-y-1.5 p-3">
          {["Implantação Vet Aurora", "Site Movex", "Onboarding LevelUp", "Migração Zeev"].map((p, i) => (
            <div key={p} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border/60 px-2 py-1.5">
              <span className="truncate text-[9px]">{p}</span>
              <span className="shrink-0 rounded border border-border/60 px-1 text-[8px] text-muted-foreground">
                {["Em dia", "Atrasado", "Revisão", "Em dia"][i]}
              </span>
            </div>
          ))}
        </div>
      </WindowFrame>
    );
  }
  return (
    <WindowFrame title="Financeiro">
      <div className="space-y-2 p-3">
        <div className="rounded-md border border-border/60 p-2">
          <div className="text-[8px] uppercase tracking-wider text-muted-foreground">Saldo consolidado</div>
          <div className="text-[13px] font-semibold">R$ 128.430,00</div>
          <Sparkline height={40} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[["Entradas", "R$ 62.100"], ["Saídas", "R$ 21.850"]].map(([l, v]) => (
            <div key={l} className="rounded-md border border-border/60 p-1.5">
              <div className="text-[8px] text-muted-foreground">{l}</div>
              <div className="truncate text-[10px] font-medium">{v}</div>
            </div>
          ))}
        </div>
      </div>
    </WindowFrame>
  );
}

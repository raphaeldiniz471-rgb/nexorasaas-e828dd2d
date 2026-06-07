import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/page-shell";
import { Globe, FileText, ShoppingCart, PenSquare, FolderKanban } from "lucide-react";

export const Route = createFileRoute("/_authenticated/portfolio")({ component: Portfolio });

const ICONS: Record<string, any> = { globe: Globe, file: FileText, cart: ShoppingCart, pen: PenSquare };
const COLORS: Record<string, string> = {
  blue: "bg-blue-500/15 text-blue-400", violet: "bg-violet-500/15 text-violet-400",
  emerald: "bg-emerald-500/15 text-emerald-400", amber: "bg-amber-500/15 text-amber-400",
  rose: "bg-rose-500/15 text-rose-400",
};
const STATUS_LABEL: Record<string, string> = {
  em_andamento: "Em andamento", aguardando: "Aguardando", concluido: "Concluído", pausado: "Pausado",
};

function Portfolio() {
  const { data: projects = [] } = useQuery({
    queryKey: ["projects"],
    queryFn: async () => {
      const { data, error } = await supabase.from("projects").select("*").order("progress", { ascending: false });
      if (error) throw error;
      return data as Array<{ id: string; title: string; status: string; progress: number; icon: string; color: string; created_at: string }>;
    },
  });

  const concluidos = projects.filter(p => p.status === "concluido");
  const ativos = projects.filter(p => p.status !== "concluido");

  return (
    <PageShell title="Portfólio" description="Vitrine dos seus projetos.">
      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <KPI label="Total" value={projects.length} color="text-violet-400" />
        <KPI label="Concluídos" value={concluidos.length} color="text-emerald-400" />
        <KPI label="Em produção" value={ativos.length} color="text-sky-400" />
      </div>

      {projects.length === 0 ? (
        <div className="rounded-2xl border border-border/60 bg-card/60 p-12 text-center">
          <FolderKanban className="h-10 w-10 mx-auto opacity-40 mb-3" />
          <p className="text-muted-foreground">Nenhum projeto no portfólio ainda.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map(p => {
            const Icon = ICONS[p.icon] ?? Globe;
            return (
              <div key={p.id} className="group rounded-2xl border border-border/60 bg-card/60 p-5 hover:border-violet-500/40 transition">
                <div className={`h-12 w-12 rounded-xl grid place-items-center mb-4 ${COLORS[p.color] ?? COLORS.blue}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="font-semibold">{p.title}</div>
                <div className="text-xs text-violet-400 mt-1">{STATUS_LABEL[p.status] ?? p.status}</div>
                <div className="mt-4">
                  <div className="flex justify-between text-xs mb-1.5"><span className="text-muted-foreground">Progresso</span><span>{p.progress}%</span></div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-violet-500 to-sky-400" style={{ width: `${p.progress}%` }} />
                  </div>
                </div>
                <div className="mt-4 text-[11px] text-muted-foreground">Criado em {new Date(p.created_at).toLocaleDateString("pt-BR")}</div>
              </div>
            );
          })}
        </div>
      )}
    </PageShell>
  );
}

function KPI({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className={`mt-2 text-3xl font-bold ${color}`}>{value}</div>
    </div>
  );
}

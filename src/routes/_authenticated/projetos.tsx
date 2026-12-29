import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { PageShell } from "@/components/page-shell";
import { Plus, Trash2, Globe, FileText, ShoppingCart, PenSquare } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/projetos")({
  component: Projetos,
});

type Project = {
  id: string; title: string; status: string; progress: number; icon: string; color: string;
};

const ICONS: Record<string, any> = { globe: Globe, file: FileText, cart: ShoppingCart, pen: PenSquare };
const STATUS: Record<string, string> = {
  em_andamento: "Em andamento", aguardando: "Aguardando cliente", concluido: "Concluído", pausado: "Pausado",
};
const COLORS: Record<string, string> = {
  blue: "bg-blue-500/15 text-blue-400",
  violet: "bg-violet-500/15 text-violet-400",
  emerald: "bg-emerald-500/15 text-emerald-400",
  amber: "bg-amber-500/15 text-amber-400",
  rose: "bg-rose-500/15 text-rose-400",
};

export function Projetos() {
  const qc = useQueryClient();
  const { data: projects = [] } = useQuery({
    queryKey: ["projects"],
    queryFn: async () => {
      const { data, error } = await supabase.from("projects").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data as Project[];
    },
    staleTime: 3 * 60_000,
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("projects").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["projects"] }); toast.success("Excluído"); },
  });

  const updateProgress = useMutation({
    mutationFn: async ({ id, progress }: { id: string; progress: number }) => {
      const { error } = await supabase.from("projects").update({ progress }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects"] }),
  });

  return (
    <PageShell title="Projetos" description="Gerencie seus projetos e progresso." actions={<NewProjectDialog />}>
      {projects.length === 0 ? (
        <div className="rounded-2xl border border-border/60 bg-card/60 p-10 text-center">
          <p className="text-muted-foreground">Nenhum projeto. Clique em "Novo projeto" para começar.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((p) => {
            const Icon = ICONS[p.icon] ?? Globe;
            return (
              <div key={p.id} className="rounded-2xl border border-border/60 bg-card/60 p-5">
                <div className="flex items-start gap-3">
                  <div className={`h-10 w-10 rounded-lg grid place-items-center ${COLORS[p.color] ?? COLORS.blue}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1">
                    <div className="font-medium">{p.title}</div>
                    <div className="text-xs text-violet-400">{STATUS[p.status] ?? p.status}</div>
                  </div>
                  <Button size="icon" variant="ghost" onClick={() => del.mutate(p.id)}><Trash2 className="h-4 w-4" /></Button>
                </div>
                <div className="mt-4">
                  <div className="flex justify-between text-xs mb-2">
                    <span className="text-muted-foreground">Progresso</span>
                    <span>{p.progress}%</span>
                  </div>
                  <Slider value={[p.progress]} max={100} step={5}
                    onValueChange={(v) => updateProgress.mutate({ id: p.id, progress: v[0] })} />
                </div>
                <div className="mt-4">
                  <Link to="/projeto/$projectId/console" params={{ projectId: p.id }}>
                    <Button size="sm" variant="outline" className="w-full">Abrir Console</Button>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </PageShell>
  );
}

function NewProjectDialog() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState("em_andamento");
  const [icon, setIcon] = useState("globe");
  const [color, setColor] = useState("blue");

  const create = useMutation({
    mutationFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Sem usuário");
      const { error } = await supabase.from("projects").insert({
        user_id: u.user.id, title, status, icon, color, progress: 0,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      toast.success("Projeto criado"); setOpen(false); setTitle("");
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Plus className="h-4 w-4 mr-1" />Novo projeto</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Novo projeto</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Título</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div>
            <Label>Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(STATUS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Ícone</Label>
              <Select value={icon} onValueChange={setIcon}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="globe">Globo</SelectItem>
                  <SelectItem value="file">Documento</SelectItem>
                  <SelectItem value="cart">Carrinho</SelectItem>
                  <SelectItem value="pen">Caneta</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Cor</Label>
              <Select value={color} onValueChange={setColor}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="blue">Azul</SelectItem>
                  <SelectItem value="violet">Violeta</SelectItem>
                  <SelectItem value="emerald">Verde</SelectItem>
                  <SelectItem value="amber">Âmbar</SelectItem>
                  <SelectItem value="rose">Rosa</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => create.mutate()} disabled={!title || create.isPending}>
            {create.isPending ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

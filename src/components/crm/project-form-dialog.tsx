import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";

export const PROJECT_STATUS: Record<string, string> = {
  planejamento: "Planejamento",
  em_andamento: "Em andamento",
  aguardando_cliente: "Aguardando cliente",
  concluido: "Concluído",
  cancelado: "Cancelado",
};

export type CrmProject = {
  id: string;
  client_id: string;
  name: string;
  description: string | null;
  start_date: string | null;
  due_date: string | null;
  amount: number;
  status: keyof typeof PROJECT_STATUS;
  progress: number;
};

export function ProjectFormDialog({
  open, onOpenChange, clientId, project,
}: { open: boolean; onOpenChange: (o: boolean) => void; clientId: string; project?: CrmProject | null }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    name: "", description: "", start_date: "", due_date: "", amount: "0",
    status: "planejamento" as keyof typeof PROJECT_STATUS, progress: 0,
  });

  useEffect(() => {
    if (project) {
      setForm({
        name: project.name,
        description: project.description ?? "",
        start_date: project.start_date ?? "",
        due_date: project.due_date ?? "",
        amount: String(project.amount ?? 0),
        status: project.status,
        progress: project.progress ?? 0,
      });
    } else {
      setForm({ name: "", description: "", start_date: "", due_date: "", amount: "0", status: "planejamento", progress: 0 });
    }
  }, [project, open]);

  const save = useMutation({
    mutationFn: async () => {
      if (!form.name.trim()) throw new Error("Nome é obrigatório");
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Sem sessão");
      const payload = {
        user_id: u.user.id,
        client_id: clientId,
        name: form.name.trim(),
        description: form.description || null,
        start_date: form.start_date || null,
        due_date: form.due_date || null,
        amount: Number(form.amount) || 0,
        status: form.status as "planejamento" | "em_andamento" | "aguardando_cliente" | "concluido" | "cancelado",
        progress: form.progress,
      };
      if (project) {
        const { error } = await supabase.from("crm_projects").update(payload).eq("id", project.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("crm_projects").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["crm"] });
      toast.success(project ? "Projeto atualizado" : "Projeto criado");
      onOpenChange(false);
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{project ? "Editar projeto" : "Novo projeto"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div>
            <Label>Nome do projeto *</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <Label>Descrição</Label>
            <Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Início</Label><Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
            <div><Label>Entrega</Label><Input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Valor (R$)</Label><Input type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
            <div>
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as any })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(PROJECT_STATUS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Progresso: {form.progress}%</Label>
            <Slider value={[form.progress]} max={100} step={5} onValueChange={(v) => setForm({ ...form, progress: v[0] })} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending ? "Salvando..." : "Salvar projeto"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

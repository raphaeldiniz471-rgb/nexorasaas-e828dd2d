import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";

export const CLIENT_STATUS: Record<string, string> = {
  lead: "Lead",
  negociacao: "Negociação",
  projeto_iniciado: "Projeto iniciado",
  cliente_ativo: "Cliente ativo",
  finalizado: "Finalizado",
};

export type CrmClient = {
  id: string;
  full_name: string;
  company: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  city: string | null;
  notes: string | null;
  status: keyof typeof CLIENT_STATUS;
  avatar_url: string | null;
  last_activity_at: string;
  created_at: string;
};

export function ClientFormDialog({
  open, onOpenChange, client,
}: { open: boolean; onOpenChange: (o: boolean) => void; client?: CrmClient | null }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    full_name: "", company: "", phone: "", whatsapp: "", email: "", city: "", notes: "",
    status: "lead" as keyof typeof CLIENT_STATUS,
  });

  useEffect(() => {
    if (client) {
      setForm({
        full_name: client.full_name ?? "",
        company: client.company ?? "",
        phone: client.phone ?? "",
        whatsapp: client.whatsapp ?? "",
        email: client.email ?? "",
        city: client.city ?? "",
        notes: client.notes ?? "",
        status: client.status,
      });
    } else {
      setForm({ full_name: "", company: "", phone: "", whatsapp: "", email: "", city: "", notes: "", status: "lead" });
    }
  }, [client, open]);

  const save = useMutation({
    mutationFn: async () => {
      if (!form.full_name.trim()) throw new Error("Nome é obrigatório");
      const waDigits = (form.whatsapp || "").replace(/\D/g, "");
      if (waDigits.length < 10) throw new Error("WhatsApp é obrigatório para o fluxo de CRM WhatsApp.");
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Sem sessão");
      const payload = {
        user_id: u.user.id,
        full_name: form.full_name.trim(),
        company: form.company || null,
        phone: form.phone || null,
        whatsapp: form.whatsapp || null,
        email: form.email || null,
        city: form.city || null,
        notes: form.notes || null,
        status: form.status as "lead" | "negociacao" | "projeto_iniciado" | "cliente_ativo" | "finalizado",
      };
      if (client) {
        const { error } = await supabase.from("crm_clients").update(payload).eq("id", client.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("crm_clients").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["crm"] });
      toast.success(client ? "Cliente atualizado" : "Cliente criado");
      onOpenChange(false);
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{client ? "Editar cliente" : "Novo cliente"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div>
            <Label>Nome completo *</Label>
            <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Empresa</Label><Input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></div>
            <div><Label>Cidade</Label><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Telefone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div>
              <Label>WhatsApp *</Label>
              <Input
                required
                placeholder="(21) 99700-2538"
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              />
              <p className="text-xs text-muted-foreground mt-1">Obrigatório para envio de templates via WhatsApp.</p>
            </div>
          </div>
          <div><Label>E-mail</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div>
            <Label>Status</Label>
            <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as any })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(CLIENT_STATUS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Observações</Label>
            <Textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending ? "Salvando..." : "Salvar cliente"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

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

export const PAYMENT_STATUS: Record<string, string> = {
  pago: "Pago",
  parcial: "Parcial",
  pendente: "Pendente",
  atrasado: "Atrasado",
};

export type CrmPayment = {
  id: string;
  client_id: string;
  project_id: string | null;
  amount_total: number;
  amount_paid: number;
  payment_method: string | null;
  payment_date: string | null;
  status: keyof typeof PAYMENT_STATUS;
  notes: string | null;
};

export function PaymentFormDialog({
  open, onOpenChange, clientId, projects, payment,
}: {
  open: boolean; onOpenChange: (o: boolean) => void; clientId: string;
  projects: { id: string; name: string }[]; payment?: CrmPayment | null;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    project_id: "", amount_total: "0", amount_paid: "0", payment_method: "",
    payment_date: "", status: "pendente" as keyof typeof PAYMENT_STATUS, notes: "",
  });

  useEffect(() => {
    if (payment) {
      setForm({
        project_id: payment.project_id ?? "",
        amount_total: String(payment.amount_total),
        amount_paid: String(payment.amount_paid),
        payment_method: payment.payment_method ?? "",
        payment_date: payment.payment_date ?? "",
        status: payment.status,
        notes: payment.notes ?? "",
      });
    } else {
      setForm({ project_id: "", amount_total: "0", amount_paid: "0", payment_method: "", payment_date: "", status: "pendente", notes: "" });
    }
  }, [payment, open]);

  const save = useMutation({
    mutationFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Sem sessão");
      const payload = {
        user_id: u.user.id,
        client_id: clientId,
        project_id: form.project_id || null,
        amount_total: Number(form.amount_total) || 0,
        amount_paid: Number(form.amount_paid) || 0,
        payment_method: form.payment_method || null,
        payment_date: form.payment_date || null,
        status: form.status as "pago" | "parcial" | "pendente" | "atrasado",
        notes: form.notes || null,
      };
      if (payment) {
        const { error } = await supabase.from("crm_payments").update(payload).eq("id", payment.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("crm_payments").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["crm"] });
      toast.success(payment ? "Pagamento atualizado" : "Pagamento registrado");
      onOpenChange(false);
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{payment ? "Editar pagamento" : "Novo pagamento"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div>
            <Label>Projeto</Label>
            <Select value={form.project_id || "none"} onValueChange={(v) => setForm({ ...form, project_id: v === "none" ? "" : v })}>
              <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sem projeto</SelectItem>
                {projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Valor combinado</Label><Input type="number" step="0.01" value={form.amount_total} onChange={(e) => setForm({ ...form, amount_total: e.target.value })} /></div>
            <div><Label>Valor recebido</Label><Input type="number" step="0.01" value={form.amount_paid} onChange={(e) => setForm({ ...form, amount_paid: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Forma de pagamento</Label><Input placeholder="PIX, cartão..." value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })} /></div>
            <div><Label>Data</Label><Input type="date" value={form.payment_date} onChange={(e) => setForm({ ...form, payment_date: e.target.value })} /></div>
          </div>
          <div>
            <Label>Status</Label>
            <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as any })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(PAYMENT_STATUS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Observações</Label>
            <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

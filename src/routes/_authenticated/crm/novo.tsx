import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageShell } from "@/components/page-shell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/crm/novo")({
  head: () => ({ meta: [{ title: "Novo cliente — CRM Nexora" }, { name: "description", content: "Cadastro de contato e dados do cliente." }, { property: "og:title", content: "Novo cliente — CRM Nexora" }, { property: "og:description", content: "Cadastro de contato e dados do cliente." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: CrmNewView,
});

function CrmNewView() {
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { isSubmitting } } = useForm();

  const onSubmit = async (data: any) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Usuário não autenticado");

      const { data: client, error } = await supabase
        .from("crm_clients")
        .insert([{
          full_name: data.full_name,
          email: data.email,
          phone: data.phone,
          company: data.company,
          notes: data.notes,
          status: "lead",
          user_id: user.id
        }])
        .select()
        .single();

      if (error) throw error;
      toast.success("Cliente criado com sucesso!");
      navigate({ to: "/crm/$id", params: { id: client.id } });
    } catch (err: any) {
      toast.error("Erro ao criar cliente: " + err.message);
    }
  };

  return (
    <PageShell title="Novo Cliente" description="Cadastre um novo lead ou cliente no sistema.">
      <Card>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="full_name">Nome Completo</Label>
                <Input id="full_name" {...register("full_name", { required: true })} placeholder="Ex: João Silva" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" {...register("email")} placeholder="joao@empresa.com" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Telefone</Label>
                <Input id="phone" {...register("phone")} placeholder="(11) 99999-9999" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="company">Empresa</Label>
                <Input id="company" {...register("company")} placeholder="Nome da Empresa" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notas</Label>
              <Textarea id="notes" {...register("notes")} placeholder="Observações adicionais..." />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => window.history.back()}>Cancelar</Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Salvando..." : "Criar Cliente"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </PageShell>
  );
}

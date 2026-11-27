import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageShell } from "@/components/page-shell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useEffect } from "react";

export const Route = createFileRoute("/_authenticated/crm/$id/editar")({
  head: () => ({ meta: [{ title: "Editar cliente — CRM Nexora" }, { name: "description", content: "Atualização dos dados do cliente." }, { property: "og:title", content: "Editar cliente — CRM Nexora" }, { property: "og:description", content: "Atualização dos dados do cliente." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: CrmEditView,
});

function CrmEditView() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm();

  const { data: client, isLoading } = useQuery({
    queryKey: ["crm", "client", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("crm_clients").select("*").eq("id", id).single();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (client) reset(client);
  }, [client, reset]);

  const onSubmit = async (data: any) => {
    try {
      const { error } = await supabase
        .from("crm_clients")
        .update({
          full_name: data.full_name,
          email: data.email,
          phone: data.phone,
          company: data.company,
          notes: data.notes,
          status: data.status
        })
        .eq("id", id);

      if (error) throw error;
      toast.success("Cliente atualizado!");
      navigate({ to: "/crm/$id", params: { id } });
    } catch (err: any) {
      toast.error("Erro ao atualizar: " + err.message);
    }
  };

  if (isLoading) return <PageShell title="Carregando..."><div className="h-40 animate-pulse bg-muted rounded-xl" /></PageShell>;

  return (
    <PageShell title={`Editar: ${client?.full_name}`} description="Atualize as informações do registro.">
      <Card>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="full_name">Nome Completo</Label>
                <Input id="full_name" {...register("full_name", { required: true })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" {...register("email")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Telefone</Label>
                <Input id="phone" {...register("phone")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="company">Empresa</Label>
                <Input id="company" {...register("company")} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notas</Label>
              <Textarea id="notes" {...register("notes")} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => window.history.back()}>Cancelar</Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Salvando..." : "Salvar Alterações"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </PageShell>
  );
}

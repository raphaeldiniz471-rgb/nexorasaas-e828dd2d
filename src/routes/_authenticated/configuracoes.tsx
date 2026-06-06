import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/page-shell";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ComingSoon } from "@/components/page-shell";
import { ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  component: Configuracoes,
});

function Configuracoes() {
  return (
    <PageShell title="Configurações" description="Integrações, segurança, notificações e preferências.">
      <Tabs defaultValue="integracoes">
        <TabsList>
          <TabsTrigger value="integracoes">Integrações</TabsTrigger>
          <TabsTrigger value="seguranca">Segurança</TabsTrigger>
          <TabsTrigger value="notif">Notificações</TabsTrigger>
          <TabsTrigger value="pref">Preferências</TabsTrigger>
        </TabsList>

        <TabsContent value="integracoes" className="mt-4 space-y-4">
          <div className="card-premium rounded-xl p-5">
            <h3 className="font-semibold mb-2">Conexão Bancária</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Conecte seu banco ou carteira digital via Access Token, API Key ou Open Finance.
              A sincronização atualiza receitas, gastos e gráficos automaticamente.
            </p>
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 flex gap-2 text-sm">
              <ShieldCheck className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
              <span className="text-amber-200/80">
                A Nexora não armazena credenciais bancárias. Todos os dados são criptografados e
                usados apenas para sincronização financeira.
              </span>
            </div>
          </div>
          <ComingSoon note="Formulários de Access Token / API Key, instruções passo a passo e botões de Testar / Atualizar / Desconectar — Fase 4." />
        </TabsContent>

        <TabsContent value="seguranca" className="mt-4"><ComingSoon /></TabsContent>
        <TabsContent value="notif" className="mt-4"><ComingSoon /></TabsContent>
        <TabsContent value="pref" className="mt-4"><ComingSoon /></TabsContent>
      </Tabs>
    </PageShell>
  );
}

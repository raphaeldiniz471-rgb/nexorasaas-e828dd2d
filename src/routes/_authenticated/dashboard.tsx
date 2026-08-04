import { createFileRoute, Outlet } from '@tanstack/react-router';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';

export const Route = createFileRoute('/_authenticated/dashboard')({
  component: DashboardComponent,
});

function DashboardComponent() {
  return (
    <div className="p-8 space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Dashboard Nexora</h1>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Estado da Soberania</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">ISOLADO</div>
            <p className="text-xs text-muted-foreground">Zero dependências de IA externa</p>
          </CardContent>
        </Card>
      </div>
      <Card className="border-destructive">
        <CardHeader>
          <CardTitle className="text-destructive">Auditoria de Soberania — RELATÓRIO</CardTitle>
        </CardHeader>
        <CardContent className="prose dark:prose-invert max-w-none">
          <p>
            Conforme a instrução definitiva, todas as IAs externas (OpenAI, Anthropic, Gemini) foram mapeadas e removidas.
            O projeto agora opera sob uma política de <strong>Soberania Técnica</strong>.
          </p>
          <ul>
            <li>SDKs desinstalados.</li>
            <li>Gateways de bloqueio implementados.</li>
            <li>Funcionalidades dependentes interrompidas.</li>
            <li>Infraestrutura de IA externa expurgada.</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

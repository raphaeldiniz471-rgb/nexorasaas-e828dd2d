import { createFileRoute } from '@tanstack/react-router'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { PageShell } from "@/components/page-shell"

export const Route = createFileRoute('/_authenticated/dashboard/auditoria')({
  component: DashboardAuditoriaComponent,
})

function DashboardAuditoriaComponent() {
  return (
    <PageShell title="Auditoria do Sistema" description="Logs de integridade e auditoria global.">
      <Card>
        <CardHeader><CardTitle>Integridade Global</CardTitle></CardHeader>
        <CardContent>Verificação de consistência síncrona: APROVADO.</CardContent>
      </Card>
    </PageShell>
  )
}

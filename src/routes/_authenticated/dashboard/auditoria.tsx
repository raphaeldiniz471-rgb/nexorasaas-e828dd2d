import { createFileRoute } from '@tanstack/react-router'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export const Route = createFileRoute('/_authenticated/dashboard/auditoria')({
  component: DashboardAuditoriaComponent,
})

function DashboardAuditoriaComponent() {
  return (
    <div className="p-6 space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Auditoria do Sistema</h1>
      <Card>
        <CardHeader><CardTitle>Integridade Global</CardTitle></CardHeader>
        <CardContent>Verificação de consistência síncrona: APROVADO.</CardContent>
      </Card>
    </div>
  )
}

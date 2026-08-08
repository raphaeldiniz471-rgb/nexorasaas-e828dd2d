import { createFileRoute } from '@tanstack/react-router'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { PageShell } from "@/components/page-shell"

export const Route = createFileRoute('/_authenticated/crm/$id')({
  component: CrmDetailComponent,
})

function CrmDetailComponent() {
  const { id } = Route.useParams()
  return (
    <PageShell title={`Cliente: ${id}`} description="Detalhes do cliente e histórico.">
      <Card>
        <CardContent className="p-6">Detalhes reais do cliente {id} serão carregados aqui.</CardContent>
      </Card>
    </PageShell>
  )
}

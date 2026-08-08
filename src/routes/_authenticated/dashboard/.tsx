import { createFileRoute } from '@tanstack/react-router'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { PageShell } from "@/components/page-shell"

export const Route = createFileRoute('/_authenticated/dashboard/$id')({
  component: DashboardDetailComponent,
})

function DashboardDetailComponent() {
  const { id } = Route.useParams()
  return (
    <PageShell title={`Painel de Controle: ${id}`} description="Monitoramento em tempo real do item selecionado.">
      <Card>
        <CardHeader><CardTitle>Status do Item</CardTitle></CardHeader>
        <CardContent>Monitoramento ativo para o ID {id}. Dados reais serão carregados aqui via RLS/Supabase.</CardContent>
      </Card>
    </PageShell>
  )
}

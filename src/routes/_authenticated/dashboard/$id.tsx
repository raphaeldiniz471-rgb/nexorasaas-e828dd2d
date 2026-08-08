import { createFileRoute } from '@tanstack/react-router'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export const Route = createFileRoute('/_authenticated/dashboard/$id')({
  component: DashboardDetailComponent,
})

function DashboardDetailComponent() {
  const { id } = Route.useParams()
  return (
    <div className="p-6 space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Painel de Controle: {id}</h1>
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Visão Geral</TabsTrigger>
          <TabsTrigger value="metrics">Métricas</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <Card>
            <CardHeader><CardTitle>Status do Item</CardTitle></CardHeader>
            <CardContent>Monitoramento ativo para o ID {id}.</CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

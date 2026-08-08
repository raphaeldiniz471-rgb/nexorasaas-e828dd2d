import { createFileRoute } from '@tanstack/react-router'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

export const Route = createFileRoute('/_authenticated/crm/$id/editar')({
  component: CrmEditarComponent,
})

function CrmEditarComponent() {
  const { id } = Route.useParams()
  return (
    <div className="p-6 space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Editar Registro: {id}</h1>
        <p className="text-muted-foreground">Atualize as informações do registro selecionado.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Edição de Dados</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-32 w-full" />
          <div className="flex justify-end gap-2">
            <Skeleton className="h-10 w-32" />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

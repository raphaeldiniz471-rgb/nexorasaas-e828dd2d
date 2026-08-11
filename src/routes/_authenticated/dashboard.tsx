import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getTaskStats, getTasks } from "@/lib/tasks.functions";
import { 
  CheckCircle2, 
  Circle, 
  Clock, 
  AlertTriangle, 
  ListTodo,
  TrendingUp
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: DashboardPage,
});

function DashboardPage() {
  const getStatsFn = useServerFn(getTaskStats);
  const getTasksFn = useServerFn(getTasks);

  const { data: stats, isLoading: isLoadingStats } = useQuery({
    queryKey: ["task-stats"],
    queryFn: () => getStatsFn(),
  });

  const { data: recentTasks, isLoading: isLoadingTasks } = useQuery({
    queryKey: ["recent-tasks"],
    queryFn: () => getTasksFn({ data: {} }),
  });

  if (isLoadingStats || isLoadingTasks) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const statCards = [
    { label: "Total", value: stats?.total || 0, icon: ListTodo, color: "text-blue-500" },
    { label: "Pendentes", value: stats?.pending || 0, icon: Circle, color: "text-yellow-500" },
    { label: "Em Andamento", value: stats?.inProgress || 0, icon: Clock, color: "text-indigo-500" },
    { label: "Concluídas", value: stats?.completed || 0, icon: CheckCircle2, color: "text-green-500" },
    { label: "Alta Prioridade", value: stats?.highPriority || 0, icon: AlertTriangle, color: "text-red-500" },
    { label: "Próximas do Prazo", value: stats?.nearDue || 0, icon: TrendingUp, color: "text-orange-500" },
  ];

  return (
    <div className="space-y-6 p-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">Bem-vindo ao TaskFlow. Aqui está o resumo das suas tarefas.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-1">
        <Card>
          <CardHeader>
            <CardTitle>Tarefas Recentes</CardTitle>
          </CardHeader>
          <CardContent>
            {recentTasks && recentTasks.length > 0 ? (
              <div className="space-y-4">
                {recentTasks.slice(0, 5).map((task: any) => (
                  <div key={task.id} className="flex items-center justify-between border-b pb-4 last:border-0 last:pb-0">
                    <div className="space-y-1">
                      <p className="text-sm font-medium leading-none">{task.title}</p>
                      <p className="text-sm text-muted-foreground">{task.description || "Sem descrição"}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={task.priority === 'high' ? 'destructive' : 'secondary'}>
                        {task.priority}
                      </Badge>
                      <Badge variant={task.status === 'completed' ? 'default' : 'outline'}>
                        {task.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-6 text-muted-foreground">
                Nenhuma tarefa recente encontrada. Comece criando uma!
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

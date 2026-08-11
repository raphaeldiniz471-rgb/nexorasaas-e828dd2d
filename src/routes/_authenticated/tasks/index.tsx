import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getTasks, updateTask, deleteTask } from "@/lib/tasks.functions";
import { useState } from "react";
import { 
  Plus, 
  Search, 
  Filter, 
  MoreVertical, 
  Pencil, 
  Trash2, 
  CheckCircle2, 
  Circle,
  Clock,
  ListTodo
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/tasks/")({
  component: TasksPage,
});

function TasksPage() {
  const qc = useQueryClient();
  const getTasksFn = useServerFn(getTasks);
  const updateTaskFn = useServerFn(updateTask);
  const deleteTaskFn = useServerFn(deleteTask);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [priorityFilter, setPriorityFilter] = useState<string | undefined>();

  const { data: tasks, isLoading } = useQuery({
    queryKey: ["tasks", search, statusFilter, priorityFilter],
    queryFn: () => getTasksFn({ data: { search, status: statusFilter as any, priority: priorityFilter as any } }),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async (task: any) => {
      const nextStatus = task.status === "completed" ? "pending" : "completed";
      return updateTaskFn({ data: { id: task.id, status: nextStatus } });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tasks"] });
      qc.invalidateQueries({ queryKey: ["task-stats"] });
      toast.success("Status atualizado");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTaskFn({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tasks"] });
      qc.invalidateQueries({ queryKey: ["task-stats"] });
      toast.success("Tarefa excluída");
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Tarefas</h1>
          <p className="text-muted-foreground">Gerencie suas tarefas diárias com facilidade.</p>
        </div>
        <Link to="/tasks/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" /> Nova Tarefa
          </Button>
        </Link>
      </div>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Pesquisar tarefas..."
            className="pl-8"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <Filter className="mr-2 h-4 w-4" /> {statusFilter || "Status"}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => setStatusFilter(undefined)}>Todos</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setStatusFilter("pending")}>Pendente</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setStatusFilter("in_progress")}>Em Andamento</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setStatusFilter("completed")}>Concluída</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <Filter className="mr-2 h-4 w-4" /> {priorityFilter || "Prioridade"}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => setPriorityFilter(undefined)}>Todas</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setPriorityFilter("low")}>Baixa</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setPriorityFilter("medium")}>Média</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setPriorityFilter("high")}>Alta</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="grid gap-4">
        {tasks && tasks.length > 0 ? (
          tasks.map((task: any) => (
            <Card key={task.id} className={task.status === 'completed' ? 'opacity-60' : ''}>
              <CardContent className="p-4 flex items-center gap-4">
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={() => toggleStatusMutation.mutate(task)}
                >
                  {task.status === "completed" ? (
                    <CheckCircle2 className="h-6 w-6 text-green-500" />
                  ) : (
                    <Circle className="h-6 w-6" />
                  )}
                </Button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className={`font-semibold truncate ${task.status === 'completed' ? 'line-through' : ''}`}>
                      {task.title}
                    </h3>
                    <Badge variant={task.priority === 'high' ? 'destructive' : 'secondary'} className="text-[10px] py-0">
                      {task.priority}
                    </Badge>
                  </div>
                  {task.description && (
                    <p className="text-sm text-muted-foreground truncate">{task.description}</p>
                  )}
                  {task.due_date && (
                    <div className="flex items-center gap-1 mt-1 text-[10px] text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {new Date(task.due_date).toLocaleDateString()}
                    </div>
                  )}
                </div>
                
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <Link to="/tasks/$taskId" params={{ taskId: task.id }}>
                      <DropdownMenuItem>
                        <Pencil className="mr-2 h-4 w-4" /> Editar
                      </DropdownMenuItem>
                    </Link>
                    <DropdownMenuItem 
                      className="text-destructive"
                      onClick={() => confirm("Excluir tarefa?") && deleteMutation.mutate(task.id)}
                    >
                      <Trash2 className="mr-2 h-4 w-4" /> Excluir
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </CardContent>
            </Card>
          ))
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
            <div className="h-20 w-20 bg-muted rounded-full flex items-center justify-center">
              <ListTodo className="h-10 w-10 text-muted-foreground" />
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-medium">Nenhuma tarefa encontrada</h3>
              <p className="text-muted-foreground">Que tal começar criando sua primeira tarefa?</p>
            </div>
            <Link to="/tasks/new">
              <Button>Criar Minha Primeira Tarefa</Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

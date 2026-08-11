import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getTask, updateTask, deleteTask } from "@/lib/tasks.functions";
import { useState, useEffect } from "react";
import { ArrowLeft, Save, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/tasks/$taskId")({
  component: EditTaskPage,
});

function EditTaskPage() {
  const { taskId } = Route.useParams();
  const qc = useQueryClient();
  const navigate = useNavigate();
  
  const getTaskFn = useServerFn(getTask);
  const updateTaskFn = useServerFn(updateTask);
  const deleteTaskFn = useServerFn(deleteTask);

  const { data: task, isLoading: isFetching } = useQuery({
    queryKey: ["task", taskId],
    queryFn: () => getTaskFn({ data: { id: taskId } }),
  });

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("");
  const [status, setStatus] = useState("");
  const [dueDate, setDueDate] = useState("");

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDescription(task.description || "");
      setPriority(task.priority);
      setStatus(task.status);
      setDueDate(task.due_date ? new Date(task.due_date).toISOString().split('T')[0] : "");
    }
  }, [task]);

  const updateMutation = useMutation({
    mutationFn: (data: any) => updateTaskFn({ data: { id: taskId, ...data } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tasks"] });
      qc.invalidateQueries({ queryKey: ["task", taskId] });
      qc.invalidateQueries({ queryKey: ["task-stats"] });
      toast.success("Tarefa atualizada com sucesso!");
      navigate({ to: "/tasks" });
    },
    onError: (error: any) => {
      toast.error(error.message || "Erro ao atualizar tarefa");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteTaskFn({ data: { id: taskId } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tasks"] });
      qc.invalidateQueries({ queryKey: ["task-stats"] });
      toast.success("Tarefa excluída");
      navigate({ to: "/tasks" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("O título é obrigatório");
      return;
    }
    updateMutation.mutate({
      title,
      description,
      priority,
      status,
      due_date: dueDate || null,
    });
  };

  if (isFetching) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6 max-w-2xl mx-auto">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/tasks">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <h1 className="text-3xl font-bold tracking-tight">Editar Tarefa</h1>
        </div>
        <Button 
          variant="destructive" 
          size="icon"
          onClick={() => confirm("Excluir esta tarefa?") && deleteMutation.mutate()}
          disabled={deleteMutation.isPending || updateMutation.isPending}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="title">Título</Label>
          <Input 
            id="title" 
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={updateMutation.isPending}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Descrição</Label>
          <Textarea 
            id="description" 
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={updateMutation.isPending}
          />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="status">Status</Label>
            <Select 
              value={status} 
              onValueChange={setStatus}
              disabled={updateMutation.isPending}
            >
              <SelectTrigger id="status">
                <SelectValue placeholder="Selecione o status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pending">Pendente</SelectItem>
                <SelectItem value="in_progress">Em Andamento</SelectItem>
                <SelectItem value="completed">Concluída</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="priority">Prioridade</Label>
            <Select 
              value={priority} 
              onValueChange={setPriority}
              disabled={updateMutation.isPending}
            >
              <SelectTrigger id="priority">
                <SelectValue placeholder="Selecione a prioridade" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Baixa</SelectItem>
                <SelectItem value="medium">Média</SelectItem>
                <SelectItem value="high">Alta</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="due_date">Data de Vencimento</Label>
          <Input 
            id="due_date" 
            type="date" 
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            disabled={updateMutation.isPending}
          />
        </div>

        <div className="flex justify-end gap-2">
          <Link to="/tasks">
            <Button variant="ghost" type="button" disabled={updateMutation.isPending}>
              Cancelar
            </Button>
          </Link>
          <Button type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Salvar Alterações
          </Button>
        </div>
      </form>
    </div>
  );
}

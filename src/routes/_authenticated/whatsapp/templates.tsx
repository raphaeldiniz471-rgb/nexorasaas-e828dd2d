import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, Plus, Copy, Trash2, Pencil } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  waListTemplates, waUpsertTemplate, waDeleteTemplate, waDuplicateTemplate,
} from "@/lib/whatsapp.functions";

export const Route = createFileRoute("/_authenticated/whatsapp/templates")({
  head: () => ({ meta: [
    { title: "Templates de WhatsApp — Nexora" },
    { name: "description", content: "Modelos de mensagem e suas categorias de atendimento." },
    { property: "og:title", content: "Templates de WhatsApp — Nexora" },
    { property: "og:description", content: "Modelos de mensagem e suas categorias de atendimento." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: TemplatesPage,
});

const CATEGORIES: Record<string, string> = {
  boas_vindas: "Boas-vindas",
  pos_venda: "Pós-venda",
  pagamento: "Pagamento",
  cobranca: "Cobrança",
  lembrete: "Lembrete",
  consulta: "Consulta",
  nutricao: "Nutrição",
  promocao: "Promoções",
  personalizado: "Personalizado",
};

function TemplatesPage() {
  const qc = useQueryClient();
  const list = useServerFn(waListTemplates);
  const del = useServerFn(waDeleteTemplate);
  const dup = useServerFn(waDuplicateTemplate);
  const { data: templates = [] } = useQuery({ queryKey: ["wa-templates"], queryFn: () => list() });
  const [editing, setEditing] = useState<any | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["wa-templates"] });

  return (
    <div className="nx-suite mx-auto max-w-7xl space-y-6">
      <div className="nx-suite-heading flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm"><Link to="/whatsapp"><ArrowLeft className="h-4 w-4" /></Link></Button>
          <h1 className="text-2xl font-bold">Templates de mensagem</h1>
        </div>
        <Button onClick={() => setEditing({ name: "", category: "personalizado", body: "", is_active: true })}>
          <Plus className="h-4 w-4 mr-2" />Novo template
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {templates.map((t: any) => (
          <Card key={t.id} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-semibold">{t.name}</div>
                <div className="flex gap-2 items-center mt-1">
                  <Badge variant="secondary">{CATEGORIES[t.category] ?? t.category}</Badge>
                  {!t.is_active && <Badge variant="outline">Inativo</Badge>}
                </div>
              </div>
              <div className="flex gap-1">
                <Button size="icon" variant="ghost" aria-label="Editar template" title="Editar template" onClick={() => setEditing(t)}><Pencil className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" aria-label="Duplicar template" title="Duplicar template" onClick={() => dup({ data: { id: t.id } }).then(() => { toast.success("Duplicado"); invalidate(); })}><Copy className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" aria-label="Excluir template" title="Excluir template" onClick={() => { if (confirm("Excluir template?")) del({ data: { id: t.id } }).then(() => { toast.success("Removido"); invalidate(); }); }}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            </div>
            <pre className="whitespace-pre-wrap text-xs text-muted-foreground mt-3 line-clamp-6">{t.body}</pre>
          </Card>
        ))}
        {templates.length === 0 && (
          <Card className="p-8 text-center text-muted-foreground col-span-full">
            Nenhum template. Crie o primeiro para começar.
          </Card>
        )}
      </div>

      {editing && <EditDialog value={editing} onClose={() => setEditing(null)} onSaved={() => { invalidate(); setEditing(null); }} />}
    </div>
  );
}

function EditDialog({ value, onClose, onSaved }: { value: any; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState(value);
  const save = useServerFn(waUpsertTemplate);
  const m = useMutation({
    mutationFn: () => save({ data: {
      id: f.id, name: f.name, category: f.category, body: f.body, is_active: !!f.is_active,
    } }),
    onSuccess: () => { toast.success("Template salvo"); onSaved(); },
    onError: (e: any) => toast.error(e.message),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>{f.id ? "Editar" : "Novo"} template</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div><Label>Nome</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div>
            <Label>Categoria</Label>
            <Select value={f.category} onValueChange={(v) => setF({ ...f, category: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(CATEGORIES).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Corpo</Label>
            <Textarea rows={8} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
            <p className="text-xs text-muted-foreground mt-1">
              Variáveis: {"{{nome}} {{primeiro_nome}} {{telefone}} {{produto}} {{valor}} {{data_compra}} {{empresa}} {{consultor}} {{link}} {{pix}} {{pedido}} {{codigo}}"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={!!f.is_active} onCheckedChange={(v) => setF({ ...f, is_active: v })} />
            <Label>Ativo</Label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => m.mutate()} disabled={m.isPending || !f.name || !f.body}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

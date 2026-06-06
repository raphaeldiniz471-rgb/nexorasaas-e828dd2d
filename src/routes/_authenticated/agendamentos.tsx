import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import { PageShell } from "@/components/page-shell";
import { Plus, Trash2, Calendar as CalIcon, MapPin } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/agendamentos")({
  component: Agendamentos,
});

type Appointment = {
  id: string; title: string; starts_at: string; location: string | null; description: string | null;
};

function Agendamentos() {
  const qc = useQueryClient();
  const { data: items = [] } = useQuery({
    queryKey: ["appointments"],
    queryFn: async () => {
      const { data, error } = await supabase.from("appointments").select("*").order("starts_at", { ascending: true });
      if (error) throw error;
      return data as Appointment[];
    },
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("appointments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["appointments"] }); toast.success("Excluído"); },
  });

  // group by date
  const grouped = new Map<string, Appointment[]>();
  items.forEach((a) => {
    const d = new Date(a.starts_at).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
    grouped.set(d, [...(grouped.get(d) ?? []), a]);
  });

  return (
    <PageShell title="Agendamentos" description="Sua agenda em tempo real." actions={<NewApptDialog />}>
      {items.length === 0 ? (
        <div className="rounded-2xl border border-border/60 bg-card/60 p-10 text-center">
          <CalIcon className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
          <p className="text-muted-foreground">Nenhum agendamento. Crie o primeiro acima.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {Array.from(grouped.entries()).map(([date, list]) => (
            <div key={date}>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase mb-3 capitalize">{date}</h3>
              <div className="space-y-2">
                {list.map((a) => {
                  const dt = new Date(a.starts_at);
                  return (
                    <div key={a.id} className="rounded-xl border border-border/60 bg-card/60 p-4 flex items-center gap-4">
                      <div className="h-14 w-14 rounded-lg bg-violet-500/15 text-violet-400 grid place-items-center text-center">
                        <div>
                          <div className="text-base font-bold leading-none">{dt.getDate()}</div>
                          <div className="text-[10px] uppercase mt-1">{dt.toLocaleDateString("pt-BR", { month: "short" })}</div>
                        </div>
                      </div>
                      <div className="flex-1">
                        <div className="font-medium">{a.title}</div>
                        <div className="text-xs text-muted-foreground flex items-center gap-2 mt-1">
                          <span>{dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
                          {a.location && <><MapPin className="h-3 w-3" /><span>{a.location}</span></>}
                        </div>
                        {a.description && <div className="text-xs text-muted-foreground mt-1">{a.description}</div>}
                      </div>
                      <Button size="icon" variant="ghost" onClick={() => del.mutate(a.id)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </PageShell>
  );
}

function NewApptDialog() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");

  const create = useMutation({
    mutationFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Sem usuário");
      const { error } = await supabase.from("appointments").insert({
        user_id: u.user.id, title, starts_at: new Date(startsAt).toISOString(),
        location: location || null, description: description || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["appointments"] });
      toast.success("Agendamento criado"); setOpen(false);
      setTitle(""); setStartsAt(""); setLocation(""); setDescription("");
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Plus className="h-4 w-4 mr-1" />Novo agendamento</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Novo agendamento</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Título</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div><Label>Data e hora</Label><Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} /></div>
          <div><Label>Local</Label><Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Google Meet, Endereço..." /></div>
          <div><Label>Descrição</Label><Textarea value={description} onChange={(e) => setDescription(e.target.value)} /></div>
        </div>
        <DialogFooter>
          <Button onClick={() => create.mutate()} disabled={!title || !startsAt || create.isPending}>
            {create.isPending ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

import { useState } from "react";
import { Check, ChevronsUpDown, Loader2, Plus } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace/context";
import { createWorkspace } from "@/lib/workspace/workspace.functions";
import { ROLE_LABEL } from "@/lib/workspace/permissions";

function Mark({ prefix, className }: { prefix: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-[11px] font-semibold tracking-wider text-primary",
        className,
      )}
    >
      {prefix}
    </span>
  );
}

export function WorkspaceSwitcher() {
  const { workspaces, active, select, refresh, isLoading } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [prefix, setPrefix] = useState("");
  const [busy, setBusy] = useState(false);
  const create = useServerFn(createWorkspace);

  async function submit() {
    setBusy(true);
    try {
      const ws = await create({ data: { name, prefix: prefix.trim() || undefined } });
      await refresh();
      select(ws.id);
      setCreating(false);
      setName("");
      setPrefix("");
      toast.success(`Workspace “${ws.name}” criado.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível criar o workspace.");
    } finally {
      setBusy(false);
    }
  }

  if (isLoading && !active) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-border/50 bg-muted/20 px-3 py-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando workspace…
      </div>
    );
  }

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex w-full max-w-sm items-center gap-3 rounded-xl border border-border/60 bg-card/60 px-3 py-2 text-left transition hover:border-primary/40 hover:bg-card"
          >
            <Mark prefix={active?.prefix ?? "NX"} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{active?.name ?? "Sem workspace"}</span>
              <span className="block truncate text-[11px] text-muted-foreground">
                {active ? `${active.prefix} · ${ROLE_LABEL[active.role]}` : "Crie seu primeiro espaço"}
              </span>
            </span>
            <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[min(22rem,90vw)] p-2">
          <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Seus workspaces
          </div>
          <div className="max-h-72 space-y-1 overflow-auto">
            {workspaces.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  select(w.id);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-muted/50",
                  w.id === active?.id && "bg-primary/10",
                )}
              >
                <Mark prefix={w.prefix} className="h-8 w-8" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{w.name}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{ROLE_LABEL[w.role]}</span>
                </span>
                {w.status !== "active" && <Badge variant="outline" className="text-[10px]">arquivado</Badge>}
                {w.id === active?.id && <Check className="h-4 w-4 text-primary" />}
              </button>
            ))}
          </div>
          <div className="mt-2 border-t border-border/50 pt-2">
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start gap-2"
              onClick={() => {
                setOpen(false);
                setCreating(true);
              }}
            >
              <Plus className="h-4 w-4" /> Criar novo workspace
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Novo workspace</DialogTitle>
            <DialogDescription>
              Cada workspace tem projetos, equipe, créditos e histórico próprios.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground">Nome</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Nexora Agência" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground">Prefixo (opcional)</label>
              <Input
                value={prefix}
                onChange={(e) => setPrefix(e.target.value.toUpperCase())}
                placeholder="NXA"
                maxLength={6}
              />
              <p className="text-[11px] text-muted-foreground">2 a 6 letras ou números. Usado para identificar o espaço.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCreating(false)} disabled={busy}>Cancelar</Button>
            <Button onClick={submit} disabled={busy || name.trim().length < 2}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Criar workspace
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

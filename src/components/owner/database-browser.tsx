import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Loader2, Search, Pencil, Trash2, Plus, RefreshCw, ChevronLeft, ChevronRight, Database } from "lucide-react";
import { toast } from "sonner";
import { ownerDbCatalog, ownerDbListRows, ownerDbUpdateRow, ownerDbInsertRow, ownerDbDeleteRow } from "@/lib/owner-db.functions";

export function OwnerDatabaseBrowser() {
  const catalog = useQuery({ queryKey: ["owner-db-catalog"], queryFn: useServerFn(ownerDbCatalog) });
  const [table, setTable] = useState<string | null>(null);

  if (catalog.isLoading) return <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />;
  const data = catalog.data!;

  return (
    <div className="grid gap-4 lg:grid-cols-[280px,1fr]">
      <Card className="p-3 bg-black/60 border-white/5 max-h-[70vh] overflow-hidden flex flex-col">
        <div className="flex items-center gap-2 px-1 pb-2 text-[11px] uppercase tracking-widest text-slate-400">
          <Database className="h-3.5 w-3.5" /> Tabelas reais
        </div>
        <ScrollArea className="flex-1 pr-2">
          <div className="space-y-3">
            {data.groups.map((g) => (
              <div key={g.group}>
                <div className="px-1 py-1 text-[10px] uppercase tracking-widest text-cyan-400/70">{g.group}</div>
                <div className="space-y-0.5">
                  {g.tables.map((t) => (
                    <button
                      key={t}
                      onClick={() => setTable(t)}
                      className={`w-full flex items-center justify-between text-left px-2 py-1.5 rounded-md text-xs transition-colors ${
                        table === t ? "bg-cyan-500/15 text-cyan-200 ring-1 ring-cyan-400/30" : "text-slate-300 hover:bg-white/5"
                      }`}
                    >
                      <span className="font-mono truncate">{t}</span>
                      <Badge variant="outline" className="ml-2 text-[9px] px-1.5 py-0 border-white/10 text-slate-400">
                        {data.counts[t] ?? 0}
                      </Badge>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </Card>

      <div>
        {table ? <TableView key={table} table={table} /> : (
          <Card className="p-8 bg-black/60 border-white/5 text-center text-sm text-slate-400">
            Selecione uma tabela para inspecionar e editar linhas reais do banco.
          </Card>
        )}
      </div>
    </div>
  );
}

function TableView({ table }: { table: string }) {
  const qc = useQueryClient();
  const [offset, setOffset] = useState(0);
  const [search, setSearch] = useState("");
  const [searchColumn, setSearchColumn] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [creating, setCreating] = useState(false);
  const limit = 25;

  const listFn = useServerFn(ownerDbListRows);
  const q = useQuery({
    queryKey: ["owner-db", table, offset, search, searchColumn],
    queryFn: () => listFn({ data: { table, limit, offset, search: search || undefined, searchColumn: searchColumn || undefined } }),
  });

  const delFn = useServerFn(ownerDbDeleteRow);
  const del = useMutation({
    mutationFn: (id: any) => delFn({ data: { table, id } }),
    onSuccess: () => { toast.success("Linha removida"); qc.invalidateQueries({ queryKey: ["owner-db", table] }); qc.invalidateQueries({ queryKey: ["owner-db-catalog"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const rows = q.data?.rows ?? [];
  const columns = q.data?.columns ?? [];
  const total = q.data?.count ?? 0;

  const displayCols = useMemo(() => columns.slice(0, 6), [columns]);

  return (
    <Card className="p-4 bg-black/60 border-white/5">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <div className="text-sm font-mono text-cyan-300">{table}</div>
        <Badge variant="outline" className="text-[10px] border-white/10 text-slate-400">{total} linhas</Badge>
        <div className="ml-auto flex items-center gap-2">
          <select
            value={searchColumn}
            onChange={(e) => { setSearchColumn(e.target.value); setOffset(0); }}
            className="h-8 rounded-md bg-slate-900 border border-white/10 text-xs px-2 text-slate-200"
          >
            <option value="">Buscar em…</option>
            {columns.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
            <Input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setOffset(0); }}
              placeholder="filtro ilike…"
              className="h-8 pl-7 w-40 bg-slate-900 border-white/10 text-xs"
              disabled={!searchColumn}
            />
          </div>
          <Button size="sm" variant="outline" className="h-8 border-white/10" onClick={() => q.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" className="h-8 bg-cyan-500 hover:bg-cyan-400 text-slate-950" onClick={() => setCreating(true)}>
            <Plus className="h-3.5 w-3.5 mr-1" /> Novo
          </Button>
        </div>
      </div>

      {q.isLoading ? (
        <div className="grid place-items-center py-10"><Loader2 className="h-5 w-5 animate-spin text-cyan-400" /></div>
      ) : rows.length === 0 ? (
        <div className="text-center text-sm text-slate-500 py-10">Sem linhas.</div>
      ) : (
        <ScrollArea className="max-h-[55vh]">
          <table className="w-full text-xs">
            <thead className="text-[10px] uppercase tracking-widest text-slate-500 border-b border-white/5">
              <tr>
                {displayCols.map((c) => <th key={c} className="text-left px-2 py-2 font-medium">{c}</th>)}
                <th className="px-2 py-2 w-20 text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r: any) => (
                <tr key={String(r.id ?? JSON.stringify(r))} className="border-b border-white/5 hover:bg-white/5">
                  {displayCols.map((c) => (
                    <td key={c} className="px-2 py-1.5 font-mono text-slate-300 max-w-[220px] truncate" title={fmt(r[c])}>
                      {fmt(r[c])}
                    </td>
                  ))}
                  <td className="px-2 py-1.5 text-right">
                    <div className="inline-flex gap-1">
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-300 hover:text-cyan-300" onClick={() => setEditing(r)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-slate-300 hover:text-rose-300"
                        onClick={() => { if (confirm(`Remover linha ${r.id}?`)) del.mutate(r.id); }}
                        disabled={r.id == null}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollArea>
      )}

      <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
        <div>Mostrando {offset + 1}–{Math.min(offset + limit, total)} de {total}</div>
        <div className="flex gap-1">
          <Button size="sm" variant="outline" className="h-7 border-white/10" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="outline" className="h-7 border-white/10" disabled={offset + limit >= total} onClick={() => setOffset(offset + limit)}>
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {editing && <RowDialog table={table} row={editing} columns={columns} onClose={() => setEditing(null)} />}
      {creating && <RowDialog table={table} row={null} columns={columns} onClose={() => setCreating(false)} />}
    </Card>
  );
}

function fmt(v: any): string {
  if (v == null) return "—";
  if (typeof v === "object") return JSON.stringify(v);
  if (typeof v === "boolean") return v ? "true" : "false";
  return String(v);
}

function RowDialog({ table, row, columns, onClose }: { table: string; row: any | null; columns: string[]; onClose: () => void }) {
  const qc = useQueryClient();
  const isEdit = !!row;
  const [values, setValues] = useState<Record<string, string>>(() => {
    const base: Record<string, string> = {};
    for (const c of columns) {
      const v = row?.[c];
      base[c] = v == null ? "" : typeof v === "object" ? JSON.stringify(v, null, 2) : String(v);
    }
    return base;
  });

  const updateFn = useServerFn(ownerDbUpdateRow);
  const insertFn = useServerFn(ownerDbInsertRow);

  const save = useMutation({
    mutationFn: async () => {
      const parsed: Record<string, any> = {};
      for (const k of Object.keys(values)) {
        const raw = values[k];
        if (isEdit && String(row[k] ?? "") === raw) continue; // only send changes
        if (raw === "") { parsed[k] = null; continue; }
        // Try JSON parse for objects/arrays/booleans/numbers
        if (raw === "true" || raw === "false") { parsed[k] = raw === "true"; continue; }
        if (/^-?\d+(\.\d+)?$/.test(raw) && (typeof row?.[k] === "number" || row?.[k] == null)) {
          parsed[k] = Number(raw); continue;
        }
        if (raw.startsWith("{") || raw.startsWith("[")) {
          try { parsed[k] = JSON.parse(raw); continue; } catch { /* keep string */ }
        }
        parsed[k] = raw;
      }
      if (isEdit) {
        if (Object.keys(parsed).length === 0) return;
        await updateFn({ data: { table, id: row.id, patch: parsed } });
      } else {
        await insertFn({ data: { table, values: parsed } });
      }
    },
    onSuccess: () => {
      toast.success(isEdit ? "Linha atualizada" : "Linha criada");
      qc.invalidateQueries({ queryKey: ["owner-db", table] });
      qc.invalidateQueries({ queryKey: ["owner-db-catalog"] });
      onClose();
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl bg-slate-950 border-white/10 text-slate-100">
        <DialogHeader>
          <DialogTitle className="font-mono text-cyan-300 text-sm">
            {isEdit ? `Editar ${table}` : `Novo ${table}`}
          </DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[60vh] pr-2">
          <div className="space-y-2">
            {columns.map((c) => {
              const v = values[c] ?? "";
              const long = v.length > 60 || v.includes("\n") || v.startsWith("{") || v.startsWith("[");
              return (
                <div key={c}>
                  <label className="text-[10px] uppercase tracking-widest text-slate-500 font-mono">{c}</label>
                  {long ? (
                    <Textarea
                      rows={3}
                      value={v}
                      onChange={(e) => setValues({ ...values, [c]: e.target.value })}
                      className="bg-slate-900 border-white/10 text-xs font-mono"
                    />
                  ) : (
                    <Input
                      value={v}
                      onChange={(e) => setValues({ ...values, [c]: e.target.value })}
                      className="bg-slate-900 border-white/10 text-xs font-mono h-8"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </ScrollArea>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending} className="bg-cyan-500 hover:bg-cyan-400 text-slate-950">
            {save.isPending ? "Salvando…" : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2, Eye, EyeOff, Table2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listTables, saveTable, deleteTable, listRows, saveRow, deleteRow } from "@/lib/vault/vault.functions";

type ColType = "text" | "number" | "date" | "boolean" | "select" | "secret";
const TYPES: [ColType, string][] = [["text", "Texto"], ["number", "Número"], ["date", "Data/Hora"], ["boolean", "Sim/Não"], ["select", "Seleção"], ["secret", "Protegido"]];
const slug = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 60);

export function VaultTables({ projectId }: { projectId: string | null }) {
  const qc = useQueryClient();
  const lt = useServerFn(listTables), st = useServerFn(saveTable), dt = useServerFn(deleteTable);
  const lr = useServerFn(listRows), sr = useServerFn(saveRow), dr = useServerFn(deleteRow);
  const [sel, setSel] = useState<string | null>(null);
  const [reveal, setReveal] = useState(false);
  const [newName, setNewName] = useState("");
  const [cols, setCols] = useState<{ name: string; type: ColType; options?: string[] }[]>([{ name: "nome", type: "text" }]);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState<{ c: string; asc: boolean } | null>(null);

  const tables = useQuery({ queryKey: ["vault-tables", projectId], queryFn: () => lt({ data: { projectId } }) });
  const table = tables.data?.find((t) => t.id === sel) ?? null;
  const rows = useQuery({ queryKey: ["vault-rows", sel, reveal], enabled: !!sel, queryFn: () => lr({ data: { tableId: sel!, reveal } }) });
  const refreshRows = () => qc.invalidateQueries({ queryKey: ["vault-rows", sel] });

  async function create() {
    const name = slug(newName);
    const columns = cols.map((c) => ({ ...c, name: slug(c.name) })).filter((c) => c.name);
    if (!name || !columns.length) return toast.error("Informe o nome da tabela e ao menos uma coluna.");
    try {
      const r = await st({ data: { projectId, name, columns } });
      toast.success("Tabela criada."); setNewName(""); setCols([{ name: "nome", type: "text" }]);
      await qc.invalidateQueries({ queryKey: ["vault-tables"] }); setSel(r.id);
    } catch (e) { toast.error((e as Error).message); }
  }
  async function addCol() {
    if (!table) return;
    const name = slug(prompt("Nome da nova coluna:") ?? ""); if (!name) return;
    const type = (prompt("Tipo: text, number, date, boolean, select ou secret", "text") ?? "text") as ColType;
    if (!TYPES.some(([t]) => t === type)) return toast.error("Tipo inválido.");
    const options = type === "select" ? (prompt("Opções separadas por vírgula:") ?? "").split(",").map((s) => s.trim()).filter(Boolean) : undefined;
    try { await st({ data: { projectId, id: table.id, name: table.name, columns: [...table.columns, { name, type, options }] } }); qc.invalidateQueries({ queryKey: ["vault-tables"] }); }
    catch (e) { toast.error((e as Error).message); }
  }
  async function save(id: string | undefined, values: Record<string, unknown>) {
    try { await sr({ data: { tableId: sel!, id, values } }); toast.success("Registro salvo."); refreshRows(); }
    catch (e) { toast.error((e as Error).message); }
  }

  const parsed = (rows.data ?? []).map((r) => ({ id: r.id, d: JSON.parse(r.dataJson) as Record<string, unknown> }));
  let view = filter ? parsed.filter((r) => Object.values(r.d).some((v) => String(v).toLowerCase().includes(filter.toLowerCase()))) : parsed;
  if (sort) view = [...view].sort((a, b) => (String(a.d[sort.c] ?? "") > String(b.d[sort.c] ?? "") ? 1 : -1) * (sort.asc ? 1 : -1));

  const cell = (type: ColType, value: string, onChange: (v: string) => void, options?: string[]) =>
    type === "boolean" ? <select className="w-full rounded border border-border bg-background px-1 py-0.5 text-xs" value={value} onChange={(e) => onChange(e.target.value)}><option value="">—</option><option value="true">Sim</option><option value="false">Não</option></select>
    : type === "select" ? <select className="w-full rounded border border-border bg-background px-1 py-0.5 text-xs" value={value} onChange={(e) => onChange(e.target.value)}><option value="">—</option>{options?.map((o) => <option key={o}>{o}</option>)}</select>
    : <Input className="h-7 text-xs" type={type === "number" ? "number" : type === "date" ? "datetime-local" : type === "secret" ? "password" : "text"} value={value} onChange={(e) => onChange(e.target.value)} />;

  return (
    <div className="grid gap-4 md:grid-cols-[280px_1fr]">
      <aside className="space-y-3 rounded-lg border border-border bg-card p-3 text-sm">
        {tables.data?.length === 0 && <p className="text-muted-foreground">Nenhuma tabela ainda.</p>}
        {tables.data?.map((t) => (
          <button key={t.id} onClick={() => { setSel(t.id); setReveal(false); setDraft({}); }}
            className={`flex w-full items-center gap-1 rounded px-1 py-1 text-left hover:bg-muted ${sel === t.id ? "bg-muted" : ""}`}>
            <Table2 className="h-4 w-4 text-primary" />{t.name}<span className="ml-auto text-xs text-muted-foreground">{t.columns.length} col.</span>
          </button>
        ))}
        <div className="space-y-2 border-t border-border pt-3">
          <div className="font-medium">Nova tabela</div>
          <Input placeholder="ex.: clientes" value={newName} onChange={(e) => setNewName(e.target.value)} />
          {cols.map((c, i) => (
            <div key={i} className="flex gap-1">
              <Input className="h-8" placeholder="coluna" value={c.name} onChange={(e) => setCols(cols.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
              <select className="rounded border border-border bg-background px-1 text-xs" value={c.type} onChange={(e) => setCols(cols.map((x, j) => j === i ? { ...x, type: e.target.value as ColType } : x))}>
                {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              {c.type === "select" && <Input className="h-8" placeholder="a,b,c" onChange={(e) => setCols(cols.map((x, j) => j === i ? { ...x, options: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) } : x))} />}
            </div>
          ))}
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setCols([...cols, { name: "", type: "text" }])}><Plus className="h-4 w-4" />Coluna</Button>
            <Button size="sm" onClick={create}>Criar</Button>
          </div>
        </div>
      </aside>
      <section className="min-w-0 rounded-lg border border-border bg-card p-3">
        {!table && <p className="text-sm text-muted-foreground">Escolha ou crie uma tabela.</p>}
        {table && (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="font-semibold">{table.name}</span>
              <Input className="h-8 w-40" placeholder="Filtrar…" value={filter} onChange={(e) => setFilter(e.target.value)} />
              <Button size="sm" variant="outline" onClick={addCol}><Plus className="h-4 w-4" />Coluna</Button>
              <Button size="sm" variant="outline" className="ml-auto" onClick={() => setReveal(!reveal)}>{reveal ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}{reveal ? "Ocultar" : "Revelar"}</Button>
              <Button size="sm" variant="destructive" onClick={async () => { if (!confirm("Excluir a tabela e todos os registros?")) return; await dt({ data: { id: table.id } }); setSel(null); qc.invalidateQueries({ queryKey: ["vault-tables"] }); }}><Trash2 className="h-4 w-4" /></Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead><tr>{table.columns.map((c) => (
                  <th key={c.name} className="cursor-pointer whitespace-nowrap border-b border-border p-1 text-left" onClick={() => setSort({ c: c.name, asc: sort?.c === c.name ? !sort.asc : true })}>
                    {c.name}{c.type === "secret" && <ShieldCheck className="ml-1 inline h-3 w-3 text-primary" />}{sort?.c === c.name ? (sort.asc ? " ▲" : " ▼") : ""}
                  </th>))}<th /></tr></thead>
                <tbody>
                  {view.map((r) => <Row key={r.id + reveal} cols={table.columns} data={r.d} reveal={reveal} cell={cell}
                    onSave={(v) => save(r.id, v)} onDelete={async () => { await dr({ data: { id: r.id } }); refreshRows(); }} />)}
                  <tr>
                    {table.columns.map((c) => <td key={c.name} className="p-1">{cell(c.type, draft[c.name] ?? "", (v) => setDraft({ ...draft, [c.name]: v }), c.options)}</td>)}
                    <td className="p-1"><Button size="sm" onClick={async () => { await save(undefined, draft); setDraft({}); }}><Plus className="h-4 w-4" /></Button></td>
                  </tr>
                </tbody>
              </table>
            </div>
            {!reveal && table.columns.some((c) => c.type === "secret") && <p className="mt-2 text-xs text-muted-foreground">Colunas protegidas ficam guardadas como tokens ilegíveis. Clique em Revelar para editá-las.</p>}
          </>
        )}
      </section>
    </div>
  );
}

function Row({ cols, data, reveal, cell, onSave, onDelete }: {
  cols: { name: string; type: ColType; options?: string[] }[]; data: Record<string, unknown>; reveal: boolean;
  cell: (t: ColType, v: string, on: (v: string) => void, o?: string[]) => React.ReactNode; onSave: (v: Record<string, unknown>) => void; onDelete: () => void;
}) {
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(cols.map((c) => [c.name, data[c.name] == null ? "" : String(data[c.name])])));
  const [dirty, setDirty] = useState(false);
  return (
    <tr className="border-b border-border/50">
      {cols.map((c) => (
        <td key={c.name} className="p-1">
          {c.type === "secret" && !reveal ? <span className="font-mono text-muted-foreground">{v[c.name] ? "••••••" : "—"}</span>
            : cell(c.type, v[c.name] ?? "", (x) => { setV({ ...v, [c.name]: x }); setDirty(true); }, c.options)}
        </td>
      ))}
      <td className="whitespace-nowrap p-1">
        {dirty && <Button size="sm" onClick={() => { const out: Record<string, unknown> = { ...v }; if (!reveal) for (const c of cols) if (c.type === "secret") out[c.name] = data[c.name]; onSave(out); setDirty(false); }}>Salvar</Button>}
        <Button size="sm" variant="ghost" onClick={onDelete}><Trash2 className="h-4 w-4" /></Button>
      </td>
    </tr>
  );
}

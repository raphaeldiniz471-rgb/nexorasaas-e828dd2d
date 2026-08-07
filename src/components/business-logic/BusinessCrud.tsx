/**
 * BusinessCrud — CRUD universal.
 *
 * Renderiza qualquer entidade a partir da definição em `saas_entity_defs`:
 * tabela + busca + filtro por status + paginação + form dinâmico + edição +
 * exclusão. Botão "Gerar imagem" aparece para campos do tipo `image`.
 */
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  listRecords,
  saveRecord,
  deleteRecord,
  generateRecordImage,
} from "@/lib/business-logic.functions";

type FieldDef = {
  key: string;
  label: string;
  type:
    | "text"
    | "textarea"
    | "number"
    | "money"
    | "date"
    | "datetime"
    | "email"
    | "phone"
    | "select"
    | "boolean"
    | "image"
    | "relation";
  required?: boolean;
  options?: string[];
  relationEntity?: string;
};

export type BusinessEntityDef = {
  entity_key: string;
  display_name: string;
  icon?: string | null;
  module?: string | null;
  fields: FieldDef[];
  image_gen?: { enabled?: boolean };
};

export function BusinessCrud({
  projectId,
  def,
}: {
  projectId: string;
  def: BusinessEntityDef;
}) {
  const qc = useQueryClient();
  const list = useServerFn(listRecords);
  const save = useServerFn(saveRecord);
  const del = useServerFn(deleteRecord);
  const genImage = useServerFn(generateRecordImage);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<null | { id?: string; data: Record<string, unknown> }>(null);

  const key = ["saas-records", projectId, def.entity_key, search, status, page] as const;
  const q = useQuery({
    queryKey: key,
    queryFn: () =>
      list({
        data: {
          projectId,
          entityKey: def.entity_key,
          search: search || undefined,
          status: status || undefined,
          page,
          pageSize: 20,
        },
      }),
  });

  const saveMut = useMutation({
    mutationFn: (payload: { recordId?: string; data: Record<string, unknown> }) =>
      save({ data: { projectId, entityKey: def.entity_key, ...payload } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["saas-records", projectId, def.entity_key] });
      qc.invalidateQueries({ queryKey: ["saas-kpis", projectId] });
      setEditing(null);
    },
  });
  const delMut = useMutation({
    mutationFn: (recordId: string) => del({ data: { projectId, recordId } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["saas-records", projectId, def.entity_key] }),
  });
  const imgMut = useMutation({
    mutationFn: (recordId: string) => genImage({ data: { projectId, recordId } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["saas-records", projectId, def.entity_key] }),
  });

  const rows = q.data?.rows ?? [];
  const total = q.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / 20));
  const columns = useMemo(() => def.fields.slice(0, 4), [def.fields]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-2xl">{def.icon ?? "📋"}</span>
          <div>
            <h2 className="text-lg font-semibold">{def.display_name}</h2>
            <p className="text-xs text-muted-foreground">{def.module}</p>
          </div>
        </div>
        <button
          className="rounded-md bg-primary text-primary-foreground px-3 py-1.5 text-sm font-medium hover:opacity-90"
          onClick={() => setEditing({ data: {} })}
        >
          + Adicionar
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Buscar…"
          className="flex-1 min-w-0 sm:min-w-[180px] rounded-md border bg-background px-3 py-1.5 text-sm"
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-md border bg-background px-3 py-1.5 text-sm"
        >
          <option value="">Todos os status</option>
          <option value="active">Ativos</option>
          <option value="inactive">Inativos</option>
          <option value="confirmed">Confirmados</option>
          <option value="canceled">Cancelados</option>
        </select>
      </div>

      <div className="rounded-md border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              {columns.map((c) => (
                <th key={c.key} className="text-left px-3 py-2 font-medium">{c.label}</th>
              ))}
              <th className="text-left px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {q.isLoading && (
              <tr><td className="px-3 py-4 text-muted-foreground" colSpan={columns.length + 2}>Carregando…</td></tr>
            )}
            {!q.isLoading && rows.length === 0 && (
              <tr><td className="px-3 py-4 text-muted-foreground" colSpan={columns.length + 2}>Nenhum registro. Clique em "+ Adicionar".</td></tr>
            )}
            {rows.map((r) => {
              const d = (r.data ?? {}) as Record<string, unknown>;
              return (
                <tr key={r.id} className="border-t hover:bg-muted/30">
                  {columns.map((c) => (
                    <td key={c.key} className="px-3 py-2">
                      {c.type === "image" && d[c.key] ? (
                        <img src={String(d[c.key])} alt="" className="h-10 w-10 rounded object-cover" />
                      ) : c.type === "money" ? (
                        `R$ ${Number(d[c.key] ?? 0).toFixed(2)}`
                      ) : (
                        String(d[c.key] ?? "—").slice(0, 60)
                      )}
                    </td>
                  ))}
                  <td className="px-3 py-2">
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{r.status}</span>
                  </td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    <button className="text-xs text-primary hover:underline" onClick={() => setEditing({ id: r.id, data: d })}>Editar</button>
                    <button className="text-xs text-destructive hover:underline ml-2" onClick={() => { if (confirm("Excluir?")) delMut.mutate(r.id); }}>Excluir</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">{total} registros</span>
          <div className="flex gap-1">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded border px-2 py-1 disabled:opacity-40">←</button>
            <span className="px-2 py-1">{page} / {pages}</span>
            <button disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className="rounded border px-2 py-1 disabled:opacity-40">→</button>
          </div>
        </div>
      )}

      {editing && (
        <RecordFormModal
          def={def}
          initial={editing}
          saving={saveMut.isPending}
          onCancel={() => setEditing(null)}
          onSubmit={(payload) => saveMut.mutate(payload)}
          onGenerateImage={editing.id ? () => imgMut.mutate(editing.id!) : undefined}
          generatingImage={imgMut.isPending}
        />
      )}
    </div>
  );
}

function RecordFormModal({
  def,
  initial,
  saving,
  onCancel,
  onSubmit,
  onGenerateImage,
  generatingImage,
}: {
  def: BusinessEntityDef;
  initial: { id?: string; data: Record<string, unknown> };
  saving: boolean;
  onCancel: () => void;
  onSubmit: (p: { recordId?: string; data: Record<string, unknown> }) => void;
  onGenerateImage?: () => void;
  generatingImage?: boolean;
}) {
  const [data, setData] = useState<Record<string, unknown>>(initial.data);
  const set = (k: string, v: unknown) => setData((d) => ({ ...d, [k]: v }));

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onCancel}>
      <div className="bg-background rounded-lg shadow-lg max-w-lg w-full max-h-[90vh] overflow-auto p-4" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-semibold mb-3">{initial.id ? "Editar" : "Novo"} — {def.display_name}</h3>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit({ recordId: initial.id, data });
          }}
        >
          {def.fields.map((f) => (
            <div key={f.key} className="flex flex-col gap-1">
              <label className="text-xs font-medium">{f.label}{f.required && <span className="text-destructive"> *</span>}</label>
              {renderField(f, data[f.key], (v) => set(f.key, v), onGenerateImage, generatingImage)}
            </div>
          ))}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onCancel} className="rounded-md border px-3 py-1.5 text-sm">Cancelar</button>
            <button type="submit" disabled={saving} className="rounded-md bg-primary text-primary-foreground px-3 py-1.5 text-sm font-medium disabled:opacity-60">
              {saving ? "Salvando…" : "Salvar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function renderField(
  f: FieldDef,
  value: unknown,
  onChange: (v: unknown) => void,
  onGenerateImage?: () => void,
  generating?: boolean,
) {
  const cls = "rounded-md border bg-background px-3 py-1.5 text-sm";
  const v = value ?? "";
  if (f.type === "textarea") return <textarea className={cls} value={String(v)} onChange={(e) => onChange(e.target.value)} rows={3} />;
  if (f.type === "select") return (
    <select className={cls} value={String(v)} onChange={(e) => onChange(e.target.value)}>
      <option value="">—</option>
      {f.options?.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
  if (f.type === "boolean") return <input type="checkbox" checked={!!v} onChange={(e) => onChange(e.target.checked)} />;
  if (f.type === "number" || f.type === "money") return <input className={cls} type="number" step={f.type === "money" ? "0.01" : "1"} value={String(v)} onChange={(e) => onChange(Number(e.target.value))} />;
  if (f.type === "date") return <input className={cls} type="date" value={String(v)} onChange={(e) => onChange(e.target.value)} />;
  if (f.type === "datetime") return <input className={cls} type="datetime-local" value={String(v)} onChange={(e) => onChange(e.target.value)} />;
  if (f.type === "email") return <input className={cls} type="email" value={String(v)} onChange={(e) => onChange(e.target.value)} />;
  if (f.type === "phone") return <input className={cls} type="tel" value={String(v)} onChange={(e) => onChange(e.target.value)} />;
  if (f.type === "image") return (
    <div className="flex items-center gap-2">
      {v && <img src={String(v)} alt="" className="h-16 w-16 rounded object-cover" />}
      <input className={cls + " flex-1"} placeholder="URL da imagem ou gere via IA" value={String(v)} onChange={(e) => onChange(e.target.value)} />
      {onGenerateImage && (
        <button type="button" disabled={generating} onClick={onGenerateImage} className="rounded-md border px-2 py-1 text-xs disabled:opacity-60">
          {generating ? "Gerando…" : "🎨 Gerar"}
        </button>
      )}
    </div>
  );
  return <input className={cls} value={String(v)} onChange={(e) => onChange(e.target.value)} />;
}

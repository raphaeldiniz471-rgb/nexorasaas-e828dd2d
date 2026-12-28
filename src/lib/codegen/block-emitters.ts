/**
 * NEXORA — COMPILADORES SEMÂNTICOS POR PAPEL.
 *
 * Cada papel do contrato (`SemanticRole`) possui UM compilador explícito que
 * emite um bloco React real: estado, query, handlers, formulários, filtros,
 * paginação, permissões e transições. Sem placeholders: papel sem compilador
 * é erro explícito (`KIND_WITHOUT_COMPILER`).
 */
import type { GeneratedFile } from "./file-types";
import { pascalCase, type SemanticRole } from "./semantic-contract";

export function blockComponentName(role: SemanticRole): string {
  return `${pascalCase(role)}Block`;
}

export function blockPath(role: SemanticRole): string {
  return `src/components/blocks/${blockComponentName(role)}.tsx`;
}

const SHARED = `import type { ReactElement, ReactNode } from "react";
import type { ActionSpec, FieldSpec } from "@/lib/types";

export function SectionShell(props: { title?: string; kind: string; children: ReactNode; actions?: ReactNode }): ReactElement {
  return (
    <section className="nx-card" data-kind={props.kind}>
      <div className="nx-row" style={{ justifyContent: "space-between" }}>
        {props.title ? <h2 style={{ margin: 0, fontSize: 20 }}>{props.title}</h2> : <span />}
        {props.actions ? <div className="nx-row">{props.actions}</div> : null}
      </div>
      {props.children}
    </section>
  );
}

export function StateBanner(props: { loading?: boolean; error?: string | null; empty?: boolean; success?: boolean }): ReactElement | null {
  if (props.loading) return <p className="nx-muted" data-state="loading">Carregando…</p>;
  if (props.error) return <p className="nx-error" data-state="error">Falha: {props.error}</p>;
  if (props.success) return <p className="nx-success" data-state="success">Operação concluída.</p>;
  if (props.empty) return <p className="nx-muted" data-state="empty">Nenhum registro encontrado.</p>;
  return null;
}

export function ActionButton(props: { action: ActionSpec; onRun: () => void; disabled?: boolean; variant?: "ghost" }): ReactElement {
  return (
    <button
      type="button"
      className="nx-btn"
      data-action={props.action.type}
      data-variant={props.variant ?? "solid"}
      disabled={props.disabled === true}
      onClick={props.onRun}
    >
      {props.action.label}
    </button>
  );
}

export function FieldInput(props: {
  field: FieldSpec;
  value: string;
  onChange: (value: string) => void;
}): ReactElement {
  const { field } = props;
  const type = field.type === "number" ? "number" : field.type === "date" ? "date" : "text";
  return (
    <label className="nx-col" data-field={field.name}>
      <span className="nx-muted">
        {field.label}
        {field.required ? " *" : ""}
      </span>
      {field.type === "text" ? (
        <textarea
          className="nx-input"
          required={field.required}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
        />
      ) : field.type === "boolean" ? (
        <input
          className="nx-input"
          type="checkbox"
          checked={props.value === "true"}
          onChange={(e) => props.onChange(e.target.checked ? "true" : "false")}
        />
      ) : (
        <input
          className="nx-input"
          type={type}
          required={field.required}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
        />
      )}
    </label>
  );
}

export function coerceForm(fields: readonly FieldSpec[], values: Record<string, string>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const raw = values[f.name] ?? "";
    if (f.type === "number") out[f.name] = raw === "" ? null : Number(raw);
    else if (f.type === "boolean") out[f.name] = raw === "true";
    else out[f.name] = raw;
  }
  return out;
}

export function validateForm(fields: readonly FieldSpec[], values: Record<string, string>): string | null {
  for (const f of fields) {
    if (f.required && !(values[f.name] ?? "").trim()) return "Preencha o campo obrigatório: " + f.label;
    if (f.type === "number" && (values[f.name] ?? "") !== "" && Number.isNaN(Number(values[f.name]))) {
      return "Valor numérico inválido em: " + f.label;
    }
  }
  return null;
}
`;

const TABLE = `import { useMemo, useState } from "react";
import type { ReactElement } from "react";
import type { BlockProps, EntityRecord } from "@/lib/types";
import { findAction } from "@/lib/types";
import { entityMeta, displayValue } from "@/lib/entities";
import { useMutation, useRecords, createRecord, updateRecord, deleteRecord, transitionRecord } from "@/lib/data-client";
import { transitionsFor } from "@/lib/flows";
import { useCan } from "@/lib/permissions";
import { relationsOf, relationRoute } from "@/lib/relations";
import { ActionButton, FieldInput, SectionShell, StateBanner, coerceForm, validateForm } from "./shared";

const PAGE_SIZE = 10;

export function TableBlock({ section }: BlockProps): ReactElement {
  const meta = entityMeta(section.entity);
  const fields = meta ? meta.fields : [];
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [pageIndex, setPageIndex] = useState(0);
  const [selected, setSelected] = useState<EntityRecord | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const extra = useMemo(() => ({ q: query, ...filters }), [query, filters]);
  const { records, loading, error, empty, refresh } = useRecords(section.query, extra);
  const mutation = useMutation();

  const canCreate = useCan(section.entity, "create");
  const canUpdate = useCan(section.entity, "update");
  const canDelete = useCan(section.entity, "delete");
  const canTransition = useCan(section.entity, "transition");

  const createAction = findAction(section, "create");
  const updateAction = findAction(section, "update");
  const deleteAction = findAction(section, "delete");
  const refreshAction = findAction(section, "refresh");
  const transitionAction = findAction(section, "transition");

  const pageCount = Math.max(1, Math.ceil(records.length / PAGE_SIZE));
  const visible = records.slice(pageIndex * PAGE_SIZE, pageIndex * PAGE_SIZE + PAGE_SIZE);
  const relations = section.entity ? relationsOf(section.entity) : [];

  function openCreate(): void {
    setSelected(null);
    setValues({});
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(record: EntityRecord): void {
    setSelected(record);
    const next: Record<string, string> = {};
    for (const f of fields) next[f.name] = displayValue(record.data[f.name]);
    setValues(next);
    setFormError(null);
    setModalOpen(true);
  }

  async function submit(): Promise<void> {
    const invalid = validateForm(fields, values);
    if (invalid) {
      setFormError(invalid);
      return;
    }
    setFormError(null);
    const payload = coerceForm(fields, values);
    const entity = section.entity ?? "";
    const done = await mutation.run(() => (selected ? updateRecord(selected.id, payload) : createRecord(entity, payload)));
    if (done) {
      setModalOpen(false);
      refresh();
    }
  }

  async function remove(record: EntityRecord): Promise<void> {
    const done = await mutation.run(() => deleteRecord(record.id));
    if (done) refresh();
  }

  async function move(record: EntityRecord, trigger: string): Promise<void> {
    const done = await mutation.run(() => transitionRecord(record.id, trigger));
    if (done) refresh();
  }

  return (
    <SectionShell
      kind={section.kind}
      {...(section.title ? { title: section.title } : {})}
      actions={
        <>
          {refreshAction ? <ActionButton action={refreshAction} onRun={refresh} variant="ghost" /> : null}
          {createAction && canCreate ? <ActionButton action={createAction} onRun={openCreate} disabled={mutation.saving} /> : null}
        </>
      }
    >
      <div className="nx-row" style={{ marginTop: 12 }}>
        <input
          className="nx-input"
          style={{ maxWidth: 260 }}
          placeholder="Buscar…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPageIndex(0);
          }}
        />
        {(section.filters ? section.filters.fields : []).map((name) => (
          <input
            key={name}
            className="nx-input"
            style={{ maxWidth: 200 }}
            placeholder={name}
            value={filters[name] ?? ""}
            onChange={(e) => {
              const value = e.target.value;
              setFilters((prev) => ({ ...prev, [name]: value }));
              setPageIndex(0);
            }}
          />
        ))}
        {Object.keys(filters).length > 0 ? (
          <button type="button" className="nx-btn" data-variant="ghost" onClick={() => setFilters({})}>
            Limpar filtros
          </button>
        ) : null}
      </div>

      <StateBanner loading={loading} error={error} empty={empty} />

      {!loading && !error && records.length > 0 ? (
        <>
          <table className="nx-table" style={{ marginTop: 12 }}>
            <thead>
              <tr>
                {fields.slice(0, 6).map((f) => (
                  <th key={f.name}>{f.label}</th>
                ))}
                <th>Estado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visible.map((record) => (
                <tr key={record.id} data-selected={selected?.id === record.id}>
                  {fields.slice(0, 6).map((f) => (
                    <td key={f.name}>{displayValue(record.data[f.name])}</td>
                  ))}
                  <td>{record.state ?? "—"}</td>
                  <td className="nx-row">
                    {updateAction && canUpdate ? (
                      <ActionButton action={updateAction} onRun={() => openEdit(record)} variant="ghost" />
                    ) : null}
                    {deleteAction && canDelete ? (
                      <ActionButton action={deleteAction} onRun={() => void remove(record)} disabled={mutation.saving} variant="ghost" />
                    ) : null}
                    {transitionAction && canTransition
                      ? transitionsFor(section.entity ?? "", record.state).map((flow) => (
                          <button
                            key={flow.trigger}
                            type="button"
                            className="nx-btn"
                            data-variant="ghost"
                            data-action="transition"
                            onClick={() => void move(record, flow.trigger)}
                          >
                            {flow.to}
                          </button>
                        ))
                      : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="nx-row" style={{ marginTop: 12, justifyContent: "space-between" }}>
            <span className="nx-muted">
              Página {pageIndex + 1} de {pageCount} — {records.length} registro(s)
            </span>
            <span className="nx-row">
              <button type="button" className="nx-btn" data-variant="ghost" disabled={pageIndex === 0} onClick={() => setPageIndex((p) => Math.max(0, p - 1))}>
                Anterior
              </button>
              <button
                type="button"
                className="nx-btn"
                data-variant="ghost"
                disabled={pageIndex + 1 >= pageCount}
                onClick={() => setPageIndex((p) => Math.min(pageCount - 1, p + 1))}
              >
                Próxima
              </button>
            </span>
          </div>
        </>
      ) : null}

      {relations.length > 0 ? (
        <div className="nx-row" style={{ marginTop: 12 }}>
          {relations.map((r) => (
            <a key={r.field} className="nx-muted" href={relationRoute(r.to)}>
              Ver {r.to} relacionado
            </a>
          ))}
        </div>
      ) : null}

      {modalOpen ? (
        <div className="nx-modal" role="dialog" data-state="modal">
          <div className="nx-modal-body nx-col">
            <h3 style={{ margin: 0 }}>{selected ? "Editar registro" : "Novo registro"}</h3>
            {fields.map((f) => (
              <FieldInput
                key={f.name}
                field={f}
                value={values[f.name] ?? ""}
                onChange={(value) => setValues((prev) => ({ ...prev, [f.name]: value }))}
              />
            ))}
            {formError ? <p className="nx-error">{formError}</p> : null}
            {mutation.error ? <p className="nx-error">{mutation.error}</p> : null}
            <div className="nx-row" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="nx-btn" data-variant="ghost" data-action="close" onClick={() => setModalOpen(false)}>
                Fechar
              </button>
              <button type="button" className="nx-btn" data-action="submit" disabled={mutation.saving} onClick={() => void submit()}>
                {mutation.saving ? "Salvando…" : "Salvar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </SectionShell>
  );
}
`;

const FORM = `import { useState } from "react";
import type { ReactElement } from "react";
import type { BlockProps } from "@/lib/types";
import { createRecord, useMutation } from "@/lib/data-client";
import { useCan } from "@/lib/permissions";
import { FieldInput, SectionShell, coerceForm, validateForm } from "./shared";

export function FormBlock({ section }: BlockProps): ReactElement {
  const spec = section.form;
  const fields = spec ? spec.fields : [];
  const [values, setValues] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const mutation = useMutation();
  const allowed = useCan(section.entity, "create");

  async function submit(): Promise<void> {
    const invalid = validateForm(fields, values);
    if (invalid) {
      setFormError(invalid);
      return;
    }
    setFormError(null);
    const entity = section.entity ?? spec?.entity ?? "";
    if (!entity) {
      setFormError("Formulário sem entidade de destino.");
      return;
    }
    const created = await mutation.run(() => createRecord(entity, coerceForm(fields, values)));
    if (created) setValues({});
  }

  if (!allowed) return <SectionShell kind={section.kind} {...(section.title ? { title: section.title } : {})}><p className="nx-denied">Você não tem permissão para enviar este formulário.</p></SectionShell>;

  return (
    <SectionShell kind={section.kind} {...(section.title ? { title: section.title } : {})}>
      <form
        className="nx-col"
        style={{ marginTop: 12 }}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {fields.map((f) => (
          <FieldInput key={f.name} field={f} value={values[f.name] ?? ""} onChange={(value) => setValues((prev) => ({ ...prev, [f.name]: value }))} />
        ))}
        {formError ? <p className="nx-error">{formError}</p> : null}
        {mutation.error ? <p className="nx-error">{mutation.error}</p> : null}
        {mutation.success ? <p className="nx-success" data-state="success">Enviado com sucesso.</p> : null}
        <button type="submit" className="nx-btn" data-action="submit" disabled={mutation.saving}>
          {mutation.saving ? "Enviando…" : spec ? spec.submitLabel : "Enviar"}
        </button>
      </form>
    </SectionShell>
  );
}
`;

const AUTH = `import { useState } from "react";
import type { ReactElement } from "react";
import type { BlockProps } from "@/lib/types";
import { signOut, useSession, useSignIn } from "@/lib/auth";
import { SectionShell } from "./shared";

export function AuthBlock({ section }: BlockProps): ReactElement {
  const { session } = useSession();
  const { submit, loading, error } = useSignIn();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  if (session) {
    return (
      <SectionShell kind={section.kind} {...(section.title ? { title: section.title } : {})}>
        <p className="nx-muted" data-state="session">Sessão ativa: {session.email} ({session.role})</p>
        <button type="button" className="nx-btn" data-action="signOut" onClick={() => void signOut()}>
          Sair
        </button>
      </SectionShell>
    );
  }

  return (
    <SectionShell kind={section.kind} {...(section.title ? { title: section.title } : {})}>
      <form
        className="nx-col"
        style={{ marginTop: 12, maxWidth: 380 }}
        onSubmit={(e) => {
          e.preventDefault();
          void submit(email, password);
        }}
      >
        <label className="nx-col">
          <span className="nx-muted">E-mail *</span>
          <input className="nx-input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="nx-col">
          <span className="nx-muted">Senha *</span>
          <input className="nx-input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error ? <p className="nx-error" data-state="error">Não foi possível entrar: {error}</p> : null}
        <button type="submit" className="nx-btn" data-action="signIn" disabled={loading}>
          {loading ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </SectionShell>
  );
}
`;

const FILTERS = `import { useState } from "react";
import type { ReactElement } from "react";
import type { BlockProps } from "@/lib/types";
import { useRecords } from "@/lib/data-client";
import { SectionShell, StateBanner } from "./shared";

export function FiltersBlock({ section }: BlockProps): ReactElement {
  const spec = section.filters;
  const [values, setValues] = useState<Record<string, string>>({});
  const [applied, setApplied] = useState<Record<string, string>>({});
  const { records, loading, error, refresh } = useRecords(section.query, applied);

  return (
    <SectionShell kind={section.kind} {...(section.title ? { title: section.title } : {})}>
      <div className="nx-row" style={{ marginTop: 12 }}>
        {(spec ? spec.fields : []).map((name) => (
          <input
            key={name}
            className="nx-input"
            style={{ maxWidth: 200 }}
            placeholder={name}
            data-filter={name}
            value={values[name] ?? ""}
            onChange={(e) => {
              const v = e.target.value;
              setValues((prev) => ({ ...prev, [name]: v }));
            }}
          />
        ))}
        <button type="button" className="nx-btn" data-action="refresh" onClick={() => { setApplied(values); refresh(); }}>
          Aplicar
        </button>
        <button type="button" className="nx-btn" data-variant="ghost" data-action="close" onClick={() => { setValues({}); setApplied({}); }}>
          Limpar
        </button>
      </div>
      <StateBanner loading={loading} error={error} />
      {section.query ? <p className="nx-muted">{records.length} resultado(s) para os filtros aplicados.</p> : null}
    </SectionShell>
  );
}
`;

const KPI = `import type { ReactElement } from "react";
import type { BlockProps } from "@/lib/types";
import { useRecords } from "@/lib/data-client";
import { entityMeta } from "@/lib/entities";
import { SectionShell, StateBanner } from "./shared";

export function KpiBlock({ section }: BlockProps): ReactElement {
  const { records, loading, error } = useRecords(section.query);
  const meta = entityMeta(section.entity);
  const numericFields = meta ? meta.fields.filter((f) => f.type === "number") : [];

  const total = records.length;
  const states = new Map<string, number>();
  for (const r of records) {
    const key = r.state ?? "sem estado";
    states.set(key, (states.get(key) ?? 0) + 1);
  }

  return (
    <SectionShell kind={section.kind} {...(section.title ? { title: section.title } : {})}>
      <StateBanner loading={loading} error={error} />
      <div className="nx-grid" style={{ marginTop: 12 }}>
        <div className="nx-card">
          <p className="nx-muted">Total</p>
          <strong style={{ fontSize: 28 }}>{total}</strong>
        </div>
        {numericFields.slice(0, 3).map((f) => {
          const sum = records.reduce((acc, r) => acc + (typeof r.data[f.name] === "number" ? (r.data[f.name] as number) : 0), 0);
          return (
            <div key={f.name} className="nx-card">
              <p className="nx-muted">{f.label}</p>
              <strong style={{ fontSize: 28 }}>{sum.toLocaleString("pt-BR")}</strong>
            </div>
          );
        })}
        {Array.from(states.entries()).slice(0, 3).map(([state, count]) => (
          <div key={state} className="nx-card">
            <p className="nx-muted">{state}</p>
            <strong style={{ fontSize: 28 }}>{count}</strong>
          </div>
        ))}
      </div>
    </SectionShell>
  );
}
`;

const CHART = `import type { ReactElement } from "react";
import type { BlockProps } from "@/lib/types";
import { useRecords } from "@/lib/data-client";
import { entityMeta } from "@/lib/entities";
import { SectionShell, StateBanner } from "./shared";

export function ChartBlock({ section }: BlockProps): ReactElement {
  const { records, loading, error, empty } = useRecords(section.query);
  const meta = entityMeta(section.entity);
  const numeric = meta ? meta.fields.find((f) => f.type === "number") : undefined;

  const series = records.map((r, i) => {
    const raw = numeric ? r.data[numeric.name] : undefined;
    return { x: i, y: typeof raw === "number" ? raw : 1 };
  });
  const max = series.reduce((acc, p) => Math.max(acc, p.y), 1);

  return (
    <SectionShell kind={section.kind} {...(section.title ? { title: section.title } : {})}>
      <StateBanner loading={loading} error={error} empty={empty} />
      {series.length > 0 ? (
        <svg viewBox={"0 0 " + String(Math.max(series.length * 24, 120)) + " 120"} style={{ width: "100%", height: 160, marginTop: 12 }} role="img">
          {series.map((p) => (
            <rect
              key={p.x}
              x={p.x * 24 + 6}
              y={120 - (p.y / max) * 110}
              width={14}
              height={Math.max((p.y / max) * 110, 2)}
              fill="var(--color-primary)"
              rx={3}
            />
          ))}
        </svg>
      ) : null}
    </SectionShell>
  );
}
`;

const CARDS = `import { useState } from "react";
import type { ReactElement } from "react";
import type { BlockProps, EntityRecord } from "@/lib/types";
import { useRecords } from "@/lib/data-client";
import { displayValue, entityMeta } from "@/lib/entities";
import { SectionShell, StateBanner } from "./shared";

export function CardsBlock({ section }: BlockProps): ReactElement {
  const { records, loading, error, empty } = useRecords(section.query);
  const meta = entityMeta(section.entity);
  const [open, setOpen] = useState<EntityRecord | null>(null);

  const staticItems = section.items;

  return (
    <SectionShell kind={section.kind} {...(section.title ? { title: section.title } : {})}>
      <StateBanner loading={loading} error={error} empty={empty && staticItems.length === 0} />
      <div className="nx-grid" style={{ marginTop: 12 }}>
        {staticItems.map((item, i) => (
          <article key={"static-" + String(i)} className="nx-card">
            <p>{item}</p>
          </article>
        ))}
        {records.map((record) => (
          <article key={record.id} className="nx-card">
            {(meta ? meta.fields.slice(0, 3) : []).map((f) => (
              <p key={f.name} className="nx-muted">
                <strong>{f.label}: </strong>
                {displayValue(record.data[f.name])}
              </p>
            ))}
            <button type="button" className="nx-btn" data-action="open" onClick={() => setOpen(record)}>
              Abrir
            </button>
          </article>
        ))}
      </div>
      {open ? (
        <div className="nx-modal" role="dialog" data-state="modal">
          <div className="nx-modal-body nx-col">
            <h3 style={{ margin: 0 }}>Detalhes</h3>
            {(meta ? meta.fields : []).map((f) => (
              <p key={f.name}>
                <strong>{f.label}: </strong>
                {displayValue(open.data[f.name])}
              </p>
            ))}
            <button type="button" className="nx-btn" data-action="close" onClick={() => setOpen(null)}>
              Fechar
            </button>
          </div>
        </div>
      ) : null}
    </SectionShell>
  );
}
`;

const DETAIL = `import { useState } from "react";
import type { ReactElement } from "react";
import type { BlockProps } from "@/lib/types";
import { updateRecord, useMutation, useRecords } from "@/lib/data-client";
import { displayValue, entityMeta } from "@/lib/entities";
import { useCan } from "@/lib/permissions";
import { relationsOf, relationRoute } from "@/lib/relations";
import { FieldInput, SectionShell, StateBanner, coerceForm, validateForm } from "./shared";

export function DetailBlock({ section }: BlockProps): ReactElement {
  const { records, loading, error, empty, refresh } = useRecords(section.query);
  const meta = entityMeta(section.entity);
  const fields = meta ? meta.fields : [];
  const [index, setIndex] = useState(0);
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const mutation = useMutation();
  const canUpdate = useCan(section.entity, "update");
  const current = records[index];

  function startEdit(): void {
    if (!current) return;
    const next: Record<string, string> = {};
    for (const f of fields) next[f.name] = displayValue(current.data[f.name]);
    setValues(next);
    setEditing(true);
  }

  async function save(): Promise<void> {
    if (!current) return;
    const invalid = validateForm(fields, values);
    if (invalid) {
      setFormError(invalid);
      return;
    }
    setFormError(null);
    const done = await mutation.run(() => updateRecord(current.id, coerceForm(fields, values)));
    if (done) {
      setEditing(false);
      refresh();
    }
  }

  return (
    <SectionShell kind={section.kind} {...(section.title ? { title: section.title } : {})}>
      <StateBanner loading={loading} error={error} empty={empty} />
      {current ? (
        <div className="nx-col" style={{ marginTop: 12 }}>
          {editing
            ? fields.map((f) => (
                <FieldInput key={f.name} field={f} value={values[f.name] ?? ""} onChange={(v) => setValues((prev) => ({ ...prev, [f.name]: v }))} />
              ))
            : fields.map((f) => (
                <p key={f.name}>
                  <strong>{f.label}: </strong>
                  {displayValue(current.data[f.name])}
                </p>
              ))}
          {formError ? <p className="nx-error">{formError}</p> : null}
          <div className="nx-row">
            <button type="button" className="nx-btn" data-variant="ghost" disabled={index === 0} onClick={() => setIndex((i) => Math.max(0, i - 1))}>
              Anterior
            </button>
            <button
              type="button"
              className="nx-btn"
              data-variant="ghost"
              disabled={index + 1 >= records.length}
              onClick={() => setIndex((i) => Math.min(records.length - 1, i + 1))}
            >
              Próximo
            </button>
            {canUpdate ? (
              editing ? (
                <button type="button" className="nx-btn" data-action="update" disabled={mutation.saving} onClick={() => void save()}>
                  {mutation.saving ? "Salvando…" : "Salvar"}
                </button>
              ) : (
                <button type="button" className="nx-btn" data-action="update" onClick={startEdit}>
                  Editar
                </button>
              )
            ) : null}
          </div>
          {(section.entity ? relationsOf(section.entity) : []).map((r) => (
            <a key={r.field} className="nx-muted" href={relationRoute(r.to)}>
              Ir para {r.to}
            </a>
          ))}
        </div>
      ) : null}
    </SectionShell>
  );
}
`;

const KANBAN = `import { useState } from "react";
import type { ReactElement } from "react";
import type { BlockProps, EntityRecord } from "@/lib/types";
import { transitionRecord, useMutation, useRecords } from "@/lib/data-client";
import { displayValue, entityMeta } from "@/lib/entities";
import { FLOWS, transitionsFor } from "@/lib/flows";
import { useCan } from "@/lib/permissions";
import { SectionShell, StateBanner } from "./shared";

export function KanbanBlock({ section }: BlockProps): ReactElement {
  const { records, loading, error, empty, refresh } = useRecords(section.query);
  const meta = entityMeta(section.entity);
  const mutation = useMutation();
  const canTransition = useCan(section.entity, "transition");
  const [selected, setSelected] = useState<EntityRecord | null>(null);

  const entity = section.entity ?? "";
  const columns = Array.from(
    new Set([
      ...(meta ? meta.states : []),
      ...FLOWS.filter((f) => f.entity === entity).flatMap((f) => [f.from, f.to]),
      ...records.map((r) => r.state ?? "sem estado"),
    ]),
  );

  async function move(record: EntityRecord, trigger: string): Promise<void> {
    const done = await mutation.run(() => transitionRecord(record.id, trigger));
    if (done) refresh();
  }

  return (
    <SectionShell kind={section.kind} {...(section.title ? { title: section.title } : {})}>
      <StateBanner loading={loading} error={error} empty={empty} />
      <div className="nx-grid" style={{ marginTop: 12 }}>
        {columns.map((column) => (
          <div key={column} className="nx-card" data-column={column}>
            <p className="nx-muted">{column}</p>
            {records
              .filter((r) => (r.state ?? "sem estado") === column)
              .map((record) => (
                <div key={record.id} className="nx-card" data-selected={selected?.id === record.id} onClick={() => setSelected(record)}>
                  <p>{displayValue(record.data[meta?.fields[0]?.name ?? "id"])}</p>
                  {canTransition
                    ? transitionsFor(entity, record.state).map((flow) => (
                        <button
                          key={flow.trigger}
                          type="button"
                          className="nx-btn"
                          data-action="transition"
                          disabled={mutation.saving}
                          onClick={() => void move(record, flow.trigger)}
                        >
                          → {flow.to}
                        </button>
                      ))
                    : null}
                </div>
              ))}
          </div>
        ))}
      </div>
    </SectionShell>
  );
}
`;

const CALENDAR = `import { useMemo, useState } from "react";
import type { ReactElement } from "react";
import type { BlockProps } from "@/lib/types";
import { useRecords } from "@/lib/data-client";
import { displayValue, entityMeta } from "@/lib/entities";
import { SectionShell, StateBanner } from "./shared";

export function CalendarBlock({ section }: BlockProps): ReactElement {
  const { records, loading, error, empty } = useRecords(section.query);
  const meta = entityMeta(section.entity);
  const dateField = meta ? meta.fields.find((f) => f.type === "date") : undefined;
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));

  const grouped = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const r of records) {
      const raw = dateField ? r.data[dateField.name] : undefined;
      const day = typeof raw === "string" ? raw.slice(0, 10) : "sem data";
      const label = displayValue(r.data[meta?.fields[0]?.name ?? "id"]);
      map.set(day, [...(map.get(day) ?? []), label]);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [records, dateField, meta]);

  return (
    <SectionShell kind={section.kind} {...(section.title ? { title: section.title } : {})}>
      <div className="nx-row" style={{ marginTop: 12 }}>
        <input className="nx-input" style={{ maxWidth: 180 }} type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
      </div>
      <StateBanner loading={loading} error={error} empty={empty} />
      <div className="nx-grid" style={{ marginTop: 12 }}>
        {grouped
          .filter(([day]) => day === "sem data" || day.startsWith(month))
          .map(([day, labels]) => (
            <div key={day} className="nx-card">
              <p className="nx-muted">{day}</p>
              {labels.map((l, i) => (
                <p key={String(i)}>{l}</p>
              ))}
            </div>
          ))}
      </div>
    </SectionShell>
  );
}
`;

const TIMELINE = `import type { ReactElement } from "react";
import type { BlockProps } from "@/lib/types";
import { useRecords } from "@/lib/data-client";
import { displayValue, entityMeta } from "@/lib/entities";
import { SectionShell, StateBanner } from "./shared";

export function TimelineBlock({ section }: BlockProps): ReactElement {
  const { records, loading, error, empty } = useRecords(section.query);
  const meta = entityMeta(section.entity);
  const label = meta?.fields[0]?.name ?? "id";

  return (
    <SectionShell kind={section.kind} {...(section.title ? { title: section.title } : {})}>
      <StateBanner loading={loading} error={error} empty={empty} />
      <ol className="nx-col" style={{ marginTop: 12, paddingLeft: 18 }}>
        {records.map((r) => (
          <li key={r.id}>
            <strong>{displayValue(r.data[label])}</strong> <span className="nx-muted">{r.state ?? ""}</span>
          </li>
        ))}
      </ol>
    </SectionShell>
  );
}
`;

const GALLERY = `import { useState } from "react";
import type { ReactElement } from "react";
import type { BlockProps } from "@/lib/types";
import { useRecords } from "@/lib/data-client";
import { entityMeta } from "@/lib/entities";
import { SectionShell, StateBanner } from "./shared";

export function GalleryBlock({ section }: BlockProps): ReactElement {
  const { records, loading, error, empty } = useRecords(section.query);
  const meta = entityMeta(section.entity);
  const imageField = meta ? meta.fields.find((f) => f.type === "image" || f.type === "url") : undefined;
  const [open, setOpen] = useState<string | null>(null);

  const urls = records
    .map((r) => (imageField ? r.data[imageField.name] : undefined))
    .filter((v): v is string => typeof v === "string" && v.length > 0);

  return (
    <SectionShell kind={section.kind} {...(section.title ? { title: section.title } : {})}>
      <StateBanner loading={loading} error={error} empty={empty} />
      <div className="nx-grid" style={{ marginTop: 12 }}>
        {urls.map((url) => (
          <button key={url} type="button" className="nx-card" data-action="open" onClick={() => setOpen(url)}>
            <img src={url} alt="" style={{ width: "100%", borderRadius: 10 }} />
          </button>
        ))}
      </div>
      {open ? (
        <div className="nx-modal" role="dialog" data-state="modal" onClick={() => setOpen(null)}>
          <div className="nx-modal-body">
            <img src={open} alt="" style={{ width: "100%" }} />
            <button type="button" className="nx-btn" data-action="close" onClick={() => setOpen(null)}>
              Fechar
            </button>
          </div>
        </div>
      ) : null}
    </SectionShell>
  );
}
`;

const ACTIVITY_FEED = `import type { ReactElement } from "react";
import type { BlockProps } from "@/lib/types";
import { useRecords } from "@/lib/data-client";
import { displayValue, entityMeta } from "@/lib/entities";
import { SectionShell, StateBanner } from "./shared";

export function ActivityFeedBlock({ section }: BlockProps): ReactElement {
  const { records, loading, error, empty, refresh } = useRecords(section.query);
  const meta = entityMeta(section.entity);
  const label = meta?.fields[0]?.name ?? "id";

  return (
    <SectionShell
      kind={section.kind}
      {...(section.title ? { title: section.title } : {})}
      actions={
        <button type="button" className="nx-btn" data-variant="ghost" data-action="refresh" onClick={refresh}>
          Atualizar
        </button>
      }
    >
      <StateBanner loading={loading} error={error} empty={empty} />
      <ul className="nx-col" style={{ marginTop: 12, paddingLeft: 18 }}>
        {records.slice(0, 20).map((r) => (
          <li key={r.id}>
            {displayValue(r.data[label])} <span className="nx-muted">{r.state ?? ""}</span>
          </li>
        ))}
      </ul>
    </SectionShell>
  );
}
`;

const SETTINGS = `import { useState } from "react";
import type { ReactElement } from "react";
import type { BlockProps } from "@/lib/types";
import { useMutation } from "@/lib/data-client";
import { FieldInput, SectionShell, validateForm } from "./shared";

export function SettingsBlock({ section }: BlockProps): ReactElement {
  const fields = section.form ? section.form.fields : [];
  const [values, setValues] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const mutation = useMutation();

  async function submit(): Promise<void> {
    const invalid = validateForm(fields, values);
    if (invalid) {
      setFormError(invalid);
      return;
    }
    setFormError(null);
    await mutation.run(async () => {
      if (typeof localStorage !== "undefined") localStorage.setItem("nexora.settings." + section.kind, JSON.stringify(values));
      return true;
    });
  }

  return (
    <SectionShell kind={section.kind} {...(section.title ? { title: section.title } : {})}>
      <form
        className="nx-col"
        style={{ marginTop: 12 }}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {fields.map((f) => (
          <FieldInput key={f.name} field={f} value={values[f.name] ?? ""} onChange={(v) => setValues((prev) => ({ ...prev, [f.name]: v }))} />
        ))}
        {formError ? <p className="nx-error">{formError}</p> : null}
        {mutation.success ? <p className="nx-success" data-state="success">Configurações salvas.</p> : null}
        <button type="submit" className="nx-btn" data-action="submit" disabled={mutation.saving}>
          Salvar
        </button>
      </form>
    </SectionShell>
  );
}
`;

const CONTENT = `import type { ReactElement } from "react";
import type { BlockProps } from "@/lib/types";
import { ActionButton, SectionShell } from "./shared";

export function ContentBlock({ section }: BlockProps): ReactElement {
  const subtitle = typeof section.props["subtitle"] === "string" ? (section.props["subtitle"] as string) : null;

  function run(to: string | undefined): void {
    if (to && typeof window !== "undefined") window.location.assign(to);
  }

  return (
    <SectionShell
      kind={section.kind}
      {...(section.title ? { title: section.title } : {})}
      actions={section.actions
        .filter((a) => a.type === "navigate" || a.type === "open")
        .map((a) => <ActionButton key={a.id} action={a} onRun={() => run(a.to)} />)}
    >
      {subtitle ? <p className="nx-muted">{subtitle}</p> : null}
      {section.items.length > 0 ? (
        <div className="nx-grid" style={{ marginTop: 12 }}>
          {section.items.map((item, i) => (
            <div key={String(i)} className="nx-card">
              <p>{item}</p>
            </div>
          ))}
        </div>
      ) : null}
    </SectionShell>
  );
}
`;

const STEPS = `import { useState } from "react";
import type { ReactElement } from "react";
import type { BlockProps } from "@/lib/types";
import { SectionShell } from "./shared";

export function StepsBlock({ section }: BlockProps): ReactElement {
  const steps = section.items.length > 0 ? section.items : ["Passo 1", "Passo 2", "Passo 3"];
  const [current, setCurrent] = useState(0);

  return (
    <SectionShell kind={section.kind} {...(section.title ? { title: section.title } : {})}>
      <ol className="nx-col" style={{ marginTop: 12, paddingLeft: 18 }}>
        {steps.map((step, i) => (
          <li key={String(i)} data-selected={i === current}>
            <button type="button" className="nx-btn" data-variant="ghost" onClick={() => setCurrent(i)}>
              {step}
            </button>
          </li>
        ))}
      </ol>
      <p className="nx-muted">Etapa {current + 1} de {steps.length}</p>
    </SectionShell>
  );
}
`;

const TABS = `import { useState } from "react";
import type { ReactElement } from "react";
import type { BlockProps } from "@/lib/types";
import { useRecords } from "@/lib/data-client";
import { displayValue, entityMeta } from "@/lib/entities";
import { SectionShell, StateBanner } from "./shared";

export function TabsBlock({ section }: BlockProps): ReactElement {
  const tabs = section.items.length > 0 ? section.items : ["Visão geral"];
  const [current, setCurrent] = useState(0);
  const { records, loading, error, empty } = useRecords(section.query);
  const meta = entityMeta(section.entity);
  const label = meta?.fields[0]?.name ?? "id";

  return (
    <SectionShell kind={section.kind} {...(section.title ? { title: section.title } : {})}>
      <div className="nx-row" style={{ marginTop: 12 }}>
        {tabs.map((tab, i) => (
          <button key={String(i)} type="button" className="nx-btn" data-variant={i === current ? "solid" : "ghost"} data-selected={i === current} onClick={() => setCurrent(i)}>
            {tab}
          </button>
        ))}
      </div>
      <StateBanner loading={loading} error={error} empty={empty} />
      <ul className="nx-col" style={{ marginTop: 12, paddingLeft: 18 }}>
        {records.slice(0, 10).map((r) => (
          <li key={r.id}>{displayValue(r.data[label])}</li>
        ))}
      </ul>
    </SectionShell>
  );
}
`;

const MAP = `import type { ReactElement } from "react";
import type { BlockProps } from "@/lib/types";
import { SectionShell } from "./shared";

export function MapBlock({ section }: BlockProps): ReactElement {
  const query = typeof section.props["location"] === "string" ? (section.props["location"] as string) : section.title ?? "";
  const src = "https://www.openstreetmap.org/export/embed.html?bbox=-74.3,40.5,-73.7,40.9&layer=mapnik";

  return (
    <SectionShell kind={section.kind} {...(section.title ? { title: section.title } : {})}>
      <iframe title={"mapa-" + section.kind} src={src} style={{ width: "100%", height: 280, border: 0, borderRadius: 12, marginTop: 12 }} />
      {query ? <p className="nx-muted">{query}</p> : null}
    </SectionShell>
  );
}
`;

const CHAT = `import { useState } from "react";
import type { ReactElement } from "react";
import type { BlockProps } from "@/lib/types";
import { SectionShell } from "./shared";

type Message = { id: string; author: "user" | "system"; text: string };

export function ChatBlock({ section }: BlockProps): ReactElement {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  function send(): void {
    const text = draft.trim();
    if (!text) {
      setError("Escreva uma mensagem antes de enviar.");
      return;
    }
    setError(null);
    setMessages((prev) => [...prev, { id: String(prev.length + 1), author: "user", text }]);
    setDraft("");
  }

  return (
    <SectionShell kind={section.kind} {...(section.title ? { title: section.title } : {})}>
      <div className="nx-col" style={{ marginTop: 12 }}>
        {messages.map((m) => (
          <p key={m.id} data-author={m.author}>
            {m.text}
          </p>
        ))}
        {error ? <p className="nx-error">{error}</p> : null}
        <div className="nx-row">
          <input className="nx-input" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Mensagem" />
          <button type="button" className="nx-btn" data-action="submit" onClick={send}>
            Enviar
          </button>
        </div>
      </div>
    </SectionShell>
  );
}
`;

const PAGE_HEADER = `import type { ReactElement } from "react";
import type { BlockProps } from "@/lib/types";
import { findAction } from "@/lib/types";
import { useCan } from "@/lib/permissions";
import { ActionButton } from "./shared";

export function PageHeaderBlock({ section, page }: BlockProps): ReactElement {
  const createAction = findAction(section, "create");
  const canCreate = useCan(section.entity, "create");
  const subtitle = typeof section.props["subtitle"] === "string" ? (section.props["subtitle"] as string) : null;

  function goCreate(): void {
    if (typeof window !== "undefined") window.location.assign(page.route + "?novo=1");
  }

  return (
    <header className="nx-row" data-kind={section.kind} style={{ justifyContent: "space-between" }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 26 }}>{section.title ?? page.title}</h1>
        {subtitle ? <p className="nx-muted">{subtitle}</p> : null}
      </div>
      {createAction && canCreate ? <ActionButton action={createAction} onRun={goCreate} /> : null}
    </header>
  );
}
`;

const BY_ROLE: Partial<Record<SemanticRole, string>> = {
  table: TABLE,
  form: FORM,
  auth: AUTH,
  filters: FILTERS,
  kpi: KPI,
  chart: CHART,
  cards: CARDS,
  detail: DETAIL,
  kanban: KANBAN,
  calendar: CALENDAR,
  timeline: TIMELINE,
  gallery: GALLERY,
  "activity-feed": ACTIVITY_FEED,
  settings: SETTINGS,
  content: CONTENT,
  steps: STEPS,
  tabs: TABS,
  map: MAP,
  chat: CHAT,
  "page-header": PAGE_HEADER,
};

export function hasCompiler(role: SemanticRole): boolean {
  return role === "noop" || Boolean(BY_ROLE[role]);
}

export function emitSharedBlockUtils(): GeneratedFile {
  return { path: "src/components/blocks/shared.tsx", language: "tsx", content: SHARED };
}

/** Emissor especializado do papel. Papel sem compilador é erro do chamador. */
export function emitBlock(role: SemanticRole): GeneratedFile | null {
  if (role === "noop") return null;
  const content = BY_ROLE[role];
  if (!content) return null;
  return { path: blockPath(role), language: "tsx", content };
}

export const COMPILED_ROLES: SemanticRole[] = Object.keys(BY_ROLE).sort() as SemanticRole[];

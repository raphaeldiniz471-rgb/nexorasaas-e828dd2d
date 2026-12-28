import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Folder, FileJson, ShieldCheck, Trash2, Eye, EyeOff, Plus, Database } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { listVault, readVaultFile, writeVaultFile, deleteVaultFile, listFileVersions, readFileVersion } from "@/lib/vault/vault.functions";
import { VaultTables } from "@/components/vault/VaultTables";

export const Route = createFileRoute("/_authenticated/banco-de-dados")({
  head: () => ({
    meta: [
      { title: "Banco de Dados Seguro — Nexora" },
      { name: "description", content: "Organize os dados dos seus projetos em pastas e arquivos com criptografia automática." },
      { property: "og:title", content: "Banco de Dados Seguro — Nexora" },
      { property: "og:description", content: "Dados dos projetos em arquivos, com campos sensíveis criptografados em tokens." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>) => ({ projectId: typeof s.projectId === "string" ? s.projectId : undefined }),
  component: VaultPage,
});

const fmt = (b: number) => (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : b < 1024 ** 3 ? `${(b / 1048576).toFixed(1)} MB` : b < 1024 ** 4 ? `${(b / 1024 ** 3).toFixed(0)} GB` : `${(b / 1024 ** 4).toFixed(0)} TB`);

function VaultPage() {
  const qc = useQueryClient();
  const initial = Route.useSearch().projectId ?? null;
  const [projectId, setProjectId] = useState<string | null>(initial);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [reveal, setReveal] = useState(false);
  const [tab, setTab] = useState<"files" | "tables">("files");
  const [verSel, setVerSel] = useState<string | null>(null);
  const [newPath, setNewPath] = useState("/clientes/exemplo.json");
  const [editor, setEditor] = useState('{\n  "nome": "",\n  "email": ""\n}');
  const list = useServerFn(listVault), read = useServerFn(readVaultFile);
  const write = useServerFn(writeVaultFile), del = useServerFn(deleteVaultFile);
  const lv = useServerFn(listFileVersions), rv = useServerFn(readFileVersion);

  const projects = useQuery({ queryKey: ["vault-projects"], queryFn: async () =>
    (await supabase.from("ai_builder_projects").select("id,name").is("deleted_at", null).order("updated_at", { ascending: false }).limit(100)).data ?? [] });
  const files = useQuery({ queryKey: ["vault", projectId], queryFn: () => list({ data: { projectId } }) });
  const file = useQuery({ queryKey: ["vault-file", sel, reveal], enabled: !!sel, queryFn: () => read({ data: { id: sel!, reveal } }) });

  const versions = useQuery({ queryKey: ["vault-versions", sel, file.data?.version], enabled: !!sel, queryFn: () => lv({ data: { fileId: sel! } }) });
  const oldVer = useQuery({ queryKey: ["vault-ver", verSel, reveal], enabled: !!verSel, queryFn: () => rv({ data: { id: verSel!, reveal } }) });
  const folders = new Map<string, NonNullable<typeof files.data>["files"]>();
  for (const f of files.data?.files ?? []) folders.set(f.folder, [...(folders.get(f.folder) ?? []), f]);

  async function save() {
    let content: Record<string, unknown>;
    try { content = JSON.parse(editor); } catch { return toast.error("Conteúdo inválido: use o formato JSON."); }
    try {
      const r = await write({ data: { projectId, path: newPath, content, encryptFields: [] } });
      const msg = `Arquivo salvo com sucesso. ${r.encryptedFields.length} campo(s) protegido(s).`;
      toast.success(msg); setSavedMsg(msg); setTimeout(() => setSavedMsg(null), 4000);
      qc.invalidateQueries({ queryKey: ["vault"] }); setSel(r.id); qc.invalidateQueries({ queryKey: ["vault-file"] });
    } catch (e) { toast.error((e as Error).message); }
  }

  const used = files.data?.usedBytes ?? 0, quota = files.data?.quotaBytes ?? 1;
  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <Database className="h-6 w-6 text-primary" />
        <h1 className="text-xl font-semibold">Banco de Dados Seguro</h1>
        <select className="ml-auto rounded-md border border-border bg-background px-2 py-1 text-sm"
          value={projectId ?? ""} onChange={(e) => { setProjectId(e.target.value || null); setSel(null); }}>
          <option value="">Geral (sem projeto)</option>
          {projects.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      {savedMsg && (
        <div role="status" className="rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-sm text-primary">{savedMsg}</div>
      )}
      <div className="flex gap-2">
        <Button size="sm" variant={tab === "files" ? "default" : "outline"} onClick={() => setTab("files")}>Arquivos</Button>
        <Button size="sm" variant={tab === "tables" ? "default" : "outline"} onClick={() => setTab("tables")}>Tabelas</Button>
      </div>
      {tab === "tables" ? <VaultTables projectId={projectId} /> : <>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Arquivos" value={String(files.data?.files.length ?? 0)} />
        <Stat label="Campos criptografados" value={String(files.data?.tokens ?? 0)} />
        <Stat label="Espaço usado" value={`${fmt(used)} de ${fmt(quota)}`} bar={used / quota} />
      </div>
      <div className="grid gap-4 md:grid-cols-[280px_1fr]">
        <aside className="rounded-lg border border-border bg-card p-3 text-sm">
          {files.isLoading && <p className="text-muted-foreground">Carregando…</p>}
          {!files.isLoading && folders.size === 0 && <p className="text-muted-foreground">Nenhum arquivo ainda.</p>}
          {[...folders].map(([folder, fs]) => (
            <div key={folder} className="mb-2">
              <div className="flex items-center gap-1 font-medium"><Folder className="h-4 w-4 text-primary" />{folder}</div>
              {fs.map((f) => (
                <button key={f.id} onClick={() => { setSel(f.id); setReveal(false); setVerSel(null); }}
                  className={`ml-4 flex w-[calc(100%-1rem)] items-center gap-1 rounded px-1 py-0.5 text-left hover:bg-muted ${sel === f.id ? "bg-muted" : ""}`}>
                  <FileJson className="h-3.5 w-3.5" /><span className="truncate">{f.name}</span>
                  {f.encrypted_fields.length > 0 && <ShieldCheck className="ml-auto h-3.5 w-3.5 text-primary" />}
                </button>
              ))}
            </div>
          ))}
        </aside>
        <section className="space-y-4">
          {sel && file.data && (
            <div className="rounded-lg border border-border bg-card p-3">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm">{file.data.path}</span>
                <span className="text-xs text-muted-foreground">v{file.data.version}</span>
                <Button size="sm" variant="outline" className="ml-auto" onClick={() => setReveal(!reveal)}>
                  {reveal ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}{reveal ? "Ocultar" : "Revelar"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => { setNewPath(file.data!.path); setEditor(JSON.stringify(JSON.parse(file.data!.contentJson), null, 2)); }}>Editar</Button>
                <Button size="sm" variant="destructive" onClick={async () => {
                  if (!confirm("Excluir este arquivo?")) return;
                  await del({ data: { id: sel } }); setSel(null); qc.invalidateQueries({ queryKey: ["vault"] });
                }}><Trash2 className="h-4 w-4" /></Button>
              </div>
              {!reveal && file.data.encryptedFields.length > 0 && <p className="mb-2 text-xs text-muted-foreground">Protegidos: {file.data.encryptedFields.join(", ")}. No banco eles existem só como tokens.</p>}
              <div className={verSel && oldVer.data ? "grid gap-2 md:grid-cols-2" : ""}>
                {verSel && oldVer.data && <div><div className="mb-1 text-xs font-medium text-muted-foreground">Antes (v{oldVer.data.version})</div>
                  <pre className="max-h-96 overflow-auto rounded bg-muted p-3 text-xs">{JSON.stringify(JSON.parse(oldVer.data.contentJson), null, 2)}</pre></div>}
                <div>{verSel && <div className="mb-1 text-xs font-medium text-muted-foreground">Agora (v{file.data.version})</div>}
                  <pre className="max-h-96 overflow-auto rounded bg-muted p-3 text-xs">{JSON.stringify(JSON.parse(file.data.contentJson), null, 2)}</pre></div>
              </div>
              {!!versions.data?.length && <div className="mt-2 flex flex-wrap items-center gap-1 text-xs">
                <span className="text-muted-foreground">Versões anteriores:</span>
                {versions.data.map((v) => <Button key={v.id} size="sm" variant={verSel === v.id ? "default" : "outline"} className="h-6 px-2 text-xs"
                  title={new Date(v.created_at).toLocaleString("pt-BR")} onClick={() => setVerSel(verSel === v.id ? null : v.id)}>v{v.version}</Button>)}
              </div>}
            </div>
          )}
          <div className="space-y-2 rounded-lg border border-border bg-card p-3">
            <div className="flex items-center gap-2 font-medium"><Plus className="h-4 w-4" />Criar ou atualizar arquivo</div>
            <Input value={newPath} onChange={(e) => setNewPath(e.target.value)} placeholder="/pasta/arquivo.json" />
            <textarea value={editor} onChange={(e) => setEditor(e.target.value)} rows={10}
              className="w-full rounded-md border border-border bg-background p-2 font-mono text-xs" />
            <p className="text-xs text-muted-foreground">Campos como senha, token, chave, CPF, cartão e conta são criptografados automaticamente.</p>
            <Button onClick={save}>Salvar</Button>
          </div>
        </section>
      </div>
      </>}
    </div>
  );
}

function Stat({ label, value, bar }: { label: string; value: string; bar?: number }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold">{value}</div>
      {bar !== undefined && <div className="mt-1 h-1.5 rounded bg-muted"><div className="h-full rounded bg-primary" style={{ width: `${Math.min(100, bar * 100)}%` }} /></div>}
    </div>
  );
}

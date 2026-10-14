import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { J_CATEGORIES, J_INTEGRATIONS, J_STATUS, type JIntegration } from "@/lib/jarvis/catalog";
import { listJarvisIntegrations, saveJarvisIntegration, testJarvisIntegration, disconnectJarvisIntegration } from "@/lib/jarvis/jarvis.functions";

export const Route = createFileRoute("/_authenticated/jarvis_/integracoes")({
  component: Central,
  head: () => ({ meta: [
    { title: "APIs e Integrações do JARVIS — Nexora" },
    { name: "description", content: "Configure, teste e monitore as integrações do JARVIS." },
    { property: "og:title", content: "APIs e Integrações do JARVIS" },
    { property: "og:description", content: "Central administrativa de integrações." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
});

const TONE = { muted: "bg-muted text-muted-foreground", warn: "bg-accent text-accent-foreground", ok: "bg-primary text-primary-foreground", err: "bg-destructive text-destructive-foreground" };

function Central() {
  const list = useQuery({ queryKey: ["jarvis-int"], queryFn: useServerFn(listJarvisIntegrations) as any, retry: false });
  if (list.isLoading) return <div className="p-8 text-sm text-muted-foreground">Carregando…</div>;
  if (list.error) return <div className="p-8 text-sm">Acesso restrito a administradores. <Link to="/jarvis" className="text-primary underline">Voltar</Link></div>;
  const state = new Map((list.data as any[]).map((r) => [r.id, r]));
  return (
    <div className="mx-auto max-w-5xl space-y-8 p-4 md:p-8">
      <header className="space-y-1">
        <Link to="/jarvis" className="flex items-center gap-1 text-sm text-muted-foreground"><ArrowLeft className="h-4 w-4" /> Next Sora Talk</Link>
        <h1 className="text-2xl font-bold">APIs e Integrações do JARVIS</h1>
        <p className="text-sm text-muted-foreground">Segredos ficam cifrados no servidor e nunca voltam inteiros para a tela. "Conectada" só após teste real.</p>
      </header>
      {J_CATEGORIES.map((c) => (
        <section key={c} className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{c}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {J_INTEGRATIONS.filter((i) => i.category === c).map((i) => <Card key={i.id} def={i} st={state.get(i.id)} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

function Card({ def, st }: { def: JIntegration; st: any }) {
  const qc = useQueryClient();
  const [vals, setVals] = useState<Record<string, string>>({});
  const save = useServerFn(saveJarvisIntegration), test = useServerFn(testJarvisIntegration), disc = useServerFn(disconnectJarvisIntegration);
  const refresh = () => qc.invalidateQueries({ queryKey: ["jarvis-int"] });
  const mSave = useMutation({ mutationFn: () => save({ data: { id: def.id, values: vals } }), onSuccess: () => { setVals({}); refresh(); toast.success("Salvo (ainda não testado)"); }, onError: (e) => toast.error((e as Error).message) });
  const mTest = useMutation({ mutationFn: () => test({ data: { id: def.id } }), onSuccess: (r: any) => { refresh(); r.status === "connected" ? toast.success(r.result) : toast.message(r.result); }, onError: (e) => toast.error((e as Error).message) });
  const mDisc = useMutation({ mutationFn: () => disc({ data: { id: def.id } }), onSuccess: () => { refresh(); toast.success("Desconectada"); } });
  const s = J_STATUS[mTest.isPending ? "testing" : st?.status ?? "not_configured"];
  const future = def.auth === "future";
  return (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div><h3 className="font-semibold">{def.name}</h3><p className="text-xs text-muted-foreground">{def.purpose}</p></div>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${TONE[s.tone]}`}>{s.label}</span>
      </div>
      {def.envSecret && <p className="text-xs text-muted-foreground">Credencial no cofre do servidor: {st?.envOk ? "configurada" : "ausente"} (compartilhada pelos serviços OpenAI).</p>}
      {def.auth === "internal" && <p className="text-xs text-muted-foreground">Usa a sessão autenticada e as regras de acesso por dono — sem chave adicional.</p>}
      {def.fields.map((f) => (
        <label key={f.key} className="block space-y-1 text-xs">
          <span>{f.label}{f.secret && st?.masks?.[f.key] && <span className="ml-1 text-muted-foreground">(atual: {st.masks[f.key]})</span>}</span>
          {f.options ? (
            <select value={vals[f.key] ?? st?.config?.[f.key] ?? ""} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} className="w-full rounded-lg border border-border bg-background px-2 py-2">
              <option value="">Padrão</option>{f.options.map((o) => <option key={o}>{o}</option>)}
            </select>
          ) : f.key === "service_account" ? (
            <textarea rows={3} value={vals[f.key] ?? ""} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} placeholder={st?.masks?.[f.key] ? "Cole para substituir" : "{ ... }"} className="w-full rounded-lg border border-border bg-background px-2 py-2 font-mono" />
          ) : (
            <input type={f.secret ? "password" : "text"} autoComplete="off" value={vals[f.key] ?? (f.secret ? "" : st?.config?.[f.key] ?? "")} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} placeholder={f.secret && st?.masks?.[f.key] ? "Deixe vazio para manter" : f.placeholder} className="w-full rounded-lg border border-border bg-background px-2 py-2" />
          )}
        </label>
      ))}
      {def.auth === "oauth" && <p className="text-[11px] text-muted-foreground">URI de redirecionamento: https://mynexora.org/oauth/jarvis/return · Escopos: {def.scopes?.join(", ")}. A autorização da conta será liberada após a validação do cliente.</p>}
      {def.scopes && def.auth !== "oauth" && <p className="text-[11px] text-muted-foreground">Escopos: {def.scopes.join(", ")}</p>}
      {st?.lastTestAt && <p className="text-[11px] text-muted-foreground">Último teste: {new Date(st.lastTestAt).toLocaleString("pt-BR")} — {st.lastResult}</p>}
      {!future && (
        <div className="flex flex-wrap gap-2">
          {def.fields.length > 0 && <button onClick={() => mSave.mutate()} disabled={mSave.isPending} className="rounded-lg bg-primary px-3 py-1.5 text-xs text-primary-foreground">Salvar</button>}
          <button onClick={() => mTest.mutate()} disabled={mTest.isPending} className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs">{mTest.isPending && <Loader2 className="h-3 w-3 animate-spin" />}Testar · {def.testLabel}</button>
          {def.fields.length > 0 && <button onClick={() => mDisc.mutate()} className="rounded-lg border border-border px-3 py-1.5 text-xs text-destructive">Desconectar</button>}
        </div>
      )}
      {future && <p className="text-xs text-muted-foreground">Preparado para: estado de conexão, identificação do agente, permissões e capacidades permitidas. Nenhuma conexão ativa.</p>}
    </div>
  );
}

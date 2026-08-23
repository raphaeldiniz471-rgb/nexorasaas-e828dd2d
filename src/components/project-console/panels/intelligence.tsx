import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpen, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ActionResult, AsyncArea, Block, DataView, Panel, RawDetails, useRpcAction, useRpcQuery } from "../shared";
import { listProjectMemory, saveProjectMemory } from "@/lib/project-intelligence.functions";
import { logProjectDecision, projectKnowledge, searchInProject } from "@/lib/project-intelligence-phase3.functions";

const CATEGORIES = ["decision", "design", "business", "feature", "integration", "user_preference", "problem", "solution"] as const;

export default function IntelligencePanel({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const memory = useRpcQuery<any>(["console", projectId, "memory"], listProjectMemory, { projectId });
  const knowledge = useRpcQuery<any>(["console", projectId, "knowledge"], projectKnowledge, { projectId });
  const remember = useRpcAction<{ projectId: string; category: any; content: string }>(saveProjectMemory);
  const search = useRpcAction<{ projectId: string; query: string }>(searchInProject);
  const decide = useRpcAction<{ projectId: string; scope: string; decision: string; rationale: string }>(logProjectDecision);
  const refreshDocs = useRpcAction<{ projectId: string; refreshDocs: boolean }>(projectKnowledge);

  const [fact, setFact] = useState("");
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("decision");
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState("");
  const [decision, setDecision] = useState("");
  const [rationale, setRationale] = useState("");

  const refresh = () => qc.invalidateQueries({ queryKey: ["console", projectId] });

  return (
    <Panel title="Inteligência" description="Memória, decisões, documentação viva, busca contextual, schema, código e dependências.">
      <Block title="Busca contextual no projeto" right={<Search className="h-4 w-4 text-muted-foreground" />}>
        <div className="flex gap-2">
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar em requisitos, tarefas, docs, decisões…" />
          <Button size="sm" disabled={query.trim().length < 2 || search.isPending} onClick={() => search.mutate({ projectId, query: query.trim() })}>
            Buscar
          </Button>
        </div>
        {(search.data || search.isPending || search.error) && <ActionResult mutation={search} />}
      </Block>

      <Block title="Registrar memória do projeto">
        <div className="grid gap-2 sm:grid-cols-[1fr_2fr_auto] items-start">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as any)}
            className="rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-sm outline-none"
          >
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <Textarea rows={2} value={fact} onChange={(e) => setFact(e.target.value)} placeholder="Fato, preferência ou restrição a lembrar" />
          <Button
            size="sm"
            disabled={!fact.trim() || remember.isPending}
            onClick={() =>
              remember.mutate(
                { projectId, category, content: fact.trim() },
                { onSuccess: () => { toast.success("Memória salva"); setFact(""); refresh(); }, onError: (e) => toast.error(e.message) },
              )
            }
          >
            Salvar
          </Button>
        </div>
        <AsyncArea query={memory} isEmpty={(d: any) => !(Array.isArray(d) ? d : d?.items)?.length} emptyLabel="Nenhuma memória registrada.">
          {(d: any) => {
            const items: any[] = Array.isArray(d) ? d : (d.items ?? []);
            return (
              <ul className="space-y-1 text-xs pt-2">
                {items.slice(0, 20).map((m: any) => (
                  <li key={m.id} className="rounded-md border border-border/50 p-2">
                    <div className="text-[11px] uppercase text-muted-foreground">{m.category}</div>
                    <div className="break-words">{m.content}</div>
                  </li>
                ))}
              </ul>
            );
          }}
        </AsyncArea>
      </Block>

      <Block title="Registrar decisão">
        <div className="grid gap-2 sm:grid-cols-3">
          <Input value={scope} onChange={(e) => setScope(e.target.value)} placeholder="escopo (ex: arquitetura)" />
          <Input value={decision} onChange={(e) => setDecision(e.target.value)} placeholder="decisão" />
          <Input value={rationale} onChange={(e) => setRationale(e.target.value)} placeholder="justificativa" />
        </div>
        <Button
          size="sm"
          disabled={!scope.trim() || !decision.trim() || !rationale.trim() || decide.isPending}
          onClick={() =>
            decide.mutate(
              { projectId, scope: scope.trim(), decision: decision.trim(), rationale: rationale.trim() },
              { onSuccess: () => { toast.success("Decisão registrada"); setScope(""); setDecision(""); setRationale(""); refresh(); }, onError: (e) => toast.error(e.message) },
            )
          }
        >
          Registrar
        </Button>
      </Block>

      <AsyncArea query={knowledge}>
        {(d: any) => (
          <div className="space-y-3">
            <Block
              title="Documentação viva"
              right={
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1"
                  disabled={refreshDocs.isPending}
                  onClick={() => refreshDocs.mutate({ projectId, refreshDocs: true }, { onSuccess: () => { toast.success("Documentação regenerada"); refresh(); } })}
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Regenerar
                </Button>
              }
            >
              <div className="text-xs"><DataView value={d.docs} /></div>
            </Block>
            <div className="grid gap-3 lg:grid-cols-2">
              <Block title="Decisões" right={<BookOpen className="h-4 w-4 text-muted-foreground" />}>
                <div className="text-xs"><DataView value={d.decisions} /></div>
              </Block>
              <Block title="Schema intelligence"><div className="text-xs"><DataView value={d.schema} /></div></Block>
              <Block title="Code intelligence"><div className="text-xs"><DataView value={d.code} /></div></Block>
              <Block title="Dependências"><div className="text-xs"><DataView value={d.dependencies} /></div></Block>
            </div>
            <RawDetails value={d} />
          </div>
        )}
      </AsyncArea>
    </Panel>
  );
}

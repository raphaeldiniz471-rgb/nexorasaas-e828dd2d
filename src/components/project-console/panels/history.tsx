/**
 * NEXORA — HISTÓRIA: comandos → execuções → versões → build → publicação.
 * Todos os dados vêm do estado persistido (nenhuma métrica fabricada).
 */
import { useState } from "react";
import { GitCompare, Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AsyncArea, Block, LoadingState, Metric, Panel, StatusPill, useRpcAction, useRpcQuery } from "../shared";
import { getProjectHistory, getVersionDiff } from "@/lib/project-ecosystem.functions";

type TimelineItem = {
  id: string;
  versionNumber: number;
  createdAt: string;
  prompt: string | null;
  command: { id: string; content: string; status: string; creditsUsed: number } | null;
  changeSet: { id: string; agent: string | null; skillId: string | null; files: unknown; summary: unknown } | null;
  isCurrent: boolean;
  isPublished: boolean;
};

type HistoryData = {
  timeline: TimelineItem[];
  builds: { id: string; build_version: number; status: string; file_count: number; created_at: string }[];
  published: { slug: string; is_published: boolean; updated_at: string } | null;
  publishedVersionNumber: number | null;
  publishedAt: string | null;
};

export default function HistoryPanel({ projectId }: { projectId: string }) {
  const q = useRpcQuery<HistoryData>(["console", projectId, "history"], getProjectHistory, { projectId });
  const diff = useRpcAction<{ projectId: string; fromVersionId: string; toVersionId: string }, any>(getVersionDiff);
  const [pair, setPair] = useState<[string | null, string | null]>([null, null]);

  return (
    <Panel
      title="História"
      description="Cada versão nasce de um comando real que alterou o projeto. Perguntas sem alteração não criam versão."
    >
      <AsyncArea query={q} isEmpty={(d) => !d.timeline.length} emptyLabel="Nenhuma versão registrada para este projeto.">
        {(d) => {
          const current = d.timeline.find((t) => t.isCurrent) ?? d.timeline[0];
          return (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <Metric label="Versão atual" value={current ? `v${current.versionNumber}` : "—"} />
                <Metric
                  label="Versão publicada"
                  value={d.publishedVersionNumber ? `v${d.publishedVersionNumber}` : d.published ? "não registrada" : "—"}
                  hint={d.published?.slug ? `/${d.published.slug}` : "sem publicação"}
                />
                <Metric label="Builds" value={d.builds.length} hint={d.builds[0] ? `última: ${d.builds[0].status}` : undefined} />
              </div>

              <Block
                title="Comparar versões"
                right={
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1"
                    disabled={!pair[0] || !pair[1] || diff.isPending}
                    onClick={() => diff.mutate({ projectId, fromVersionId: pair[0]!, toVersionId: pair[1]! })}
                  >
                    <GitCompare className="h-3.5 w-3.5" /> Ver diff
                  </Button>
                }
              >
                <p className="text-xs text-muted-foreground">
                  Selecione duas versões na linha do tempo (antes × depois).
                </p>
                {diff.isPending && <LoadingState label="Calculando diff real…" />}
                {diff.data && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2 text-xs">
                      <Badge variant="outline" className="border-emerald-500/30 text-emerald-400">+{diff.data.added}</Badge>
                      <Badge variant="outline" className="border-rose-500/30 text-rose-400">-{diff.data.removed}</Badge>
                      <span className="text-muted-foreground">
                        v{diff.data.from?.versionNumber} → v{diff.data.to?.versionNumber}
                      </span>
                    </div>
                    <pre className="max-h-80 overflow-auto rounded-md border border-border/50 bg-muted/10 p-2 text-[11px] leading-relaxed">
                      {(diff.data.lines ?? []).map((l: any, i: number) => (
                        <div
                          key={i}
                          className={
                            l.type === "add" ? "text-emerald-400" : l.type === "del" ? "text-rose-400" : "text-muted-foreground"
                          }
                        >
                          {l.type === "add" ? "+" : l.type === "del" ? "-" : " "} {l.text}
                        </div>
                      ))}
                      {diff.data.truncated && <div className="text-amber-400">… diff truncado para exibição</div>}
                    </pre>
                  </div>
                )}
              </Block>

              <Block title="Linha do tempo">
                <ol className="space-y-2">
                  {d.timeline.map((t) => {
                    const selected = pair.includes(t.id);
                    return (
                      <li
                        key={t.id}
                        className={`rounded-md border p-2.5 text-xs transition ${
                          selected ? "border-primary/50 bg-primary/5" : "border-border/50"
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">v{t.versionNumber}</span>
                          {t.isCurrent && <StatusPill status="pass" label="atual" />}
                          {t.isPublished && <StatusPill status="pass" label="publicada" />}
                          <span className="text-muted-foreground">{new Date(t.createdAt).toLocaleString()}</span>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="ml-auto h-7 px-2 text-[11px]"
                            onClick={() =>
                              setPair(([a, b]) => (a === t.id ? [b, null] : b === t.id ? [a, null] : a ? [a, t.id] : [t.id, b]))
                            }
                          >
                            {selected ? "remover" : "selecionar"}
                          </Button>
                        </div>
                        {(t.command?.content || t.prompt) && (
                          <p className="mt-1 line-clamp-2 text-muted-foreground">
                            comando: {t.command?.content ?? t.prompt}
                          </p>
                        )}
                        <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                          {t.changeSet?.agent && <span>agente: {t.changeSet.agent}</span>}
                          {t.changeSet?.skillId && <span>habilidade: {t.changeSet.skillId.slice(0, 8)}</span>}
                          {Array.isArray(t.changeSet?.files) && (
                            <span>{(t.changeSet!.files as unknown[]).length} arquivo(s)</span>
                          )}
                          {typeof t.command?.creditsUsed === "number" && <span>{t.command.creditsUsed} crédito(s)</span>}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </Block>

              <Block title="Publicação" right={<Rocket className="h-4 w-4 text-muted-foreground" />}>
                <div className="text-xs text-muted-foreground">
                  {d.published
                    ? `Site público em /${d.published.slug} · atualizado ${new Date(d.published.updated_at).toLocaleString()}`
                    : "Este projeto ainda não foi publicado."}
                </div>
              </Block>
            </div>
          );
        }}
      </AsyncArea>
    </Panel>
  );
}

/**
 * RENDER ENGINE — Modo DATA-FIRST.
 * Lê o SystemSpec persistido + registros e renderiza UI genérica orientada a dados.
 * NÃO recebe HTML pronto: monta tudo a partir das entidades, estados e fluxos.
 */
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  getActiveSystemSpec,
  transitionRecordState,
} from "@/lib/system-spec.functions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

import { supabase } from "@/integrations/supabase/client";

type Entity = { id: string; name: string; label: string | null; schema: { fields?: Array<{ name: string; type: string; label?: string }> } };
type Rec = { id: string; entity_name: string; data: Record<string, unknown>; state: string | null };
type Flow = { id: string; entity_name: string; from_state: string; to_state: string; trigger: string };

export function SystemRenderEngine({ projectId }: { projectId: string }) {
  const fetchSpec = useServerFn(getActiveSystemSpec);
  const fireTransition = useServerFn(transitionRecordState);
  const [bundle, setBundle] = useState<Awaited<ReturnType<typeof fetchSpec>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeEntity, setActiveEntity] = useState<string | null>(null);

  const reload = async () => {
    setLoading(true);
    try { setBundle(await fetchSpec({ data: { projectId } })); }
    finally { setLoading(false); }
  };

  useEffect(() => { void reload(); /* eslint-disable-next-line */ }, [projectId]);

  // SINCRONIZAÇÃO AUTOMÁTICA — recarrega quando Banco 4 muda
  useEffect(() => {
    const specId = bundle?.spec?.id as string | undefined;
    if (!specId) return;
    const channel = supabase
      .channel(`sys-${specId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "system_records", filter: `spec_id=eq.${specId}` }, () => { void reload(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "system_entities", filter: `spec_id=eq.${specId}` }, () => { void reload(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "system_flows", filter: `spec_id=eq.${specId}` }, () => { void reload(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "system_specs", filter: `project_id=eq.${projectId}` }, () => { void reload(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bundle?.spec?.id, projectId]);

  const entities = (bundle?.entities ?? []) as Entity[];
  const records = (bundle?.records ?? []) as Rec[];
  const flows = (bundle?.flows ?? []) as Flow[];
  const current = activeEntity ?? entities[0]?.name ?? null;
  const entity = entities.find((e) => e.name === current);
  const list = useMemo(() => records.filter((r) => r.entity_name === current), [records, current]);

  if (loading) return <div className="p-6 text-sm text-muted-foreground">Carregando sistema…</div>;
  if (!bundle) return (
    <div className="p-6 text-sm text-muted-foreground">
      Nenhum SystemSpec gerado ainda. Use o gerador no modo DATA-FIRST para criar o manifesto deste projeto.
    </div>
  );

  return (
    <div className="flex h-full">
      <aside className="w-56 border-r border-border/40 p-3 space-y-1">
        <div className="text-xs uppercase tracking-wide text-muted-foreground mb-2">
          {bundle.spec.system_type}
        </div>
        {entities.map((e) => (
          <button
            key={e.id}
            onClick={() => setActiveEntity(e.name)}
            className={`w-full text-left text-sm px-2 py-1.5 rounded ${current === e.name ? "bg-primary/10 text-primary" : "hover:bg-muted"}`}
          >
            {e.label ?? e.name}
            <span className="ml-2 text-xs text-muted-foreground">
              ({records.filter((r) => r.entity_name === e.name).length})
            </span>
          </button>
        ))}
      </aside>
      <main className="flex-1 p-4 overflow-auto">
        {!entity ? (
          <div className="text-sm text-muted-foreground">Selecione uma entidade.</div>
        ) : (
          <>
            <h2 className="text-lg font-semibold mb-3">{entity.label ?? entity.name}</h2>
            {list.length === 0 && (
              <div className="text-sm text-muted-foreground">Sem registros nesta entidade.</div>
            )}
            <div className="grid gap-2">
              {list.map((r) => {
                const allowed = flows.filter(
                  (f) => f.entity_name === entity.name && f.from_state === (r.state ?? ""),
                );
                const fields = entity.schema?.fields ?? [];
                return (
                  <Card key={r.id} className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-sm space-y-0.5">
                        {fields.slice(0, 4).map((f) => (
                          <div key={f.name}>
                            <span className="text-muted-foreground">{f.label ?? f.name}:</span>{" "}
                            <span>{formatValue(r.data?.[f.name])}</span>
                          </div>
                        ))}
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {r.state && <Badge variant="outline">{r.state}</Badge>}
                        <div className="flex flex-wrap gap-1 justify-end">
                          {allowed.map((f) => (
                            <Button key={f.id} size="sm" variant="secondary"
                              onClick={async () => {
                                await fireTransition({ data: { recordId: r.id, trigger: f.trigger } });
                                await reload();
                              }}>
                              {f.trigger} → {f.to_state}
                            </Button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function formatValue(v: unknown): string {
  if (v == null) return "—";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

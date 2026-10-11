import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Brain, User, SlidersHorizontal, MessageSquare, Lightbulb, Heart, Database, Settings2, Infinity as Inf } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { saveMemory } from "@/lib/assistant-workspace.functions";
import { CONFIG_KEY, MODULES, PERSONAL_FIELDS, LEARNING_FIELDS, parseConfig, type AssistantConfig } from "@/lib/assistant/memory-config";

const ICONS: Record<string, any> = { personality: SlidersHorizontal, communication: MessageSquare, reasoning: Lightbulb, empathy: Heart, autonomy: Settings2 };

function Card({ n, title, desc, tone, icon: Icon, example, children }: any) {
  return (
    <section className="rounded-2xl border bg-card/50 p-4 backdrop-blur" style={{ borderColor: `color-mix(in oklab, ${tone} 45%, transparent)`, boxShadow: `0 0 24px -12px ${tone}` }}>
      <header className="mb-3 flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-background" style={{ background: tone }}><Icon className="h-5 w-5" /></div>
        <div><h3 className="font-semibold" style={{ color: tone }}>{n}. {title}</h3><p className="text-xs text-muted-foreground">{desc}</p></div>
      </header>
      <div className="space-y-2">{children}</div>
      {example && <p className="mt-3 rounded-xl border border-border/60 bg-background/40 px-3 py-2 text-xs text-muted-foreground"><span style={{ color: tone }}>Exemplo:</span> “{example}”</p>}
    </section>
  );
}

export function MemoryConfigPanel({ row }: { row?: { id: string; value: string } }) {
  const qc = useQueryClient();
  const saveFn = useServerFn(saveMemory);
  const [cfg, setCfg] = useState<AssistantConfig>(() => parseConfig(row?.value));
  const [dirty, setDirty] = useState(false);
  useEffect(() => { setCfg(parseConfig(row?.value)); setDirty(false); }, [row?.value]);

  const save = useMutation({
    mutationFn: () => saveFn({ data: { key: CONFIG_KEY, value: JSON.stringify(cfg), category: "config", pinned: true } }),
    onSuccess: () => { setDirty(false); qc.invalidateQueries({ queryKey: ["assistant-memories"] }); toast.success("Configurações salvas na memória"); },
    onError: (e: any) => toast.error("Não consegui salvar.", { description: e?.message }),
  });
  const set = (fn: (c: AssistantConfig) => AssistantConfig) => { setCfg(fn); setDirty(true); };

  return (
    <div className="mb-8 space-y-4">
      <div className="rounded-2xl border border-primary/40 bg-card/50 p-5 text-center">
        <div className="mx-auto mb-2 grid h-14 w-14 place-items-center rounded-full bg-primary/15 text-primary"><Brain className="h-7 w-7" /></div>
        <h2 className="text-xl font-semibold">Memória do Assistente IA</h2>
        <p className="text-sm text-muted-foreground">Sua personalidade. Suas regras. Seu assistente. Tudo o que você configura aqui muda o jeito que ele pensa, conversa e age.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card n={1} title="Memória Pessoal" desc="O assistente lembra de você, do seu contexto e do que é importante." tone="var(--primary)" icon={User}
          example="Lembrar que você está criando uma loja virtual e prefere soluções mais práticas e rápidas.">
          {PERSONAL_FIELDS.map((f) => (
            <label key={f.id} className="block">
              <span className="text-sm font-medium">{f.label}</span>
              <Textarea rows={2} maxLength={600} placeholder={f.hint} value={cfg.personal[f.id] ?? ""}
                onChange={(e) => set((c) => ({ ...c, personal: { ...c.personal, [f.id]: e.target.value } }))} />
            </label>
          ))}
        </Card>

        {MODULES.map((m) => (
          <Card key={m.id} n={m.n} title={m.title} desc={m.desc} tone={m.tone} icon={ICONS[m.id]} example={m.example}>
            {m.settings.map((s) => {
              const cur = s.options.includes(cfg.settings[s.id]) ? cfg.settings[s.id] : s.options[0];
              return (
                <div key={s.id} className="rounded-xl bg-background/40 px-3 py-2">
                  <div className="text-sm font-medium">{s.label}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label={s.label}>
                    {s.options.map((o) => {
                      const on = o === cur;
                      return (
                        <button key={o} type="button" role="radio" aria-checked={on}
                          onClick={() => set((c) => ({ ...c, settings: { ...c.settings, [s.id]: o } }))}
                          className={`rounded-full border px-3 py-1 text-xs transition ${on ? "font-semibold text-background" : "border-border/60 text-muted-foreground hover:text-foreground"}`}
                          style={on ? { background: m.tone, borderColor: m.tone } : undefined}>{o}</button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </Card>
        ))}

        <Card n={6} title="Aprendizado Contínuo" desc="Quanto mais você usa, mais ele aprende e se adapta." tone="var(--chart-2)" icon={Database}
          example="Aprender que você prefere respostas mais objetivas em assuntos técnicos.">
          {LEARNING_FIELDS.map((f) => (
            <div key={f.id} className="flex items-center justify-between gap-3 rounded-xl bg-background/40 px-3 py-2">
              <div><div className="text-sm font-medium">{f.label}</div><div className="text-[11px] text-muted-foreground">{f.hint}</div></div>
              <Switch checked={cfg.learning[f.id] !== false} onCheckedChange={(v) => set((c) => ({ ...c, learning: { ...c.learning, [f.id]: v } }))} />
            </div>
          ))}
        </Card>
      </div>

      <div className="sticky bottom-3 z-10 flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card/90 px-4 py-3 backdrop-blur">
        <span className="flex items-center gap-2 text-xs text-muted-foreground"><Inf className="h-4 w-4 text-primary" /> {dirty ? "Alterações não salvas" : "Configurações salvas em sua memória"}</span>
        <Button size="sm" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>Salvar</Button>
      </div>
    </div>
  );
}

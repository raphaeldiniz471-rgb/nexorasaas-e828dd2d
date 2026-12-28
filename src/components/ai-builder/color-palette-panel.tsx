import { useState } from "react";
import { Check, LayoutGrid, Palette, Pipette, RotateCcw, ShieldCheck, SlidersHorizontal, Sparkles, Zap } from "lucide-react";
import { PALETTE_COMBOS, type CustomColors, type PaletteCombo } from "@/lib/color-palettes";

const DEFAULT: CustomColors = { principal: "#FFD700", secundaria: "#00B4FF", fundo: "#0B0B0F", texto: "#F5F5F5", links: "#8B5CF6" };
const ALL_ON = { principal: true, secundaria: true, fundo: true, texto: true, links: true };
const TARGETS: { k: keyof CustomColors; label: string; hint: string }[] = [
  { k: "principal", label: "Cor Principal", hint: "Botões e destaques" },
  { k: "secundaria", label: "Cor Secundária", hint: "Cards e seções" },
  { k: "fundo", label: "Cor de Fundo", hint: "Páginas e seções" },
  { k: "texto", label: "Cor do Texto", hint: "Títulos e parágrafos" },
  { k: "links", label: "Cor dos Links", hint: "Menus e interativos" },
];

type Props = {
  disabled?: boolean;
  onCombo: (c: PaletteCombo) => void;
  onCustom: (c: CustomColors, on: typeof ALL_ON) => void;
  onSkip: () => void;
};

export function ColorPalettePanel({ disabled, onCombo, onCustom, onSkip }: Props) {
  const [tab, setTab] = useState<"combo" | "custom">("combo");
  const [sel, setSel] = useState<string | null>(null);
  const [colors, setColors] = useState<CustomColors>(DEFAULT);
  const [on, setOn] = useState(ALL_ON);
  const combo = PALETTE_COMBOS.find((c) => c.id === sel) ?? null;
  const canApply = !disabled && (tab === "combo" ? !!combo : Object.values(on).some(Boolean));

  const apply = () => {
    if (!canApply) return;
    if (tab === "combo" && combo) onCombo(combo);
    else onCustom(colors, on);
  };

  return (
    <div className="mb-3 space-y-3 rounded-xl border border-primary/40 bg-card p-3 shadow-lg">
      <div className="flex items-start gap-2">
        <Palette className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div>
          <div className="text-sm font-bold tracking-wide text-foreground">
            ESCOLHA <span className="text-primary">AS CORES</span> QUE O SEU PROJETO VAI TER
          </div>
          <div className="text-[11px] text-muted-foreground">Escolha uma combinação pronta ou selecione suas próprias cores.</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-lg border border-border p-1">
        {([["combo", "Combinações Prontas", LayoutGrid], ["custom", "Personalizar", SlidersHorizontal]] as const).map(([id, label, Icon]) => (
          <button key={id} type="button" onClick={() => setTab(id)}
            className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] transition ${tab === id ? "border border-primary bg-primary/10 text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
            <Icon className="h-3.5 w-3.5" />{label}
          </button>
        ))}
      </div>

      {tab === "combo" ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PALETTE_COMBOS.map((c) => (
            <button key={c.id} type="button" onClick={() => setSel(c.id)} aria-pressed={sel === c.id}
              className={`relative rounded-lg border p-2 text-left transition ${sel === c.id ? "border-primary ring-2 ring-primary/40" : "border-border hover:border-primary/50"}`}>
              <div className="flex gap-1">
                {c.colors.map((h) => <span key={h} className="h-7 flex-1 rounded border border-border" style={{ background: h }} />)}
              </div>
              <div className="mt-1.5 text-[11px] font-medium text-foreground">{c.label}</div>
              <div className="text-[10px] text-muted-foreground">{c.hint}</div>
              {sel === c.id ? <Check className="absolute right-1.5 top-1.5 h-3.5 w-3.5 rounded-full bg-primary p-0.5 text-primary-foreground" /> : null}
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><Pipette className="h-3.5 w-3.5 text-primary" />Toque na cor para escolher. Desmarque o que não quer mudar.</div>
          {TARGETS.map((t) => (
            <div key={t.k} className="flex items-center gap-2 rounded-lg border border-border p-2">
              <input type="color" value={colors[t.k]} aria-label={t.label}
                onChange={(e) => setColors((p) => ({ ...p, [t.k]: e.target.value }))}
                className="h-8 w-8 shrink-0 cursor-pointer rounded border border-border bg-transparent" />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-medium text-foreground">{t.label}</div>
                <div className="text-[10px] text-muted-foreground">{t.hint} · {colors[t.k].toUpperCase()}</div>
              </div>
              <input type="checkbox" checked={on[t.k]} aria-label={`Aplicar ${t.label}`}
                onChange={(e) => setOn((p) => ({ ...p, [t.k]: e.target.checked }))} className="h-4 w-4 accent-primary" />
            </div>
          ))}
        </div>
      )}

      <button type="button" disabled={!canApply} onClick={apply}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-2 text-xs font-bold tracking-wide text-primary-foreground transition hover:opacity-90 disabled:opacity-40">
        <Sparkles className="h-4 w-4" />APLICAR CORES E CRIAR
      </button>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={disabled} onClick={() => { setSel(null); setColors(DEFAULT); setOn(ALL_ON); }}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-border py-1.5 text-[11px] text-foreground hover:bg-accent disabled:opacity-40">
          <RotateCcw className="h-3.5 w-3.5" />Restaurar padrão
        </button>
        <button type="button" disabled={disabled} onClick={onSkip}
          className="rounded-lg border border-border py-1.5 text-[11px] text-muted-foreground hover:bg-accent disabled:opacity-40">
          Você escolhe
        </button>
      </div>
      <div className="flex justify-around text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1"><Zap className="h-3 w-3 text-primary" />Rápido</span>
        <span className="flex items-center gap-1"><ShieldCheck className="h-3 w-3 text-primary" />Seguro</span>
        <span className="flex items-center gap-1"><Sparkles className="h-3 w-3 text-primary" />Personalizado</span>
      </div>
    </div>
  );
}

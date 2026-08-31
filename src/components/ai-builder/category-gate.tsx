/**
 * SELETOR DE CATEGORIA — gate obrigatório antes da geração DATA-FIRST.
 * Nenhuma geração de sistema acontece sem categoria definida.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useServerFn } from "@tanstack/react-start";
import { generateAndPersistSystem, SYSTEM_CATEGORIES, type SystemCategory } from "@/lib/system-spec.functions";

const CATS: Array<{ id: SystemCategory; title: string; desc: string }> = [
  { id: "application", title: "Aplicativo", desc: "Experiência funcional para operação e clientes" },
  { id: "web", title: "Web / Interfaces", desc: "Institucional, landing, blog, portfólio" },
  { id: "ecommerce", title: "E-commerce", desc: "Produtos, carrinho, checkout, pedidos" },
  { id: "saas", title: "SaaS", desc: "Login, módulos do nicho e operação completa" },
  { id: "dashboard", title: "Dashboard", desc: "BI ou painéis analíticos quando esse for o produto" },
  { id: "marketplace", title: "Marketplace", desc: "Múltiplos vendedores, transações" },
  { id: "internal", title: "Sistemas Internos", desc: "CRM, ERP, automações, gestão" },
];

export function CategoryGate({
  projectId,
  onDone,
}: { projectId: string; onDone: (r: { specId: string; systemType: string }) => void }) {
  const generate = useServerFn(generateAndPersistSystem);
  const [category, setCategory] = useState<SystemCategory | null>(null);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    if (!category || prompt.trim().length < 3) return;
    setBusy(true); setError(null);
    try {
      const r = await generate({ data: { projectId, prompt, category } });
      onDone({ specId: r.specId, systemType: r.systemType });
    } catch (e) {
      setError((e as Error).message || "Falha ao gerar sistema.");
    } finally { setBusy(false); }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Qual tipo de sistema você quer criar?</h2>
        <p className="text-sm text-muted-foreground">Categoria é obrigatória. A Nexora gera sistemas baseados em dados — não páginas.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {CATS.map((c) => (
          <Card
            key={c.id}
            onClick={() => setCategory(c.id)}
            className={`p-4 cursor-pointer transition ${category === c.id ? "ring-2 ring-primary" : "hover:bg-muted/40"}`}
          >
            <div className="font-medium">{c.title}</div>
            <div className="text-xs text-muted-foreground mt-1">{c.desc}</div>
          </Card>
        ))}
      </div>
      {category && (
        <div className="space-y-2">
          <label className="text-sm font-medium">Descreva o sistema dentro de “{CATS.find(c => c.id === category)?.title}”</label>
          <Textarea rows={4} value={prompt} onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ex.: loja de tênis com 3 categorias, cupons, checkout via Stripe…" />
          {error && <div className="text-xs text-destructive">{error}</div>}
          <Button onClick={run} disabled={busy || prompt.trim().length < 3}>
            {busy ? "Gerando sistema…" : "Gerar sistema"}
          </Button>
        </div>
      )}
    </div>
  );
}

export { SYSTEM_CATEGORIES };

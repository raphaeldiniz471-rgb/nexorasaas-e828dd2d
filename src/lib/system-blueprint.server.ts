/**
 * BLUEPRINT PLANNER (Application Builder V3) — etapa de análise + planejamento
 * que antecede a geração do SystemSpec. Garante que cada projeto seja único:
 * a IA primeiro entende o domínio e desenha a arquitetura antes de produzir o spec.
 */
import { aiGateway } from "@/lib/ai/gateway.server";

export type Blueprint = {
  summary: string;
  goal: string;
  audience: string;
  businessName: string;
  niche: string;
  modules: Array<{ name: string; purpose: string; entities: string[] }>;
  pages: Array<{ slug: string; title: string; type: string; module?: string }>;
  navigation: Array<{ label: string; route: string; group?: string }>;
  kpis: string[];
  charts: string[];
  integrations: string[];
  uxNotes: string;
};

const PLANNER_SYSTEM = `Você é o ARQUITETO da Nexora (Application Builder V3).
Antes de qualquer geração, você analisa o pedido e devolve um BLUEPRINT em JSON puro
(sem markdown, sem comentários). Cada projeto deve ser ÚNICO — não use templates fixos.
Devolva apenas:
{
  "summary": "...", "goal": "...", "audience": "...",
  "businessName": "...", "niche": "...",
  "modules": [{"name","purpose","entities":[]}],
  "pages": [{"slug","title","type","module"}],
  "navigation": [{"label","route","group"}],
  "kpis": ["..."], "charts": ["..."],
  "integrations": ["..."], "uxNotes": "..."
}
Regras:
- Pense no DOMÍNIO real (entidades, regras de negócio, fluxos), não em "Home/Sobre/Contato".
- Dashboard deve ter KPIs e gráficos coerentes com o nicho.
- Navegação agrupada por contexto quando fizer sentido.
- Nunca repita estrutura entre projetos diferentes.`;

function extractJson(text: string): string {
  const m = text.match(/```json\s*([\s\S]*?)```/i) || text.match(/```\s*([\s\S]*?)```/);
  return (m ? m[1] : text).trim();
}

export async function planBlueprint(
  prompt: string,
  userId: string,
  category?: string,
): Promise<Blueprint | null> {
  try {
    const res = await aiGateway.generate({
      userId,
      taskType: "complex",
      request: {
        system: PLANNER_SYSTEM,
        prompt: `CATEGORIA: ${category ?? "auto"}\n\nPROMPT:\n"""${prompt}"""\n\nDevolva apenas o JSON do Blueprint.`,
        temperature: 0.4,
      },
    });
    const parsed = JSON.parse(extractJson(res.text)) as Blueprint;
    if (!parsed || !Array.isArray(parsed.modules)) return null;
    return parsed;
  } catch (err) {
    console.warn("[blueprint] planner falhou, seguindo sem blueprint:", (err as Error).message);
    return null;
  }
}

export function blueprintToDirective(bp: Blueprint): string {
  return [
    "BLUEPRINT APROVADO — use exatamente esta arquitetura ao gerar o SystemSpec.",
    `Negócio: ${bp.businessName} | Nicho: ${bp.niche}`,
    `Objetivo: ${bp.goal}`,
    `Público: ${bp.audience}`,
    `Módulos: ${bp.modules.map((m) => `${m.name}(${m.entities.join(",")})`).join(" | ")}`,
    `Páginas: ${bp.pages.map((p) => `${p.slug}:${p.type}`).join(" | ")}`,
    `Navegação: ${bp.navigation.map((n) => n.label).join(" · ")}`,
    `KPIs: ${bp.kpis.join(" · ")}`,
    `Gráficos: ${bp.charts.join(" · ")}`,
    `UX: ${bp.uxNotes}`,
    "Mantenha modules/pages/navigation/components fiéis ao blueprint. Entidades reais do domínio.",
  ].join("\n");
}

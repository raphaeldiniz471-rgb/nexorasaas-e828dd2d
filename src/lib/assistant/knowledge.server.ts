/**
 * Knowledge Engine — base de conhecimento dinâmica (tabela assistant_knowledge).
 * Conhecimento crítico (Nexora: planos, créditos, AI Builder…) fica em banco,
 * administrável sem alterar o código do Assistente.
 */

export type KnowledgeDoc = {
  id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  source: string | null;
  version: number;
  updated_at: string;
};

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Pontua documentos por sobreposição de termos (busca local, sem custo de IA). */
export function rankDocs(docs: KnowledgeDoc[], query: string, limit = 4): KnowledgeDoc[] {
  const terms = norm(query).split(/[^a-z0-9]+/).filter((w) => w.length > 3);
  if (!terms.length) return docs.slice(0, limit);
  return docs
    .map((d) => {
      const hay = norm(`${d.title} ${d.tags.join(" ")} ${d.category} ${d.content}`);
      const score = terms.reduce((acc, t) => acc + (hay.includes(t) ? 1 : 0), 0);
      return { d, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.d);
}

export async function loadKnowledge(supabase: any, query: string): Promise<KnowledgeDoc[]> {
  const { data, error } = await supabase
    .from("assistant_knowledge")
    .select("id,title,content,category,tags,source,version,updated_at")
    .eq("status", "published")
    .limit(80);
  if (error || !data) return [];
  return rankDocs(data as KnowledgeDoc[], query);
}

export function formatKnowledgeBlock(docs: KnowledgeDoc[]): string {
  if (!docs.length) return "";
  return `BASE DE CONHECIMENTO NEXORA (fonte oficial interna — prefira isto a suposições):\n${docs
    .map((d) => `## ${d.title} (${d.category}, v${d.version})\n${d.content}`)
    .join("\n\n")}`;
}

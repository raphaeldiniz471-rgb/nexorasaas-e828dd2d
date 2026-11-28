/** Aplica a planta da IA (entidades, visões, análises, tabelas) só no `#nx-data` de um SaaS gerado (puro). Outro tipo → null. */
import type { Requirements } from "../structure";
import { semanticSchema, validateSemantic } from "./semantic-contract";

const DATA_RE = /(<script type="application\/json" id="nx-data">)([\s\S]*?)(<\/script>)/;

export function applySaasPlan(html: string, req: Requirements, tables?: Record<string, string> | null, semantic?: unknown, prompt = ""): string | null {
  const src = String(html ?? "");
  if (!/data-app="saas"/.test(src) || !req?.entities?.length) return null;
  const m = src.match(DATA_RE);
  if (!m) return null;
  let d: Record<string, unknown>;
  try { d = JSON.parse(m[2]); } catch { return null; }
  const contract = semantic === undefined ? null : semanticSchema.safeParse(semantic);
  if (contract && (!contract.success || validateSemantic(contract.data, req, prompt).length)) return null;
  const old = (Array.isArray(d.views) ? d.views : []) as Array<[string, string]>;
  const rest = old.filter((v) => !String(v?.[0]).startsWith("ent_"));
  const views = [...rest.slice(0, 1), ...req.entities.map((e) => [`ent_${e.slug}`, e.label]), ...rest.slice(1)];
  const next = { ...d, views, ent: req.entities, routes: req.routes, dash: req.dash ?? [], tables: tables && Object.keys(tables).length ? tables : d.tables ?? null, ...(contract?.success ? { semantic: contract.data } : {}) };
  delete (next as Record<string, unknown>).seeds; // dados de demonstração antigos nunca voltam
  const json = JSON.stringify(next).replace(/</g, "\\u003c");
  return src.replace(DATA_RE, (_a, o: string, _b, c: string) => o + json + c);
}

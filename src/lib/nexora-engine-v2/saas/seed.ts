/** Dados de demonstração do SaaS (puro, determinístico): 4 registros por cadastro, marcados `_seed` e com idade em dias (`_age`) — o navegador converte em data e o dono limpa com um clique. Nunca vai para o banco. */
import type { Entity, Field } from "../structure";

export type SeedRow = Record<string, string | number | boolean>;
const PEOPLE = ["Camila Nogueira", "Rafael Mendes", "Juliana Prado", "Bruno Carvalho", "Larissa Teixeira"];
const COMPANIES = ["Grupo Horizonte", "Vértice Soluções", "Aurora Serviços", "Prisma Tecnologia", "Norte Sul Ltda"];
const NOTES = ["Retorno combinado para a próxima semana.", "Cliente pediu proposta detalhada.", "Acompanhar pagamento.", "Prioridade alta neste mês."];
const AGES = [20, 11, 4, 1];
const MONEY = [480, 1250, 890, 2150];
const NUM = [3, 8, 5, 12];

const off = (en: Entity) => [...en.slug].reduce((a, c) => a + c.charCodeAt(0), 0) % 4;

function value(f: Field, i: number, en: Entity): string | number | null {
  const l = f.label.toLowerCase();
  const d = (days: number) => new Date(Date.UTC(2026, 0, 1) + days * 864e5).toISOString().slice(0, 10);
  switch (f.type) {
    case "money": return MONEY[(i + off(en)) % 4] + off(en) * 35;
    case "number": return NUM[i % 4];
    case "email": return PEOPLE[i % 5].toLowerCase().split(" ")[0] + "@exemplo.com";
    case "phone": return `(11) 9${8100 + i * 137}-${4200 + i * 311}`;
    case "date": return d(i * 9 + 3);
    case "datetime": return new Date(Date.UTC(2026, 0, 5 + i * 6, 13 + i)).toISOString().slice(0, 16);
    case "status": return f.options?.length ? f.options[i % f.options.length] : null;
    case "longtext": return NOTES[i % 4];
    case "calc": return null;
    default:
      if (/empresa|raz[aã]o|companhia|fornecedor|organiza/.test(l)) return COMPANIES[i % 5];
      if (/nome|paciente|cliente|respons|contato|aluno|m[eé]dic|profission|titular|lead/.test(l)) return PEOPLE[i % 5];
      return `${en.singular} · ${COMPANIES[(i + off(en)) % 5]}`;
  }
}

export function generateSaasSeeds(entities: Entity[], n = 4): Record<string, SeedRow[]> {
  const out: Record<string, SeedRow[]> = {};
  for (const en of entities ?? []) {
    out[en.slug] = Array.from({ length: n }, (_, i) => {
      const o: SeedRow = { _seed: true, _age: AGES[i % 4] };
      for (const f of en.fields) { const v = value(f, i, en); if (v !== null) o[f.name] = v; }
      for (const f of en.fields) if (f.type === "calc" && f.expr) {
        try { const v = Number(new Function("o", "return " + f.expr)(o)); if (Number.isFinite(v)) o[f.name] = Math.round(v * 100) / 100; } catch { /* fórmula inválida fica vazia */ }
      }
      return o;
    });
  }
  return out;
}

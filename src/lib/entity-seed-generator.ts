/**
 * Entity Seed Generator — determinístico.
 *
 * Popula automaticamente registros sintéticos para QUALQUER entidade do
 * SystemSpec quando a IA não devolve `seed.records`. A geração é semeada
 * por (projectId + entity) para que o mesmo projeto reproduza sempre o
 * mesmo dataset.
 *
 * Retorno: rows prontas para `system_records.insert(...)`.
 */

export type SeedField = {
  name: string;
  type: "string" | "text" | "number" | "boolean" | "date" | "image" | "url" | "json" | "ref";
  ref?: string;
  required?: boolean;
  label?: string;
};

export type SeedEntity = {
  name: string;
  label?: string;
  fields: SeedField[];
};

export type SeedStateMachine = Array<{ entity: string; machine: Array<{ name: string; initial?: boolean; terminal?: boolean }> }>;

export type SeedRow = {
  spec_id: string;
  user_id: string;
  entity_name: string;
  data: Record<string, unknown>;
  state: string | null;
  order_index: number;
};

// ── RNG determinístico ─────────────────────────────────────────
function hash(s: string) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T,>(r: () => number, arr: readonly T[]): T => arr[Math.floor(r() * arr.length)] as T;
const rint = (r: () => number, a: number, b: number) => Math.floor(r() * (b - a + 1)) + a;
const round2 = (n: number) => Math.round(n * 100) / 100;

// ── Vocabulários ──────────────────────────────────────────────
const FIRST = ["Ana","Bruno","Carla","Diego","Eduarda","Felipe","Gabriela","Henrique","Isabela","João","Karina","Lucas","Mariana","Nicolas","Otávio","Paula","Rafael","Sofia","Thiago","Valentina","Rodrigo","Beatriz","Camila","Daniel","Elisa","Fernando","Giovanna","Igor","Juliana","Larissa","Marcos","Natália","Pedro","Renata","Vinícius","Yasmin"];
const LAST = ["Silva","Souza","Oliveira","Pereira","Costa","Almeida","Ferreira","Rodrigues","Lima","Gomes","Ribeiro","Carvalho","Martins","Araújo","Barbosa","Cardoso","Melo","Nunes","Sales","Moreira"];
const CITIES = ["São Paulo/SP","Rio de Janeiro/RJ","Belo Horizonte/MG","Curitiba/PR","Porto Alegre/RS","Salvador/BA","Recife/PE","Fortaleza/CE","Brasília/DF","Florianópolis/SC"];
const STREETS = ["Rua das Palmeiras","Av. Paulista","Rua XV de Novembro","Av. Brasil","Rua das Flores","Av. Atlântica","Alameda Santos","Rua Sete de Setembro"];
const PET_NAMES = ["Thor","Luna","Mel","Bento","Nina","Bob","Amora","Max","Cacau","Zeus","Bella","Simba","Frida","Toby","Nick"];
const PET_SPECIES = ["Cachorro","Gato","Coelho","Ave","Peixe"];
const PET_BREEDS = ["SRD","Poodle","Golden Retriever","Bulldog Francês","Shih Tzu","Persa","Siamês","Labrador","Pinscher","Yorkshire"];

const NICHE_KEYWORDS: Record<string, RegExp> = {
  academia: /academia|gym|fitness|crossfit|musculação|personal|treino/i,
  odonto: /odonto|dent(al|ista)|dentária|ortodont/i,
  medico: /clínica médica|médic[oa]|consultório|saúde|hospital|paciente/i,
  pediatria: /pediatr/i,
  psicologia: /psicolog|terapia|psiquiatr/i,
  petshop: /pet\s*shop|pet-?shop|veterin|animal|tutor|banho e tosa/i,
  restaurante: /restaurante|delivery|cardápio|prato|garçom|mesa|comida|lanchonete|pizzaria|hamburgueria/i,
  crm: /crm|lead|funil|prospect|vendas/i,
  erp: /erp|estoque|fornecedor|almoxarifado|nota fiscal/i,
  imobiliaria: /imobiliár|imóve|aluguel|corretor/i,
  ecommerce: /e-?commerce|loja|carrinho|checkout|produto/i,
  saas: /saas|assinatura|plano|subscription/i,
  barbearia: /barbearia|barbeir|corte de cabelo/i,
  salao: /salão|estét|beleza|manicure|cabelei/i,
  escola: /escola|curso|aluno|matrícula|professor/i,
};

function detectContext(prompt: string, entityName: string): string {
  const combo = `${prompt} ${entityName}`;
  for (const [k, re] of Object.entries(NICHE_KEYWORDS)) if (re.test(combo)) return k;
  return "generic";
}

// pools por nicho: descrição, preço-base
const POOLS: Record<string, { items?: string[]; services?: string[]; plans?: Array<{ name: string; price: number }> }> = {
  academia: {
    services: ["Treino A - Peito e Tríceps","Treino B - Costas e Bíceps","Treino C - Pernas","Avaliação Física","Consultoria Nutricional","Aula de Spinning","Aula de Yoga","Aula de Crossfit","Personal 1h"],
    plans: [{name:"Mensal Fit",price:129.9},{name:"Trimestral",price:329.9},{name:"Semestral",price:599.9},{name:"Anual Premium",price:999.9},{name:"Day Use",price:39.9}],
  },
  odonto: { services: ["Limpeza e Profilaxia","Clareamento a Laser","Manutenção Ortodôntica","Extração","Restauração","Tratamento de Canal","Implante Unitário","Prótese Total","Avaliação Inicial","Aparelho Móvel"] },
  medico: { services: ["Consulta Clínico Geral","Cardiologia","Dermatologia","Ginecologia","Ortopedia","Retorno","Hemograma Completo","Eletrocardiograma","Ultrassom","Endoscopia"] },
  pediatria: { services: ["Consulta Pediátrica","Puericultura","Vacinação","Retorno","Emergência 24h","Avaliação de Crescimento"] },
  psicologia: { services: ["Sessão Individual","Terapia de Casal","Avaliação Psicológica","Orientação Familiar","Sessão Online"] },
  petshop: {
    items: ["Ração Golden 15kg","Ração Premier 10kg","Petisco Bassar","Coleira Antipulgas","Brinquedo Kong","Shampoo Sanol","Areia Higiênica 4kg","Aquário 30L","Casinha M","Comedouro Duplo"],
    services: ["Banho","Tosa Higiênica","Tosa Completa","Consulta Veterinária","Vacina V10","Vacina Antirrábica","Vermífugo","Hospedagem Diária","Adestramento"],
  },
  restaurante: { items: ["Picanha na Brasa","Filé à Parmegiana","Salmão Grelhado","Risoto de Camarão","Pizza Margherita","Hambúrguer Artesanal","Salada Caesar","Espaguete à Bolonhesa","Tiramisu","Pudim de Leite","Suco de Laranja","Refrigerante 350ml"] },
  crm: { items: ["Site institucional","Consultoria estratégica","Implantação CRM","Treinamento equipe","Auditoria mensal","Contrato anual"] },
  erp: { items: ["Notebook Dell Inspiron 15","Mouse Logitech M170","Teclado Mecânico Redragon","Monitor LG 24\"","Impressora HP LaserJet","Cabo HDMI 2m","Cadeira Ergonômica DT3","Mesa Ajustável 120cm","SSD Kingston 480GB","Webcam Full HD"] },
  imobiliaria: { items: ["Apto 2Q Centro","Casa 3Q Jardins","Cobertura Duplex Beira-Mar","Sala Comercial 40m²","Terreno 300m²","Sítio 2ha","Kitnet Mobiliada","Loft Industrial"] },
  ecommerce: { items: ["Camiseta Básica","Tênis Runner","Mochila Urbana","Fone Bluetooth","Relógio Digital","Óculos de Sol","Jaqueta Corta-vento","Bermuda Sport"] },
  saas: { plans: [{name:"Free",price:0},{name:"Starter",price:49},{name:"Pro",price:149},{name:"Business",price:349},{name:"Enterprise",price:899}] },
  barbearia: { services: ["Corte Masculino","Barba Terapia","Corte + Barba","Pigmentação","Sobrancelha","Platinado"] },
  salao: { services: ["Corte Feminino","Escova","Coloração","Hidratação","Manicure","Pedicure","Design de Sobrancelha","Depilação"] },
  escola: { items: ["Matrícula Fundamental I","Matrícula Fundamental II","Matrícula Ensino Médio","Curso de Inglês","Curso de Robótica","Reforço Escolar"] },
  generic: { items: ["Item A","Item B","Item C","Item D","Item E","Item F","Item G","Item H"] },
};

const IMAGES: Record<string, string[]> = {
  petshop: ["https://images.unsplash.com/photo-1517849845537-4d257902454a","https://images.unsplash.com/photo-1552053831-71594a27632d","https://images.unsplash.com/photo-1543852786-1cf6624b9987"],
  restaurante: ["https://images.unsplash.com/photo-1546069901-ba9599a7e63c","https://images.unsplash.com/photo-1565958011703-44f9829ba187","https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445"],
  ecommerce: ["https://images.unsplash.com/photo-1523275335684-37898b6baf30","https://images.unsplash.com/photo-1542291026-7eec264c27ff"],
  generic: ["https://images.unsplash.com/photo-1497215728101-856f4ea42174","https://images.unsplash.com/photo-1441986300917-64674bd600d8"],
};

// ── Heurísticas por nome de campo ─────────────────────────────
type FieldKind =
  | "person" | "first_name" | "last_name" | "email" | "phone" | "cpf" | "cnpj"
  | "address" | "city" | "zip" | "birthdate" | "money" | "qty" | "percent"
  | "status" | "title" | "description" | "note" | "image" | "url"
  | "date" | "datetime" | "pet_name" | "species" | "breed" | "plan_name"
  | "product_name" | "service_name" | "category" | "ref" | "boolean_flag" | "generic";

function fieldKind(f: SeedField, entity: string, niche: string): FieldKind {
  const n = f.name.toLowerCase();
  if (f.type === "ref" || /_id$|_ref$|Id$/.test(f.name)) return "ref";
  if (f.type === "boolean") return "boolean_flag";
  if (f.type === "image" || /image|photo|avatar|foto/.test(n)) return "image";
  if (f.type === "url" || /url|link|website/.test(n)) return "url";
  if (f.type === "date" || /birth|nascimento|dob/.test(n)) return "birthdate";
  if (/datetime|_at$|hora|horario/.test(n)) return "datetime";
  if (f.type === "date") return "date";
  if (/first.?name|primeiro.?nome/.test(n)) return "first_name";
  if (/last.?name|sobrenome/.test(n)) return "last_name";
  if (/full.?name|nome.?completo|^name$|^nome$|paciente|aluno|cliente|tutor|lead|contact|responsavel|professor|medico|dentista|owner|customer/.test(n)) return niche === "petshop" && /pet/.test(entity) ? "pet_name" : "person";
  if (/email|e[-_]?mail/.test(n)) return "email";
  if (/phone|telefone|whats|celular|mobile/.test(n)) return "phone";
  if (/cpf/.test(n)) return "cpf";
  if (/cnpj/.test(n)) return "cnpj";
  if (/city|cidade/.test(n)) return "city";
  if (/zip|cep/.test(n)) return "zip";
  if (/address|endereco|rua|logradouro/.test(n)) return "address";
  if (/price|valor|amount|total|preco|receita|fatura|salario|salary|cost|custo/.test(n)) return "money";
  if (/qty|quantidade|estoque|stock|count|itens|items/.test(n)) return "qty";
  if (/percent|percentual|desconto|discount|taxa/.test(n)) return "percent";
  if (/status|situacao|estado|state/.test(n)) return "status";
  if (/title|titulo/.test(n)) return "title";
  if (/description|descricao|resumo|summary|about|sobre/.test(n)) return "description";
  if (/note|observ|anot/.test(n)) return "note";
  if (/plan|plano/.test(n) && /saas|plan/.test(entity + niche)) return "plan_name";
  if (/pet|animal/.test(n)) return "pet_name";
  if (/species|especie/.test(n)) return "species";
  if (/breed|raca/.test(n)) return "breed";
  if (/category|categoria|tipo|type/.test(n)) return "category";
  if (/product|produto|item/.test(n)) return "product_name";
  if (/service|servico|procedimento|tratamento|exame/.test(n)) return "service_name";
  return "generic";
}

// ── Detecta “kind” da entidade para escolher pool ─────────────
type EntityKind = "person" | "pet" | "product" | "service" | "plan" | "payment" | "order" | "appointment" | "lead" | "session" | "generic";
function entityKind(entity: string): EntityKind {
  const n = entity.toLowerCase();
  if (/alun|paciente|cliente|tutor|lead|contact|user|usuari|prof(essor)?|medic|dentista|especialist|colaborad|funcionari/.test(n) && !/pet/.test(n)) return /lead/.test(n) ? "lead" : "person";
  if (/pet|animal/.test(n)) return "pet";
  if (/produto|product|item|estoque|inventor/.test(n)) return "product";
  if (/servico|service|procedimento|tratamento|treino|exame|aula/.test(n)) return "service";
  if (/plano|plan|subscription|assinatura/.test(n)) return "plan";
  if (/pagament|payment|fatura|invoice|cobrança|receita|financeir/.test(n)) return "payment";
  if (/pedido|order|compra|venda/.test(n)) return "order";
  if (/consulta|appointment|agendament|reserva|sessao|session|hora[rá]rio/.test(n)) return "appointment";
  return "generic";
}

function daysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
function dateTimeFromNow(days: number, hour: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

// gera um nome de pessoa determinístico
function personName(r: () => number) { return `${pick(r, FIRST)} ${pick(r, LAST)}`; }
function slugify(s: string) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, ""); }

function pickStatusForEntity(r: () => number, kind: EntityKind, machine?: Array<{ name: string }>): string {
  if (machine && machine.length) return pick(r, machine.map((m) => m.name));
  const pools: Record<EntityKind, string[]> = {
    person: ["Ativo","Inativo","Ativo","Ativo"],
    pet: ["Ativo","Ativo","Em observação"],
    product: ["Em estoque","Em estoque","Baixo estoque","Esgotado"],
    service: ["Ativo","Ativo","Pausado"],
    plan: ["Ativo","Ativo","Descontinuado"],
    payment: ["Pago","Pago","Pendente","Atrasado","Cancelado"],
    order: ["Pendente","Preparando","Pronto","Entregue","Entregue","Cancelado"],
    appointment: ["Agendado","Confirmado","Realizado","Realizado","Cancelado","Faltou"],
    lead: ["Novo","Contatado","Qualificado","Proposta","Ganho","Perdido"],
    session: ["Ativa","Encerrada"],
    generic: ["Ativo","Inativo"],
  };
  return pick(r, pools[kind]);
}

// ── Núcleo ────────────────────────────────────────────────────
export function synthesizeSeedRows(input: {
  specId: string;
  userId: string;
  projectId: string;
  prompt: string;
  entities: SeedEntity[];
  states: SeedStateMachine;
  existingByEntity: Set<string>;
}): SeedRow[] {
  const rows: SeedRow[] = [];
  const generatedIds = new Map<string, string[]>(); // entity → synthetic id list para refs

  // ordena entidades: gerar não-refs primeiro (para satisfazer refs depois)
  const ordered = [...input.entities].sort((a, b) => {
    const ar = a.fields.some((f) => f.type === "ref") ? 1 : 0;
    const br = b.fields.some((f) => f.type === "ref") ? 1 : 0;
    return ar - br;
  });

  for (const entity of ordered) {
    if (input.existingByEntity.has(entity.name)) continue;
    const niche = detectContext(input.prompt, entity.name);
    const kind = entityKind(entity.name);
    const machine = input.states.find((s) => s.entity === entity.name)?.machine;
    const initialState = machine?.find((m) => m.initial)?.name ?? machine?.[0]?.name ?? null;

    const count = kind === "plan" ? 5 : kind === "service" ? 8 : kind === "product" ? 10 : kind === "payment" || kind === "order" ? 12 : kind === "appointment" ? 10 : kind === "lead" ? 10 : kind === "pet" ? 8 : 10;

    const baseSeed = hash(`${input.projectId}::${entity.name}`);
    const idList: string[] = [];

    for (let i = 0; i < count; i++) {
      const r = mulberry32(baseSeed + i * 977);
      const row: Record<string, unknown> = {};
      let statusOnRow: string | null = null;

      // pré-escolhe pool para product/service/plan
      const pool = POOLS[niche] ?? POOLS.generic;
      const poolItem = kind === "plan" && pool.plans ? pool.plans[i % pool.plans.length]
                    : kind === "product" && pool.items ? pool.items[i % pool.items.length]
                    : kind === "service" && pool.services ? pool.services[i % pool.services.length]
                    : null;

      for (const f of entity.fields) {
        const fk = fieldKind(f, entity.name, niche);
        switch (fk) {
          case "person": row[f.name] = personName(r); break;
          case "first_name": row[f.name] = pick(r, FIRST); break;
          case "last_name": row[f.name] = pick(r, LAST); break;
          case "pet_name": row[f.name] = pick(r, PET_NAMES); break;
          case "species": row[f.name] = pick(r, PET_SPECIES); break;
          case "breed": row[f.name] = pick(r, PET_BREEDS); break;
          case "email": {
            const nameStr = String(row["name"] ?? row["nome"] ?? row["full_name"] ?? personName(r));
            row[f.name] = `${slugify(nameStr)}${rint(r, 1, 99)}@exemplo.com.br`; break;
          }
          case "phone": row[f.name] = `(${rint(r, 11, 99)}) 9${rint(r, 1000, 9999)}-${rint(r, 1000, 9999)}`; break;
          case "cpf": row[f.name] = `${rint(r, 100, 999)}.${rint(r, 100, 999)}.${rint(r, 100, 999)}-${rint(r, 10, 99)}`; break;
          case "cnpj": row[f.name] = `${rint(r, 10, 99)}.${rint(r, 100, 999)}.${rint(r, 100, 999)}/0001-${rint(r, 10, 99)}`; break;
          case "city": row[f.name] = pick(r, CITIES); break;
          case "zip": row[f.name] = `${rint(r, 10000, 99999)}-${rint(r, 100, 999)}`; break;
          case "address": row[f.name] = `${pick(r, STREETS)}, ${rint(r, 10, 3000)}`; break;
          case "birthdate": row[f.name] = daysFromNow(-rint(r, 365 * 18, 365 * 70)); break;
          case "money": {
            const base = poolItem && typeof poolItem === "object" ? poolItem.price
                        : kind === "payment" ? rint(r, 80, 1500)
                        : kind === "plan" ? [49, 99, 149, 249, 499][i % 5]
                        : kind === "product" ? rint(r, 30, 900)
                        : kind === "service" ? rint(r, 60, 400)
                        : rint(r, 50, 800);
            row[f.name] = round2(base + r() * 15);
            break;
          }
          case "qty": row[f.name] = rint(r, 1, kind === "product" ? 200 : 12); break;
          case "percent": row[f.name] = rint(r, 5, 60); break;
          case "status": statusOnRow = pickStatusForEntity(r, kind, machine); row[f.name] = statusOnRow; break;
          case "title": row[f.name] = poolItem ? (typeof poolItem === "string" ? poolItem : poolItem.name) : `${entity.label ?? entity.name} #${i + 1}`; break;
          case "plan_name": row[f.name] = poolItem && typeof poolItem === "object" ? poolItem.name : pick(r, ["Free","Starter","Pro","Business"]); break;
          case "product_name": row[f.name] = poolItem ? String(poolItem) : `Produto ${i + 1}`; break;
          case "service_name": row[f.name] = poolItem ? String(poolItem) : `Serviço ${i + 1}`; break;
          case "description": row[f.name] = poolItem ? `Detalhes de ${typeof poolItem === "string" ? poolItem : poolItem.name}.` : `Registro coerente com o contexto do projeto (${entity.name}).`; break;
          case "note": row[f.name] = pick(r, ["Retorno agendado","Prioridade alta","Pagamento parcial","Cliente VIP","Aguardando confirmação","Sem observações"]); break;
          case "category": row[f.name] = pick(r, ["Padrão","Premium","Promoção","Novo","Recorrente"]); break;
          case "image": row[f.name] = pick(r, IMAGES[niche] ?? IMAGES.generic); break;
          case "url": row[f.name] = `https://exemplo.com.br/${slugify(entity.name)}/${i + 1}`; break;
          case "date": {
            const offset = /due|venc|expir|prazo/.test(f.name) ? rint(r, -10, 30)
                        : /paid|realiz|entreg/.test(f.name) ? -rint(r, 0, 30)
                        : rint(r, -45, 45);
            row[f.name] = daysFromNow(offset); break;
          }
          case "datetime": {
            const offset = rint(r, -14, 21);
            row[f.name] = dateTimeFromNow(offset, rint(r, 8, 19)); break;
          }
          case "boolean_flag": row[f.name] = r() > 0.35; break;
          case "ref": {
            const refEntity = f.ref ?? "";
            const pool2 = generatedIds.get(refEntity);
            row[f.name] = pool2 && pool2.length ? pool2[Math.floor(r() * pool2.length)] : null;
            break;
          }
          default: {
            // generic: usa poolItem quando existir, senão texto curto
            if (poolItem) row[f.name] = typeof poolItem === "string" ? poolItem : poolItem.name;
            else row[f.name] = `${entity.label ?? entity.name} ${i + 1}`;
          }
        }
      }

      // id sintético — usado como alvo para refs de outras entidades
      const syntheticId = `${entity.name}-${(baseSeed + i).toString(36)}`;
      idList.push(syntheticId);
      if (!("id" in row)) row.id = syntheticId;

      // status/state — se a máquina existe e a entidade não expôs campo "status"
      if (!statusOnRow && machine && machine.length) {
        statusOnRow = pickStatusForEntity(r, kind, machine);
      }

      rows.push({
        spec_id: input.specId,
        user_id: input.userId,
        entity_name: entity.name,
        data: row,
        state: statusOnRow ?? initialState,
        order_index: i,
      });
    }
    generatedIds.set(entity.name, idList);
  }

  return rows;
}

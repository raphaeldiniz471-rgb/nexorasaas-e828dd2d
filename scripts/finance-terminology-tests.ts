/**
 * NEXORA — ADAPTIVE FINANCIAL TERMINOLOGY: testes de generalização e isolamento.
 * Executar: bunx tsx scripts/finance-terminology-tests.ts  (ou bun run)
 */
import {
  buildTerminologyProfile,
  buildTerminologyLabels,
  pluralizeTransactions,
  assertSemanticIsolation,
} from "../src/lib/financial-terminology.server";

let pass = 0;
let fail = 0;
function check(name: string, cond: boolean, extra?: unknown) {
  if (cond) {
    pass++;
    console.log(`PASS  ${name}`);
  } else {
    fail++;
    console.error(`FAIL  ${name}`, extra ?? "");
  }
}

const header = (a: string, b: string) => `Data | Descrição | Valor | Tipo | Forma de pagamento | Saldo\n01/03/2026 | MERCADO SP | 120,00 | ${a}\n02/03/2026 | SALARIO | 5000,00 | ${b}\n03/03/2026 | PADARIA | 20,00 | ${a}`;

const fixtures = [
  { id: "A", text: header("Débito", "Crédito") + "\nTotal de Créditos\nTotal de Débitos\nSaldo Final", expense: "Débitos", income: "Créditos" },
  { id: "B", text: header("Saída", "Entrada") + "\nEntradas\nSaídas\nSaldo do Período", expense: "Saídas", income: "Entradas" },
  { id: "C", text: header("Despesa", "Receita") + "\nReceitas do mês\nDespesas do mês\nSaldo", expense: "Despesas", income: "Receitas" },
  { id: "D", text: header("Pagamento", "Recebimento") + "\nPagamentos efetuados\nRecebimentos\nSaldo Disponível", expense: "Pagamentos", income: "Recebimentos" },
  { id: "E", text: header("Compra", "Depósito") + "\nCompras no período\nDepósitos\nSaldo Atual", expense: "Compras", income: "Depósitos" },
];

for (const f of fixtures) {
  const p = buildTerminologyProfile([{ pageNumber: 1, text: f.text }]);
  const L = buildTerminologyLabels(p);
  check(`[${f.id}] expense term = ${f.expense}`, p.expense.term === f.expense, p.expense.term);
  check(`[${f.id}] income term = ${f.income}`, p.income.term === f.income, p.income.term);
  check(`[${f.id}] labels usam o termo do documento`, L.expenseTotal.includes(f.expense) && L.incomeTotal.includes(f.income), L);
  check(`[${f.id}] provenance registrada`, p.expense.source_page === 1 && !!p.expense.source_text, p.expense);
  check(
    `[${f.id}] confiança suficiente para adaptar`,
    ["HIGH", "MEDIUM"].includes(p.expense.confidence) && ["HIGH", "MEDIUM"].includes(p.income.confidence) && p.expense.adaptive && p.income.adaptive,
    [p.expense.confidence, p.income.confidence],
  );
  check(`[${f.id}] perfil adaptativo`, p.adaptive === true);
}

// Fallback neutro (anti-hallucination)
const neutralProfile = buildTerminologyProfile([{ pageNumber: 1, text: "documento sem vocabulário financeiro reconhecível" }]);
const neutralLabels = buildTerminologyLabels(neutralProfile);
check("fallback neutro income", neutralLabels.incomeTotal === "Total de Entradas", neutralLabels.incomeTotal);
check("fallback neutro expense", neutralLabels.expenseTotal === "Total de Saídas", neutralLabels.expenseTotal);
check("fallback marcado como não-adaptativo", neutralProfile.adaptive === false && neutralProfile.confidence === "NONE");
check("fallback não inventa provenance", neutralProfile.income.source_text === null && neutralProfile.income.source_page === null);

// Evidência fraca (1 ocorrência solta) não redefine vocabulário
const weak = buildTerminologyProfile([{ pageNumber: 1, text: "houve um débito no caixa" }]);
check("evidência fraca -> termo neutro", weak.expense.adaptive === false && weak.expense.term === "Saídas", weak.expense);

// Cabeçalho de tabela tem prioridade sobre contexto
const headerPriority = buildTerminologyProfile([
  { pageNumber: 1, text: "Data | Descrição | Valor | Crédito | Débito | Saldo" },
  { pageNumber: 2, text: "resumo de gastos\nresumo de gastos\nresumo de gastos" },
]);
check("cabeçalho prevalece com termo literal", headerPriority.expense.term === "Débito", headerPriority.expense.term);
check("provenance aponta a página do cabeçalho", headerPriority.expense.source_page === 1);

// Pluralização adaptativa
const lanc = buildTerminologyProfile([{ pageNumber: 1, text: "Lançamentos do período\nLançamentos\nLançamentos" }]);
check("plural 1", pluralizeTransactions(lanc, 1) === "1 lançamento", pluralizeTransactions(lanc, 1));
check("plural 2", pluralizeTransactions(lanc, 2) === "2 lançamentos", pluralizeTransactions(lanc, 2));
check("plural neutro 1", pluralizeTransactions(neutralProfile, 1) === "1 transação");

// ISOLAMENTO SEMÂNTICO — labels mudam, dados canônicos não.
const canonical = [
  { amount_cents: 12000, direction: "debit", flow_type: "PURCHASE", category: "Alimentação", merchant: "MERCADO SP", balance: 500 },
  { amount_cents: 500000, direction: "credit", flow_type: "INCOME", category: "Renda", merchant: null, balance: 5500 },
];
const afterTerminology = canonical.map((t) => ({ ...t })); // camada só produz labels
const iso = assertSemanticIsolation(canonical, afterTerminology);
check("isolamento semântico preservado", iso.valid, iso.violations);

const tampered = canonical.map((t, i) => (i === 0 ? { ...t, category: "Débitos" } : t));
const isoBad = assertSemanticIsolation(canonical, tampered);
check("violação detectada quando categoria muda", !isoBad.valid && isoBad.violations.includes("CATEGORY_MUTATED@0"), isoBad.violations);

// Consistência global: um único perfil alimenta todas as telas
const globalP = buildTerminologyProfile([{ pageNumber: 1, text: fixtures[0]!.text }]);
const G = buildTerminologyLabels(globalP);
check(
  "consistência global de termos",
  G.distributionTitle.includes("Débitos") && G.recurringTitle.includes("Débitos") && G.emptyDistribution.includes("débitos"),
  G,
);

console.log(`\nTERMINOLOGY TESTS: ${pass} PASS / ${fail} FAIL`);
if (fail > 0) process.exit(1);

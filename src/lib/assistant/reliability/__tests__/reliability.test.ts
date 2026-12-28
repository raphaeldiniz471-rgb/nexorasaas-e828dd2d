import { describe, expect, it } from "vitest";
import { analyzeMessage, resolveTemporal } from "../semantic";
import { resolveIntent } from "../context";
import { extractAnswerNumbers, runResponseGuard } from "../response-guard";
import { aggregate } from "../evidence.server";
import { solveMath, sourceMatchesQuestion } from "../../native-brain.server";

const NOW = new Date("2026-09-19T03:00:00.000Z"); // 19/09 no fuso de São Paulo

describe("analisador semântico", () => {
  it("entende intenção de gasto e não só palavras", () => {
    const a = analyzeMessage("Tem como me mostrar onde estou gastando demais?", NOW);
    expect(a.primaryIntent).toBe("finance_analysis");
    expect(a.requiredData).toContain("finance_transactions");
  });

  it("resolve período do mês passado com a data oficial", () => {
    const r = resolveTemporal("quanto gastei mês passado", NOW)!;
    expect(r.start).toBe("2026-08-01");
    expect(r.end).toBe("2026-08-31");
  });

  it("detecta referência pendente", () => {
    const a = analyzeMessage("Quanto eu gastei com isso mês passado?", NOW);
    expect(a.references).toContain("isso");
  });
});

describe("cálculo determinístico", () => {
  it("entende a forma natural usada pelo usuário e respeita precedência", () => {
    expect(solveMath("437 divido por 10 + 3")).toBe("**46,7**");
    expect(solveMath("437 dividido por 10 + 3")).toBe("**46,7**");
    expect(solveMath("dividir 437 por 10 + 3")).toBe("**46,7**");
  });
});

describe("contexto da conversa", () => {
  it("resolve 'isso' usando o assunto anterior", () => {
    const r = resolveIntent(
      "Quanto eu gastei com isso mês passado?",
      [{ role: "user", text: "Estou revisando meus gastos com alimentação" }],
      NOW,
    );
    expect(r.categories).toEqual(["alimentacao"]);
    expect(r.ambiguity).toBeNull();
    expect(r.temporal?.start).toBe("2026-08-01");
  });

  it("pede o mínimo quando a referência não tem antecedente", () => {
    const r = resolveIntent("Quanto eu gastei com isso?", [], NOW);
    expect(r.ambiguity?.kind).toBe("unresolved_reference");
  });

  it("herda a intenção em follow-up curto", () => {
    const r = resolveIntent("e no mês passado?", [{ role: "user", text: "quanto gastei esse mês?" }], NOW);
    expect(r.intent).toBe("finance_spend_query");
    expect(r.temporal?.label).toBe("mês passado");
  });

  it("não troca uma nova matéria pelo assunto financeiro anterior", () => {
    const r = resolveIntent("Quem pintou Guernica?", [{ role: "user", text: "quanto gastei esse mês?" }], NOW);
    expect(r.intent).toBe("general");
    expect(r.inherited).toEqual([]);
  });
});

describe("agregação determinística", () => {
  it("soma saídas e entradas sem inventar valores", () => {
    const rows = [
      { amount: 100.5, direction: "outflow", categorySlug: "alimentacao", categoryName: "Alimentação" },
      { amount: 49.5, direction: "outflow", categorySlug: "transporte", categoryName: "Transporte" },
      { amount: 1000, direction: "inflow", categorySlug: null, categoryName: "Sem categoria" },
    ];
    const agg = aggregate(rows, []);
    expect(agg.outflow).toBe(150);
    expect(agg.inflow).toBe(1000);
    expect(agg.net).toBe(850);
    expect(aggregate(rows, ["alimentacao"]).outflow).toBe(100.5);
  });
});

describe("RESPONSE_GUARD", () => {
  const resolved = resolveIntent("quanto gastei esse mês?", [], NOW);
  const facts = [
    { key: "finance.outflow", label: "Saídas", value: "R$ 150,00", numbers: [150], tier: 1 as const, source: "financial_transactions" },
  ];

  it("extrai números afirmados na resposta", () => {
    expect(extractAnswerNumbers("Você gastou R$ 1.234,56 neste mês")).toContain(1234.56);
  });

  it("bloqueia número sem evidência", () => {
    const v = runResponseGuard({
      answer: "Você gastou R$ 4.820,00 neste mês.",
      resolved,
      facts,
      hasAnyData: true,
      userNumbers: [],
      executedActions: [],
    });
    expect(v.ok).toBe(false);
    expect(v.issues.map((i) => i.code)).toContain("unverified_number");
  });

  it("aprova resposta com número verificado", () => {
    const v = runResponseGuard({
      answer: "Você gastou R$ 150,00 neste mês.",
      resolved,
      facts,
      hasAnyData: true,
      userNumbers: [],
      executedActions: [],
    });
    expect(v.ok).toBe(true);
  });

  it("bloqueia afirmação de ação não confirmada", () => {
    const v = runResponseGuard({
      answer: "Pronto, foi feito: agendei para amanhã.",
      resolved,
      facts,
      hasAnyData: true,
      userNumbers: [],
      executedActions: [],
    });
    expect(v.issues.map((i) => i.code)).toContain("unconfirmed_action");
  });

  it("bloqueia contradição quando nega dados existentes", () => {
    const v = runResponseGuard({
      answer: "Ainda não encontrei dados suficientes na sua conta.",
      resolved,
      facts,
      hasAnyData: true,
      userNumbers: [],
      executedActions: [],
    });
    expect(v.issues.map((i) => i.code)).toContain("contradiction_no_data");
  });

  it("bloqueia resposta longa sem relação com a pergunta atual", () => {
    const general = resolveIntent("Como funciona a fotossíntese?", [], NOW);
    const v = runResponseGuard({
      answer: "Lista de Estados por área territorial. Esta lista apresenta países soberanos e exclui subdivisões nacionais, águas marítimas, zonas econômicas exclusivas e reivindicações territoriais internacionais.",
      resolved: general,
      facts: [],
      hasAnyData: false,
      userNumbers: [],
      executedActions: [],
    });
    expect(v.issues.map((i) => i.code)).toContain("irrelevant_answer");
  });

  it("permite números corretos em matérias gerais", () => {
    const general = resolveIntent("Em que ano começou a Revolução Francesa?", [], NOW);
    const v = runResponseGuard({
      answer: "A Revolução Francesa começou em 1789.",
      resolved: general,
      facts: [],
      hasAnyData: false,
      userNumbers: [],
      executedActions: [],
    });
    expect(v.ok).toBe(true);
  });

  it("não bloqueia traduções por ausência de repetição literal", () => {
    const general = resolveIntent("Traduza 'knowledge is power' para português", [], NOW);
    const v = runResponseGuard({
      answer: "Conhecimento é poder.",
      resolved: general,
      facts: [],
      hasAnyData: false,
      userNumbers: [],
      executedActions: [],
    });
    expect(v.ok).toBe(true);
  });
});

describe("fontes de conhecimento geral", () => {
  it("aceita fonte relacionada e rejeita troca de matéria", () => {
    expect(sourceMatchesQuestion("Como funciona a fotossíntese?", "Fotossíntese é o processo usado pelas plantas")).toBe(true);
    expect(sourceMatchesQuestion("Como funciona a fotossíntese?", "Lista de Estados por área territorial")).toBe(false);
    expect(sourceMatchesQuestion("Como funciona a fotossíntese?", "Terrário")).toBe(false);
  });
});

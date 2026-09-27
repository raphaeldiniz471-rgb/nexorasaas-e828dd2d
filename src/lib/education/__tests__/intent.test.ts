import { describe, expect, it } from "vitest";
import { resolve } from "../intent/resolver";
import { extractEntities, parseAvailability } from "../intent/entities";
import { absorb, applyExplicitStudyContext, missingSlots } from "../intent/slots";
import { PREPARE } from "../intent/lexicon";

const now = new Date("2026-09-26T12:00:00Z");

describe("Educational Intent Engine", () => {
  it.each([
    "Quero treinar para o Enem.", "Quero começar a estudar pro Enem.", "Preciso me preparar para o Enem.",
    "Quero passar no Enem.", "Me ajuda a estudar para a prova do Enem?", "bora estudar pro enem", "tô querendo me preparar pro ENEM",
  ])("'%s' → preparação ENEM", (m) => {
    const r = resolve(m, {}, now);
    expect(PREPARE.has(r.primary!)).toBe(true);
    expect(r.entities.target?.key).toBe("enem");
    expect(["execute", "use_context", "ask"]).toContain(r.decision);
  });

  it("concurso arbitrário vira entidade", () => {
    const e = extractEntities("Quero estudar para o concurso de Técnico Administrativo da prefeitura de Juazeiro.");
    expect(e.target?.category).toBe("concurso");
    expect(e.target?.label).toContain("Técnico Administrativo");
    expect(resolve("Quero estudar para Guarda Municipal").primary).toBe("PREPARE_FOR_CONTEST");
  });

  it("Medicina + 2h/dia estruturados", () => {
    const e = extractEntities("Quero passar em Medicina pelo ENEM e tenho umas duas horas por dia.");
    expect(e.target?.key).toBe("enem"); expect(e.course).toBe("Medicina"); expect(e.goal).toBe("Ingresso na faculdade"); expect(e.minutesPerDay).toBe(120);
  });

  it("disponibilidade livre semana + sábado", () => {
    const a = parseAvailability("tenho 2 horas por dia durante a semana, mas sabado consigo estudar umas 4 horas");
    expect(a).toMatchObject({ weekday: 120, saturday: 240 });
    expect(extractEntities("Tenho duas horas por dia durante a semana, mas sábado consigo estudar umas quatro.").availability).toMatchObject({ weekday: 120, saturday: 240 });
  });

  it("multi-intenção em ordem", () => {
    const r = resolve("Quero estudar matemática para o ENEM e depois fazer um simulado.", {}, now);
    const list = r.intents.map((i) => i.intent);
    expect(list).toContain("CREATE_SIMULATION");
    expect(list.indexOf("CREATE_SIMULATION")).toBeGreaterThan(list.findIndex((i) => PREPARE.has(i)));
  });

  it.each([
    ["continua", "CONTINUE_STUDY"], ["onde paramos?", "CONTINUE_STUDY"], ["Não entendi", "SIMPLIFY_EXPLANATION"], ["explica mais simples", "SIMPLIFY_EXPLANATION"],
    ["como estou indo?", "SHOW_PROGRESS"], ["o que eu devo estudar?", "WHAT_TO_STUDY"], ["Quero revisar matemática.", "REVIEW_TOPIC"],
    ["Quero fazer um simulado.", "CREATE_SIMULATION"], ["está muito fácil", "CHANGE_DIFFICULTY"], ["quero questões mais difíceis", "CHANGE_DIFFICULTY"],
    ["Me indica um vídeo sobre função quadrática", "SEARCH_VIDEO"], ["Me ajuda.", "HELP"], ["Tenho muita dificuldade em matemática.", "IDENTIFY_DIFFICULTY"],
    ["quero focar em física", "CHANGE_SUBJECT"], ["Crie uma apostila de matemática para o ENEM", "CREATE_APOSTILA"],
  ])("'%s' → %s", (m, intent) => {
    expect(resolve(m, { hasJourney: true }, now).primary).toBe(intent);
  });

  it("apostila é delegada ao sistema de documentos existente", () => {
    expect(resolve("Crie uma apostila de matemática para o ENEM", {}, now).decision).toBe("delegate");
  });

  it("perguntas comuns não são sequestradas", () => {
    for (const m of ["quanto é 437 dividido por 10", "qual a capital da França?", "bom dia", "me conta uma piada"]) expect(resolve(m, {}, now).decision).toBe("ignore");
  });

  it("resposta curta preenche slot pendente e não repete perguntas", () => {
    const r = resolve("umas 2 horas", { pendingSlot: "time" }, now);
    expect(r.decision).toBe("slot_answer");
    const base = { target_key: "enem", target_label: "ENEM", category: "enem", goal: "Ingresso na faculdade", experience: "Pouco", declared_level: "Não sei" };
    const { profile } = absorb(base, "umas 2 horas", r.entities, "time", now);
    expect(profile.minutes_per_day).toBe(120);
    expect(missingSlots(profile)).toEqual(["first_subject", "hard_part"]);
    expect(missingSlots({ ...profile, preferences: { first_subject: "Matemática", hard_part: "frações" } })).toEqual([]);
  });

  it("dificuldade com parte específica", () => {
    expect(extractEntities("estou com dificuldade em geometria de matemática").difficulty?.part).toBe("geometria");
    expect(extractEntities("Tenho muita dificuldade em matemática.").difficulty?.subject).toBe("Matemática");
  });
  it("reconhece contexto explícito e não repete a pergunta de matéria", () => {
    const e = extractEntities("Quero estudar química, especialmente estequiometria, para aprender a resolver exercícios.");
    const p = applyExplicitStudyContext({ target_key: "enem", target_label: "ENEM", category: "enem" }, e);
    expect(p.preferences?.first_subject).toBe("Química");
    expect(p.preferences?.hard_part).toBe("estequiometria");
    expect(missingSlots(p)).toEqual([]);
  });
});

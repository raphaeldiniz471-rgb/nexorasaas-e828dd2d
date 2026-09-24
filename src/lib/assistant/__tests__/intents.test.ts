import { describe, expect, it } from "vitest";
import { detectIntent, extractTopic } from "../intents.server";
import { CAPABILITY_LEVEL, levelAllows } from "../levels";
import { createAssistantPdf } from "../pdf.server";
import { createMindMapPdfDocument, parseMindMap, validateMindMapDoc, type MindMapDoc } from "../mindmap-pdf.server";
import { validateWorkflowDef } from "../workflow.server";

describe("detecção de intenções", () => {
  const cases: [string, string][] = [
    ["me ensine equações do segundo grau", "ensinar"],
    ["crie exercícios de química orgânica", "criar_exercicios"],
    ["corrija minhas respostas da lista", "corrigir_exercicios"],
    ["resuma esse texto para mim", "resumir"],
    ["traduza isso para o inglês", "traduzir"],
    ["escreva um e-mail para o cliente", "escrever_texto"],
    ["melhore a gramática desse parágrafo", "revisar_texto"],
    ["me dê ideias de nomes para a marca", "gerar_ideias"],
    ["crie um roteiro de vídeo de 1 minuto", "criar_roteiro"],
    ["monte um curso de fotografia", "criar_curso"],
    ["crie uma avaliação com gabarito", "criar_avaliacao"],
    ["faça uma apostila de história do Brasil", "criar_apostila"],
    ["quero vídeos sobre fotossíntese", "buscar_videos"],
  ];

  for (const [message, intent] of cases) {
    it(`reconhece "${message}"`, () => {
      expect(detectIntent(message)?.intent).toBe(intent);
    });
  }

  it("ignora conversa comum", () => {
    expect(detectIntent("bom dia, tudo bem?")).toBeNull();
    expect(detectIntent("quais são minhas tarefas de hoje?")).toBeNull();
  });

  it("extrai o tema sem os verbos de comando", () => {
    expect(extractTopic("me ensine fotossíntese")).toBe("fotossíntese");
    expect(extractTopic("resuma o capítulo 3?")).toBe("capítulo 3");
  });
});

describe("níveis por capacidade", () => {
  it("bloqueia curso, avaliação e apostila no nível Simples", () => {
    for (const capability of ["course", "assessment", "workbook_pdf", "study_plan"] as const) {
      expect(CAPABILITY_LEVEL[capability]).toBe("medium");
      expect(levelAllows("simple", capability)).toBe(false);
      expect(levelAllows("medium", capability)).toBe(true);
    }
  });

  it("reserva workflows, agente autônomo e IAs externas ao Plus", () => {
    for (const capability of ["workflow", "autonomous_agent", "external_orchestration", "complex_automation"] as const) {
      expect(levelAllows("medium", capability)).toBe(false);
      expect(levelAllows("plus", capability)).toBe(true);
    }
  });

  it("libera ensinar, exercícios e correção no Simples", () => {
    for (const capability of ["teach", "exercise_basic", "grade_exercise", "translate", "summarize"] as const) {
      expect(levelAllows("simple", capability)).toBe(true);
    }
  });
});

describe("PDF real", () => {
  it("gera PDF válido com acentuação e várias páginas", () => {
    const content = Array.from({ length: 200 }, (_, i) => `Linha ${i + 1}: ação, coração e visão.`).join("\n");
    const base64 = createAssistantPdf("Apostila de Português", content);
    const decoded = atob(base64);
    expect(decoded.startsWith("%PDF-1.4")).toBe(true);
    expect(decoded).toContain("/Type /Page");
    expect(decoded).toContain("WinAnsiEncoding");
    expect(decoded.match(/\/Type \/Page[^s]/g)!.length).toBeGreaterThan(1);
    expect(decoded.trimEnd().endsWith("%%EOF")).toBe(true);
  });

  it("gera apostila completa sem cortar capítulos longos", () => {
    const doc: MindMapDoc = {
      title: "Descobrimento do Brasil",
      topics: Array.from({ length: 10 }, (_, index) => ({
        title: `Capítulo ${index + 1}`,
        summary: `Este capítulo explica o contexto histórico do descobrimento do Brasil e relaciona acontecimentos, protagonistas e consequências. ${"A explicação preserva a sequência histórica, apresenta diferentes perspectivas e conecta causas aos efeitos observados ao longo do período, incluindo evidências, interpretações e transformações sociais importantes para o estudo. ".repeat(8)}`,
        points: Array.from({ length: 8 }, (_, point) => `Ponto ${point + 1}: ${"explicação detalhada sobre uma dimensão essencial do processo histórico, suas causas, relações, sujeitos e consequências para a compreensão completa do tema. ".repeat(3)}`),
      })),
      questions: Array.from({ length: 10 }, (_, index) => ({
        question: `Como o aspecto ${index + 1} ajuda a compreender o processo histórico?`,
        answer: `O aspecto ${index + 1} conecta contexto, acontecimentos e consequências conforme explicado no capítulo correspondente.`,
      })),
    };
    expect(validateMindMapDoc(doc).ok).toBe(true);
    const result = createMindMapPdfDocument(doc);
    const decoded = atob(result.base64);
    expect(result.pageCount).toBeGreaterThan(12);
    expect(decoded).toMatch(/\(.*continua/);
    expect(decoded).toContain("Gabarito comentado");
    expect(decoded.trimEnd().endsWith("%%EOF")).toBe(true);
  });

  it("rejeita apostila curta antes de criar o arquivo", () => {
    const raw = JSON.stringify({
      title: "Descobrimento do Brasil",
      topics: [{ title: "Resumo", summary: "Texto curto", points: ["Pouco conteúdo"] }],
      questions: [{ question: "O que ocorreu?", answer: "Um processo histórico." }],
    });
    expect(parseMindMap(raw, "Descobrimento do Brasil")).toBeNull();
  });
});

describe("validação de workflow", () => {
  it("aceita workflow com dependências válidas", () => {
    const result = validateWorkflowDef({
      steps: [
        { id: "a", kind: "generate", prompt: "pesquisar" },
        { id: "b", kind: "pdf", title: "Relatório", prompt: "{{a}}", dependsOn: ["a"] },
      ],
    });
    expect(result.ok).toBe(true);
  });

  it("recusa etapas inválidas", () => {
    expect(validateWorkflowDef({ steps: [] }).ok).toBe(false);
    expect(validateWorkflowDef({ steps: [{ id: "a", kind: "nope" }] }).ok).toBe(false);
    expect(validateWorkflowDef({ steps: [{ id: "a", kind: "generate" }] }).ok).toBe(false);
    expect(
      validateWorkflowDef({ steps: [{ id: "a", kind: "task", title: "x", dependsOn: ["z"] }] }).ok,
    ).toBe(false);
  });
});

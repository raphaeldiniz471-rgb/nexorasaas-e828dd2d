/**
 * Nexora Document Creation System — Document Model (fonte principal).
 * O PDF é apenas uma representação final deste modelo.
 */
export type DocLevel = "fundamental" | "medio" | "avancado";

export type DocKind =
  | "apostila" | "guia" | "livro" | "documento" | "revisao" | "resumo" | "manual" | "enem" | "concurso"
  | "lista" | "prova" | "simulado" | "relatorio";

export type CompositionProfile = "didatico" | "editorial" | "referencia" | "analitico" | "avaliacao";

export type DocSpec = {
  kind: DocKind;
  topic: string;
  title: string;
  audience: string;
  level: DocLevel;
  depth: "padrao" | "completo";
  wantsMindMap: boolean;
  wantsExercises: boolean;
  wantsImages: boolean;
  targetChapters: number;
  /** Disciplina inferida (história, biologia, matemática…) — guia imagens e capa. */
  subject?: string;
  /** Páginas pedidas explicitamente ("40 páginas"). */
  targetPages?: number | null;
  wantsCharts?: boolean;
  composition: CompositionProfile;
  /** Material criado a partir de uma aula do sistema de Aulas. */
  sourceLesson?: { lessonId: string; journeyId: string; title: string } | null;
};

export type Reference = { id: string; title: string; url: string; source: string };
export type Exercise = {
  id: string;
  type: "objetiva" | "discursiva" | "vf" | "associacao" | "interpretacao";
  prompt: string;
  options?: string[];
  answer: string;
  chapterId: string;
};
export type Visual =
  | { kind: "timeline"; title: string; items: { label: string; text: string }[] }
  | { kind: "table"; title: string; headers: string[]; rows: string[][] }
  | { kind: "highlight"; title: string; text: string }
  | { kind: "flow"; title: string; steps: string[] };
export type ImageAsset = {
  id: string; url: string; title: string; source: string; license?: string; description?: string;
  author?: string; accessedAt?: string; caption?: string;
  /** Função editorial: por que a imagem está no material. */
  role?: "compreender" | "contextualizar" | "representar" | "demonstrar";
  origin?: "wikimedia_commons" | "wikipedia" | "nexora";
  width?: number; height?: number;
};
export type MindNode = { label: string; children?: MindNode[] };

export type Section = { heading: string; body: string; example?: string; curiosity?: string };
export type Chapter = {
  id: string;
  title: string;
  objective: string;
  outline: string[];
  intro: string;
  sections: Section[];
  summary: string;
  visuals: Visual[];
  images: ImageAsset[];
  referenceIds: string[];
  status: "planned" | "written" | "approved";
  fingerprint?: string;
  sourceKeys?: string[];
  generation?: { provider: "gemini" | "native"; reviewed: boolean };
};

export type DocumentModel = {
  metadata: {
    title: string;
    subtitle: string;
    objective: string;
    audience: string;
    level: DocLevel;
    createdAt: string;
  };
  spec: DocSpec;
  chapters: Chapter[];
  mindMap: MindNode | null;
  exercises: Exercise[];
  references: Reference[];
  conclusion: string;
  editorial?: { definition: string; qualityCriteria: string[]; organization: string; provider: "gemini" | "native" | "mixed"; model?: string };
};

export type JobState =
  | "QUEUED" | "PLANNING" | "RESEARCHING" | "CREATING" | "VISUALIZING"
  | "LAYOUT" | "RENDERING" | "AUDITING" | "CORRECTING" | "COMPLETED" | "FAILED";

export const PIPELINE: JobState[] = [
  "PLANNING", "RESEARCHING", "CREATING", "VISUALIZING", "LAYOUT", "RENDERING", "AUDITING", "COMPLETED",
];

/** Impressão digital estável (FNV-1a) para regenerar só o que mudou. */
export function fingerprint(value: unknown): string {
  const s = JSON.stringify(value);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16);
}

export function chapterFingerprint(c: Chapter): string {
  return fingerprint({ t: c.title, o: c.outline, s: c.sections, i: c.intro, m: c.summary, v: c.visuals, im: c.images.map((x) => x.url) });
}

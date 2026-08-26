/**
 * NEXORA — STRUCTURAL + SEMANTIC FINGERPRINT & RECOMPOSE.
 *
 * A assinatura de um projeto agora tem DUAS camadas:
 *  - estrutural: abertura, composição, ritmo, variantes, nº de seções;
 *  - semântica (prefixo `sem:`): promessa, tópicos, CTA, tipo de argumento.
 *
 * Quando a assinatura combinada se aproxima demais de projetos anteriores
 * (do próprio usuário OU do mesmo nicho globalmente), a composição é
 * RECOMPOSTA de verdade — arquitetura, narrativa, quantidade de seções,
 * abertura e estratégia de CTA —, nunca só trocando palavras.
 * Nada travado por pedido explícito do usuário é alterado.
 */
import { candidatesFor, chooseVariant } from "./component-variants";
import { combinedSimilarity, maxCombinedSimilarity, tagSemantic } from "./semantic-fingerprint";
import type {
  CreativeDirection,
  ExperienceArchitecture,
  OpeningKind,
  PromptInterpretation,
  StructuralFingerprint,
} from "./types";

function fnv(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function seededInt(seed: string, max: number): number {
  if (max <= 0) return 0;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % max;
}

export function computeFingerprint(
  direction: CreativeDirection,
  architecture: ExperienceArchitecture,
  semanticTokens?: string[],
): StructuralFingerprint {
  const tokens = [
    `open:${architecture.opening}`,
    `nav:${architecture.navigation}`,
    `comp:${direction.composition}`,
    `rhythm:${direction.rhythm}`,
    `hier:${direction.hierarchy}`,
    `cards:${architecture.cardsAllowed}`,
    `mode:${direction.colors.mode}`,
    `count:${architecture.sectionCount}`,
    `cta:${direction.ctaStrategy.strategy}`,
    `order:${architecture.sections.map((s) => s.kind).join(">")}`,
    ...architecture.sections.map((s) => `${s.kind}:${s.variant}`),
    ...tagSemantic(semanticTokens ?? []),
  ];
  const signature = tokens.join("|");
  return { hash: fnv(signature), signature, tokens };
}

/** Anexa (ou substitui) a camada semântica de um fingerprint já calculado. */
export function withSemanticTokens(
  fp: StructuralFingerprint,
  semanticTokens: string[],
): StructuralFingerprint {
  const structural = fp.tokens.filter((t) => !t.startsWith("sem:"));
  const tokens = [...structural, ...tagSemantic(semanticTokens)];
  const signature = tokens.join("|");
  return { hash: fnv(signature), signature, tokens };
}

/** Similaridade combinada (estrutura + semântica de copy). */
export function similarity(a: StructuralFingerprint, b: { tokens: string[] }): number {
  return combinedSimilarity(a, b);
}

export type PriorFingerprint = { tokens: string[]; hash?: string; scope?: "user" | "global" };

export function maxSimilarity(fp: StructuralFingerprint, priors: PriorFingerprint[]): number {
  return maxCombinedSimilarity(fp, priors ?? []);
}

const OPENING_POOL: OpeningKind[] = [
  "hero",
  "statement",
  "manifesto",
  "editorial",
  "product",
  "demo",
  "gallery",
  "image",
  "immersive",
  "navigation",
  "interface",
  "commercial",
];

const COMPOSITIONS: CreativeDirection["composition"][] = [
  "centered",
  "asymmetric",
  "editorial",
  "grid",
  "stacked",
  "immersive",
];

const RHYTHMS: CreativeDirection["rhythm"][] = ["staccato", "steady", "flowing", "cinematic"];

const CTA_INTENSITY: CreativeDirection["ctaStrategy"]["intensity"][] = ["soft", "balanced", "aggressive"];

function familyFor(kind: string): Parameters<typeof candidatesFor>[0] {
  return (
    kind === "gallery"
      ? "gallery"
      : kind === "proof"
        ? "testimonials"
        : kind === "pricing"
          ? "pricing"
          : kind === "faq"
            ? "faq"
            : kind === "conversion" || kind === "scheduling" || kind === "contact"
              ? "cta"
              : kind === "offer" || kind === "catalog"
                ? "features"
                : "content"
  ) as Parameters<typeof candidatesFor>[0];
}

/** Alvos travados por pedido explícito do usuário — jamais recompostos. */
function lockedTargets(intent: PromptInterpretation): Set<string> {
  const locked = new Set<string>();
  for (const c of intent.constraints ?? []) locked.add(c.target.toLowerCase());
  if (intent.openingHint) locked.add("opening");
  if (intent.cta?.label) locked.add("cta");
  if ((intent.structureHints ?? []).length) locked.add("structure");
  return locked;
}

export type RecomposeResult = {
  architecture: ExperienceArchitecture;
  direction: CreativeDirection;
  changes: string[];
};

/**
 * RECOMPOSIÇÃO REAL — muda arquitetura, narrativa e conversão, não palavras.
 * A pressão cresce com a tentativa: 1 = variantes+ordem, 2 = +abertura/composição,
 * 3 = +quantidade de seções e estratégia de CTA.
 */
export function recompose(
  intent: PromptInterpretation,
  direction: CreativeDirection,
  architecture: ExperienceArchitecture,
  attempt: number,
  seed: string,
): RecomposeResult {
  const salt = `${seed}#recompose${attempt}`;
  const locked = lockedTargets(intent);
  const changes: string[] = [];

  // 1) Variantes e assimetria por seção.
  let sections = architecture.sections.map((s, i) => {
    const pool = candidatesFor(familyFor(s.kind), intent, direction).filter((v) => v !== s.variant);
    return {
      ...s,
      variant: pool.length ? chooseVariant(familyFor(s.kind), pool, `${salt}:${s.kind}:${i}`) : s.variant,
      asymmetric: !s.asymmetric,
    };
  });
  changes.push("variantes de seção");

  // 2) Nova ordem narrativa (não é rotação fixa: reordena por seed preservando
  //    abertura no topo e fechamento no fim quando existirem).
  if (!locked.has("structure")) {
    const opening = sections.filter((s) => s.emphasis === "high" && s.kind !== "conversion").slice(0, 1);
    const closing = sections.filter((s) => s.kind === "conversion" || s.kind === "contact");
    const middle = sections.filter((s) => !opening.includes(s) && !closing.includes(s));
    const shuffled = middle
      .map((s, i) => ({ s, k: seededInt(`${salt}:order:${s.kind}:${i}`, 1024) }))
      .sort((a, b) => a.k - b.k)
      .map((x) => x.s);
    sections = [...opening, ...shuffled, ...closing];
    changes.push("ordem narrativa");
  }

  let nextDirection = direction;
  let opening = architecture.opening;

  // 3) Pressão média: muda abertura e composição visual.
  if (attempt >= 2) {
    if (!locked.has("opening")) {
      const pool = OPENING_POOL.filter((o) => o !== architecture.opening);
      opening = pool[seededInt(`${salt}:opening`, pool.length)]!;
      changes.push(`abertura → ${opening}`);
    }
    const compPool = COMPOSITIONS.filter((c) => c !== direction.composition);
    const rhythmPool = RHYTHMS.filter((r) => r !== direction.rhythm);
    nextDirection = {
      ...nextDirection,
      composition: compPool[seededInt(`${salt}:comp`, compPool.length)]!,
      rhythm: rhythmPool[seededInt(`${salt}:rhythm`, rhythmPool.length)]!,
    };
    changes.push("composição e ritmo");
  }

  // 4) Pressão alta: muda a QUANTIDADE de seções e a abordagem da conversão.
  if (attempt >= 3 && !locked.has("structure")) {
    const required = new Set(
      (intent.constraints ?? []).filter((c) => c.kind === "require").map((c) => c.target.toLowerCase()),
    );
    const removable = sections.filter(
      (s) => s.emphasis === "low" && s.kind !== "conversion" && !required.has(s.kind),
    );
    if (removable.length && seededInt(`${salt}:trim`, 2) === 0) {
      const victim = removable[seededInt(`${salt}:victim`, removable.length)]!;
      sections = sections.filter((s) => s !== victim);
      changes.push(`seção removida (${victim.kind})`);
    } else {
      const anchor = sections[seededInt(`${salt}:anchor`, sections.length)]!;
      const pool = candidatesFor(familyFor(anchor.kind), intent, nextDirection);
      sections = [
        ...sections,
        {
          ...anchor,
          variant: pool.length ? chooseVariant(familyFor(anchor.kind), pool, `${salt}:extra`) : anchor.variant,
          emphasis: "medium" as const,
          asymmetric: !anchor.asymmetric,
          why: `${anchor.why} — desdobrada para diferenciar a narrativa deste projeto`,
        },
      ];
      changes.push("seção adicional");
    }

    if (!locked.has("cta")) {
      const intensity = CTA_INTENSITY.filter((x) => x !== direction.ctaStrategy.intensity);
      nextDirection = {
        ...nextDirection,
        ctaStrategy: {
          ...nextDirection.ctaStrategy,
          intensity: intensity[seededInt(`${salt}:cta`, intensity.length)]!,
        },
      };
      changes.push("abordagem de CTA");
    }
  }

  return {
    architecture: {
      ...architecture,
      opening,
      hasHero: opening === "hero",
      sections,
      sectionCount: sections.length,
    },
    direction: nextDirection,
    changes,
  };
}

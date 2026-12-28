import { describe, expect, it } from "bun:test";
import { buildProjectDesignTokens, tokensToProjectCss } from "@/lib/design-tokens";
import { buildVisualGenerationPlan } from "@/lib/visual-intent";
import { tokensFromVisualPlan } from "@/lib/design-tokens/project-design-tokens";
import {
  auditComputedStyles,
  auditRuntimeDiversity,
  computeRuntimeFingerprint,
  firstPx,
  runRuntimeVisualGate,
  runtimeDistance,
  validateRuntimeConstraints,
} from "..";

const page = (body: string, css = "") => `<!doctype html><html><head><style>${css}</style></head><body>${body}</body></html>`;

function tokensFor(prompt: string) {
  const plan = buildVisualGenerationPlan({ prompt, seed: prompt });
  return { plan, tokens: tokensFromVisualPlan(plan) };
}

function runtimeOf(prompt: string, body: string) {
  const { plan, tokens } = tokensFor(prompt);
  const snapshot = auditComputedStyles(page(body), { extraCss: tokensToProjectCss(tokens) });
  return { plan, tokens, snapshot, fingerprint: computeRuntimeFingerprint(snapshot) };
}

const HOME = `
<section data-kind="hero" data-variant="split"><h1>Titulo</h1><p>Sub</p><img src="a.jpg" alt=""></section>
<section data-kind="features"><h2>Recursos</h2><div class="cards" style="display:grid"><div class="card">a</div><div class="card">b</div></div></section>
<section data-kind="cta"><h2>Fale conosco</h2><button>Ir</button></section>`;

describe("V9 · computed style auditor", () => {
  it("resolve cascata, herança e var()", () => {
    const snap = auditComputedStyles(
      page(`<section class="s"><h1>T</h1></section>`, `:root{--f:'Syne',sans-serif;--r:18px}h1{font-family:var(--f)}.s{border-radius:var(--r)}`),
    );
    const h1 = snap.nodes.find((n) => n.tag === "h1")!;
    const s = snap.nodes.find((n) => n.tag === "section")!;
    expect(h1.style["font-family"]).toContain("Syne");
    expect(firstPx(s.style["border-radius"])).toBe(18);
  });

  it("respeita especificidade e !important", () => {
    const snap = auditComputedStyles(page(`<div class="a b" id="x">t</div>`, `div{color:red}.a{color:blue}#x{color:green}.b{color:teal!important}`));
    expect(snap.nodes.find((n) => n.tag === "div")!.style["color"]).toBe("teal");
  });

  it("estilo inline vence a folha de estilo", () => {
    const snap = auditComputedStyles(page(`<p style="text-align:right">x</p>`, `p{text-align:center}`));
    expect(snap.nodes.find((n) => n.tag === "p")!.style["text-align"]).toBe("right");
  });

  it("aplica o CSS de tokens no DOM real do site", () => {
    const { tokens } = tokensFor("landing de estúdio de arquitetura minimalista");
    const snap = auditComputedStyles(page(HOME), { extraCss: tokensToProjectCss(tokens) });
    const h1 = snap.nodes.find((n) => n.tag === "h1")!;
    expect(h1.style["font-family"]?.toLowerCase()).toContain(tokens.typography.displayFamily.toLowerCase());
    expect(h1.style["font-size"]).toBe(tokens.typography.displayScale);
  });
});

describe("V9 · fingerprint independente do runtime", () => {
  it("mede dimensões reais e não copia o fingerprint de tokens", () => {
    const r = runtimeOf("site de restaurante italiano acolhedor", HOME);
    expect(r.fingerprint.hash).toBeTruthy();
    expect(r.fingerprint.hash).not.toBe(r.plan.fingerprint.hash);
    expect(r.fingerprint.dimensions.sectionSequence).toBe("hero>features>cta");
  });

  it("prompts opostos produzem runtimes distintos", () => {
    const a = runtimeOf("site minimalista, sem sombras, sem animação, cantos retos, tipografia serifada editorial", HOME);
    const b = runtimeOf("landing SaaS vibrante, muita animação, cards arredondados com sombra forte, grid denso", HOME);
    expect(runtimeDistance(a.fingerprint, b.fingerprint)).toBeGreaterThan(0.25);
  });
});

describe("V9 · validação de restrições no runtime", () => {
  it("detecta sombra proibida no estilo efetivo", () => {
    const { plan, tokens } = tokensFor("site sem sombras, visual chapado");
    const snap = auditComputedStyles(page(`<div class="card">x</div>`, `.card{box-shadow:0 20px 40px rgba(0,0,0,.4)}`));
    const rep = validateRuntimeConstraints(snap, tokens, plan.interpretation.visualConstraints);
    const codes = rep.violations.map((v) => v.code);
    expect(codes.some((c) => c.includes("SHADOW"))).toBe(true);
    expect(rep.violations.find((v) => v.code.includes("SHADOW"))!.evidence).toContain("box-shadow");
  });

  it("detecta arredondamento quando o usuário pediu cantos retos", () => {
    const { plan, tokens } = tokensFor("quero um site com cantos retos, nada arredondado");
    const snap = auditComputedStyles(page(`<div class="card">x</div>`, `.card{border-radius:24px}`));
    const rep = validateRuntimeConstraints(snap, tokens, plan.interpretation.visualConstraints);
    expect(rep.violations.some((v) => v.code === "RUNTIME_ROUNDED_FORBIDDEN" || v.code === "RUNTIME_RADIUS_DRIFT")).toBe(true);
  });

  it("detecta troca de fonte no runtime (drift de tipografia)", () => {
    const { tokens } = tokensFor("clínica odontológica moderna");
    const snap = auditComputedStyles(page(`<h1>t</h1>`, `h1{font-family:'Comic Sans MS',cursive}`));
    const rep = validateRuntimeConstraints(snap, tokens, undefined);
    expect(rep.violations.some((v) => v.code === "RUNTIME_FONT_DRIFT")).toBe(true);
  });

  it("aprova quando o runtime obedece aos tokens", () => {
    const { plan, tokens } = tokensFor("estúdio de fotografia autoral");
    const snap = auditComputedStyles(page(HOME), { extraCss: tokensToProjectCss(tokens) });
    const rep = validateRuntimeConstraints(snap, tokens, plan.interpretation.visualConstraints);
    expect(rep.violations.filter((v) => v.severity === "error").length).toBe(0);
  });

  it("motion=none não pode ter animação viva", () => {
    const tokens = buildProjectDesignTokens({
      direction: buildVisualGenerationPlan({ prompt: "site institucional sem animações", seed: "motion" }).direction,
      constraints: buildVisualGenerationPlan({ prompt: "site institucional sem animações", seed: "motion" }).interpretation.visualConstraints,
    });
    const snap = auditComputedStyles(page(`<div class="x">a</div>`, `.x{transition:all .4s ease;animation:fade 1s}`));
    const rep = validateRuntimeConstraints(snap, { ...tokens, motion: { ...tokens.motion, profile: "none" } }, undefined);
    expect(rep.violations.some((v) => v.code === "RUNTIME_MOTION_DRIFT")).toBe(true);
  });
});

describe("V9 · gate de runtime", () => {
  it("bloqueia publicação quando restrição explícita é violada", () => {
    const { plan, tokens } = tokensFor("site sem nenhuma sombra, superfícies chapadas");
    const gate = runRuntimeVisualGate({
      html: page(`<div class="card">x</div>`, `.card{box-shadow:0 10px 30px rgba(0,0,0,.5)}`),
      tokens,
      constraints: plan.interpretation.visualConstraints,
      strict: true,
    });
    expect(gate.decision).toBe("BLOCK");
    expect(gate.repairDirective).toContain("CORREÇÃO OBRIGATÓRIA DE RUNTIME");
  });

  it("passa quando o runtime respeita a direção", () => {
    const { plan, tokens } = tokensFor("marca de café artesanal com identidade calorosa");
    const gate = runRuntimeVisualGate({
      html: page(HOME),
      tokens,
      constraints: plan.interpretation.visualConstraints,
      extraCss: tokensToProjectCss(tokens),
      strict: true,
    });
    expect(gate.decision).toBe("PASS");
    expect(gate.telemetry["runtimeHash"]).toBeTruthy();
  });

  it("não inventa validação sem contexto canônico", () => {
    const gate = runRuntimeVisualGate({ html: page(HOME), tokens: null, strict: true });
    expect(gate.decision).toBe("REPAIR");
    expect(gate.reasons[0]).toContain("CANONICAL_CONTEXT_MISSING");
  });

  it("HTML vazio nunca é aprovado", () => {
    expect(runRuntimeVisualGate({ html: "", strict: true }).decision).toBe("BLOCK");
  });
});

describe("V9 · diversidade de runtime", () => {
  const NICHES = [
    ["restaurante", "site de restaurante italiano familiar em São Paulo"],
    ["academia", "site de academia de alta performance com foco em resultado"],
    ["advocacia", "site de escritório de advocacia empresarial tradicional"],
    ["saas", "landing de SaaS de automação para times de vendas"],
    ["fotografo", "portfólio de fotógrafo de casamento autoral"],
  ] as const;

  it("mede convergência real entre nichos sem inflar métrica", () => {
    const samples = NICHES.map(([niche, prompt]) => ({
      label: niche,
      niche,
      fingerprint: runtimeOf(prompt, HOME).fingerprint,
    }));
    const rep = auditRuntimeDiversity(samples);
    expect(rep.samples).toBe(5);
    expect(rep.identicalPairs.length).toBe(0);
    expect(typeof rep.averageDistance).toBe("number");
  });

  it("amostra insuficiente retorna NOT_MEASURED", () => {
    const rep = auditRuntimeDiversity([{ label: "x", fingerprint: runtimeOf("site de padaria", HOME).fingerprint }]);
    expect(rep.averageDistance).toBe("NOT_MEASURED");
  });
});

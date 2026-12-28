/**
 * Preview Theme Bridge
 * --------------------
 * Ponte entre `manifest.blueprint.design` (tokens --nx-*) e os tokens do
 * design system usados pelos componentes base (shadcn: --primary, --card,
 * --border, etc).
 *
 * Escopo: aplicada APENAS via inline style no container do preview
 * (SystemRenderEngine). Não altera o tema global da Nexora — as vars
 * abaixo só existem dentro da árvore onde este objeto é aplicado.
 *
 * Uso:
 *   <div style={buildPreviewThemeStyle(design)}> ...preview... </div>
 */
import type React from "react";
import { tokensToCssVariables, type ProjectDesignTokens } from "./design-tokens";

export type PreviewDesign = {
  surface?: string;
  surfaceMuted?: string;
  text?: string;
  textMuted?: string;
  primary?: string;
  secondary?: string;
  accent?: string;
  border?: string;
  font?: string;
  /**
   * PROJECT DESIGN TOKENS — quando presentes, a direção artística do projeto
   * governa também o renderer React (mesma autoridade do caminho HTML/LLM).
   */
  tokens?: ProjectDesignTokens;
};

function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([a-f\d]{3}|[a-f\d]{6})$/i.exec(hex.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance(hex: string): number | null {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** Razão de contraste WCAG entre duas cores. */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  if (la === null || lb === null) return 21;
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Escolhe branco/preto com bom contraste em cima de `bg` (WCAG relativo).
 *
 * FIDELIDADE: quando o cliente pediu uma cor de texto explícita (`intent`),
 * ela é PRESERVADA sempre que o contraste for utilizável (>= 3:1). Só quando
 * a leitura é realmente impossível o fallback entra.
 */
export function readableForeground(bg: string, dark = "#0b0e14", light = "#ffffff", intent?: string): string {
  if (intent && contrastRatio(bg, intent) >= 3) return intent;
  const lum = luminance(bg);
  if (lum === null) return light;
  return lum > 0.5 ? dark : light;
}

/**
 * Constrói o objeto de style que:
 *  1) Define os tokens --nx-* (compat retro).
 *  2) Sobrescreve, escopado ao container, os tokens do design system
 *     consumidos pelos componentes base (shadcn) — Button, Card, Input,
 *     Badge, Alert, Dialog, Dropdown, Tabs, Popover, Tooltip, Accordion,
 *     Table, Form, etc.
 */
export function buildPreviewThemeStyle(design: PreviewDesign | undefined): React.CSSProperties {
  const d = design ?? {};
  const surface = d.surface || "#0a0b14";
  const surfaceMuted = d.surfaceMuted || "#0d0f1a";
  const text = d.text || "#e2e8f0";
  const textMuted = d.textMuted || "#94a3b8";
  const primary = d.primary || "#6366f1";
  const secondary = d.secondary || surfaceMuted;
  const accent = d.accent || "#22d3ee";
  const border = d.border || "rgba(255,255,255,0.08)";

  const primaryFg = readableForeground(primary);
  const accentFg = readableForeground(accent);
  const secondaryFg = readableForeground(secondary, "#0b0e14", text);

  const fontFamily =
    d.font === "serif"
      ? "ui-serif, Georgia, serif"
      : d.font === "display"
        ? '"Space Grotesk", "Inter", ui-sans-serif, system-ui'
        : d.font === "mono"
          ? "ui-monospace, SFMono-Regular, Menlo, monospace"
          : '"Inter", ui-sans-serif, system-ui';

  const style: Record<string, string> = {
    // --- Tokens nativos do preview (retrocompat) ---
    "--nx-surface": surface,
    "--nx-surface-muted": surfaceMuted,
    "--nx-text": text,
    "--nx-text-muted": textMuted,
    "--nx-primary": primary,
    "--nx-secondary": secondary,
    "--nx-accent": accent,
    "--nx-border": border,

    // --- Bridge → tokens shadcn (escopo local) ---
    "--background": surface,
    "--foreground": text,
    "--card": surfaceMuted,
    "--card-foreground": text,
    "--popover": surfaceMuted,
    "--popover-foreground": text,
    "--primary": primary,
    "--primary-foreground": primaryFg,
    "--secondary": secondary,
    "--secondary-foreground": secondaryFg,
    "--muted": surfaceMuted,
    "--muted-foreground": textMuted,
    "--accent": accent,
    "--accent-foreground": accentFg,
    "--border": border,
    "--input": border,
    "--ring": primary,

    // Base do container
    background: surface,
    color: text,
    fontFamily,
  };

  // ── PROJECT DESIGN TOKENS (autoridade visual do projeto) ────────────────
  if (d.tokens) {
    for (const decl of tokensToCssVariables(d.tokens).split(";")) {
      const i = decl.indexOf(":");
      if (i > 0) style[decl.slice(0, i)] = decl.slice(i + 1);
    }
    style.fontFamily = `'${d.tokens.typography.bodyFamily}', ui-sans-serif, system-ui`;
  }

  return style as unknown as React.CSSProperties;
}

import type { ProjectContract } from "./project-contract";

export interface VisualInspectionResult {
  ok: boolean;
  score: number;
  issues: string[];
  metrics: {
    characterCount: number;
    hasBentoGrid: boolean;
    hasNativeSvgCharts: boolean;
    hasInteractiveDrawer: boolean;
    hasPublicShowcase: boolean;
    mobileResponsiveRulesPresent: boolean;
    desktopResponsiveRulesPresent: boolean;
    minimumTextContrast: number | null;
  };
}

function rgb(hex: string): [number, number, number] | null {
  let value = hex.trim().replace(/^#/, "");
  if (!/^(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)) return null;
  if (value.length === 3) value = value.split("").map((part) => part + part).join("");
  return [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16)) as [number, number, number];
}

function luminance(color: [number, number, number]): number {
  const channels = color.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrastRatio(foreground: string, background: string): number | null {
  const fg = rgb(foreground);
  const bg = rgb(background);
  if (!fg || !bg) return null;
  const a = luminance(fg);
  const b = luminance(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export function inspectVisualIntegrity(
  files: Record<string, string>,
  contract: ProjectContract,
): VisualInspectionResult {
  const issues: string[] = [];
  const css = files["styles/generative.css"] ?? "";
  const appShell = files["ui/AppShell.tsx"] ?? "";
  const showcase = files["ui/PublicShowcase.tsx"] ?? "";
  const dashboard = files["ui/BentoDashboard.tsx"] ?? "";
  const drawer = files["ui/OperationsDrawer.tsx"] ?? "";
  const characterCount = Object.values(files).reduce((total, value) => total + value.length, 0);

  const hasBentoGrid = dashboard.includes("nu-bento-grid") && css.includes(".nu-bento-grid");
  const hasNativeSvgCharts = dashboard.includes("<svg") && dashboard.includes("<path");
  const hasInteractiveDrawer = drawer.includes("role=\\"dialog\\"") && drawer.includes("onClose") && drawer.includes("<form");
  const hasPublicShowcase = showcase.includes("nu-hero") && showcase.includes("nu-grid-pillars");
  const mobileResponsiveRulesPresent = css.includes("@media(max-width:640px)") && css.includes("grid-column:span 12");
  const desktopResponsiveRulesPresent = css.includes("@media(min-width:641px) and (max-width:1024px)") && css.includes("grid-column:span 6");

  if (!appShell.includes("nu-shell")) issues.push("APP_SHELL_MISSING");
  if (!hasBentoGrid) issues.push("BENTO_GRID_MISSING");
  if (!hasNativeSvgCharts) issues.push("NATIVE_SVG_CHART_MISSING");
  if (!hasInteractiveDrawer) issues.push("INTERACTIVE_DRAWER_MISSING");
  if (!hasPublicShowcase) issues.push("PUBLIC_SHOWCASE_MISSING");
  if (!mobileResponsiveRulesPresent) issues.push("MISSING_MOBILE_LAYOUT_RULES");
  if (!desktopResponsiveRulesPresent) issues.push("MISSING_TABLET_LAYOUT_RULES");

  const foreground = contract.palette.fg ?? (contract.palette.mode === "dark" ? "#F4F4F5" : "#18181B");
  const background = contract.palette.bg ?? (contract.palette.mode === "dark" ? "#0F0F10" : "#FFFFFF");
  const minimumTextContrast = contrastRatio(foreground, background);
  if (minimumTextContrast === null) issues.push("BASE_TEXT_CONTRAST_UNVERIFIABLE");
  else if (minimumTextContrast < 4.5) issues.push("BASE_TEXT_CONTRAST_BELOW_WCAG_AA");

  const checks = [hasBentoGrid, hasNativeSvgCharts, hasInteractiveDrawer, hasPublicShowcase, mobileResponsiveRulesPresent, desktopResponsiveRulesPresent, minimumTextContrast !== null && minimumTextContrast >= 4.5];
  const score = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  return {
    ok: issues.length === 0,
    score,
    issues,
    metrics: {
      characterCount,
      hasBentoGrid,
      hasNativeSvgCharts,
      hasInteractiveDrawer,
      hasPublicShowcase,
      mobileResponsiveRulesPresent,
      desktopResponsiveRulesPresent,
      minimumTextContrast,
    },
  };
}

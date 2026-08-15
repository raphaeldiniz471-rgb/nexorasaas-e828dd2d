import { CreativeBrief } from "./creative-brief-compiler.server";

export function getCreativeDesignTokens(brief: CreativeBrief) {
  // Governança central de tokens V35
  const isPremium = brief.positioning === "premium" || brief.positioning === "luxury";
  
  return {
    colors: {
      primary: "var(--primary)",
      background: "var(--background)",
      contrast: isPremium ? "high" : "normal"
    },
    spacing: isPremium ? "relaxed" : "compact",
    radius: isPremium ? "xl" : "md",
    typography: {
      scale: "fluid",
      headingWeight: "bold"
    },
    motion: {
      duration: "0.3s",
      easing: "cubic-bezier(0.4, 0, 0.2, 1)"
    }
  };
}

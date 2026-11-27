import type { ReactNode } from "react";
import heroArt from "@/assets/nexora-hero-orbit.webp.asset.json";

/** Topo HUD compartilhado por Dashboard e Planos: arte da marca à direita, conteúdo à esquerda. */
export function HudHero({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`nx-hud-hero ${className}`}>
      <img src={heroArt.url} alt="" aria-hidden="true" className="nx-hud-hero-art" fetchPriority="high" decoding="async" width={1400} height={788} />
      <div className="relative min-w-0">{children}</div>
    </section>
  );
}

/** Onda decorativa de fundo dos indicadores (não representa dados). */
export function HudWave() {
  return (
    <svg className="nx-hud-wave" viewBox="0 0 300 80" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 58 C40 40 70 70 110 52 S180 30 220 46 S270 60 300 36 L300 80 L0 80 Z" fill="currentColor" opacity=".16" />
      <path d="M0 58 C40 40 70 70 110 52 S180 30 220 46 S270 60 300 36" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

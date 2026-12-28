import capsuleAsset from "@/assets/nexora-credit-capsule.png.asset.json";
import { cn } from "@/lib/utils";

const ORBITS = ["orbit-a", "orbit-b", "orbit-c"] as const;
const TOKENS = Array.from({ length: 12 }, (_, index) => index);

export function CreditCapsule({
  credits,
  active = false,
  compact = false,
}: {
  credits: number;
  active?: boolean;
  compact?: boolean;
}) {
  const normalized = Math.min(1, Math.max(0, credits / 100_000));
  const fill = normalized * 100;
  const visibleTokens = Math.max(1, Math.ceil(normalized * 12));
  const level = Math.min(8, Math.max(1, Math.ceil(normalized * 8)));

  return (
    <div
      className={cn("credit-capsule", compact && "credit-capsule--compact", active && "is-active")}
      data-level={level}
      style={{ "--capsule-fill": `${fill.toFixed(2)}%` } as React.CSSProperties}
      aria-label={`Cápsula com ${credits.toLocaleString("pt-BR")} créditos, ${Math.round(normalized * 100)}% carregada`}
      role="img"
    >
      <div className="credit-capsule__halo" />
      <img className="credit-capsule__base" src={capsuleAsset.url} alt="" aria-hidden="true" />
      <div className="credit-capsule__energy" aria-hidden="true" />
      <div className="credit-capsule__charge" aria-hidden="true">
        <img src={capsuleAsset.url} alt="" />
      </div>
      <div className="credit-capsule__token-window" aria-hidden="true">
        <div className="credit-capsule__tokens">
          {TOKENS.slice(0, visibleTokens).map((token) => (
            <span key={token} className={`credit-capsule__token token-${token}`}>N</span>
          ))}
        </div>
      </div>
      <div className="credit-capsule__orbits" aria-hidden="true">
        {ORBITS.slice(0, level >= 6 ? 3 : level >= 3 ? 2 : 1).map((orbit) => <i key={orbit} className={orbit} />)}
      </div>
      <div className="credit-capsule__meter" aria-hidden="true"><span /></div>
    </div>
  );
}
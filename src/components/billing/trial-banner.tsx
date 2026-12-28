import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Sparkles, AlertTriangle, Clock, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getMyBillingState } from "@/lib/billing.functions";
import { trialUrgency, type BillingState } from "@/lib/billing-trial";

/**
 * Indicação visual do trial. É apenas apresentação: a autorização real
 * acontece no backend (entitlements.server.ts).
 */
export function TrialBanner({ className = "" }: { className?: string }) {
  const load = useServerFn(getMyBillingState);
  const [state, setState] = useState<BillingState | null>(null);

  useEffect(() => {
    let alive = true;
    load()
      .then((s) => { if (alive) setState(s as BillingState); })
      .catch(() => { /* silencioso */ });
    return () => { alive = false; };
  }, [load]);

  if (!state) return null;
  const urgency = trialUrgency(state);
  if (urgency === "none") {
    if (state.isPaid) return null;
    return null;
  }

  if (urgency === "expired") {
    return (
      <div className={`rounded-xl border border-destructive/40 bg-destructive/10 p-4 flex flex-wrap items-center gap-3 justify-between ${className}`}>
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Seu período Pro gratuito terminou.</p>
            <p className="text-sm text-muted-foreground">Sua conta voltou para o Plano Free.</p>
          </div>
        </div>
        <Button asChild size="sm"><Link to="/planos">Continuar com Pro</Link></Button>
      </div>
    );
  }

  const tone =
    urgency === "critical"
      ? "border-destructive/40 bg-destructive/10"
      : urgency === "warning"
        ? "border-amber-500/40 bg-amber-500/10"
        : "border-primary/30 bg-primary/5";

  const Icon = urgency === "info" ? Sparkles : urgency === "warning" ? Clock : AlertTriangle;
  const dias = state.daysLeft === 1 ? "1 dia" : `${state.daysLeft} dias`;

  return (
    <div className={`rounded-xl border p-3 sm:p-4 flex flex-wrap items-center gap-3 justify-between ${tone} ${className}`}>
      <div className="flex items-center gap-3 min-w-0">
        <Icon className="h-5 w-5 text-primary shrink-0" />
        <div className="min-w-0">
          <p className="font-medium flex items-center gap-2">
            <Crown className="h-4 w-4 text-primary" /> Plano Pro — Trial gratuito
          </p>
          <p className="text-sm text-muted-foreground">
            {urgency === "critical"
              ? `Expiração iminente: seu acesso Pro termina em ${dias}.`
              : `Seu acesso Pro termina em ${dias}.`}
          </p>
        </div>
      </div>
      <Button asChild size="sm" variant={urgency === "info" ? "outline" : "default"}>
        <Link to="/planos">Continuar com Pro</Link>
      </Button>
    </div>
  );
}

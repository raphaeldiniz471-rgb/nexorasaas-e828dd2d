import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Check, CreditCard, Loader2, Lock, ShieldCheck, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { toast } from "sonner";
import { getTrialOffer, startProTrial, dismissTrialOffer } from "@/lib/billing-subscription.functions";
import { formatBRL, formatLongDate } from "@/lib/billing/billing-core";

type Offer = Awaited<ReturnType<typeof getTrialOffer>>;

/* ---------- SDK do provedor (tokenização no navegador) ---------- */
declare global {
  interface Window {
    MercadoPago?: new (key: string, opts?: { locale?: string }) => MpInstance;
  }
}
type MpInstance = {
  createCardToken: (data: Record<string, string>) => Promise<{ id?: string; last_four_digits?: string }>;
  getPaymentMethods: (data: { bin: string }) => Promise<{
    results?: Array<{ id?: string; name?: string; payment_type_id?: string }>;
  }>;
};

function useMercadoPago(publicKey: string | null) {
  const [mp, setMp] = useState<MpInstance | null>(null);
  useEffect(() => {
    if (!publicKey || typeof window === "undefined") return;
    const init = () => {
      if (window.MercadoPago) setMp(new window.MercadoPago(publicKey, { locale: "pt-BR" }));
    };
    if (window.MercadoPago) return init();
    const existing = document.querySelector<HTMLScriptElement>("script[data-mp-sdk]");
    if (existing) {
      existing.addEventListener("load", init);
      return () => existing.removeEventListener("load", init);
    }
    const script = document.createElement("script");
    script.src = "https://sdk.mercadopago.com/js/v2";
    script.async = true;
    script.dataset["mpSdk"] = "1";
    script.onload = init;
    document.head.appendChild(script);
    return () => script.removeEventListener("load", init);
  }, [publicKey]);
  return mp;
}

const onlyDigits = (v: string) => v.replace(/\D/g, "");
const fmtCard = (v: string) => onlyDigits(v).slice(0, 19).replace(/(.{4})/g, "$1 ").trim();
const fmtExp = (v: string) => {
  const d = onlyDigits(v).slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

export function TrialOfferDialog({
  open,
  onOpenChange,
  onActivated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onActivated?: () => void;
}) {
  const loadOffer = useServerFn(getTrialOffer);
  const start = useServerFn(startProTrial);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [terms, setTerms] = useState(false);
  const [card, setCard] = useState({ number: "", name: "", exp: "", cvv: "", doc: "" });
  const [state, setState] = useState<"idle" | "validating" | "processing" | "success">("idle");
  const [error, setError] = useState<string | null>(null);
  const [activated, setActivated] = useState<{ endsAt: string } | null>(null);
  const mp = useMercadoPago(offer?.provider.publicKey ?? null);
  const loaded = useRef(false);

  useEffect(() => {
    if (!open || loaded.current) return;
    loaded.current = true;
    loadOffer()
      .then((o) => setOffer(o as Offer))
      .catch(() => setError("Não foi possível carregar a oferta agora."));
  }, [open, loadOffer]);

  const cardComplete = useMemo(() => {
    const num = onlyDigits(card.number);
    const exp = onlyDigits(card.exp);
    return num.length >= 13 && card.name.trim().length >= 3 && exp.length === 4 && card.cvv.length >= 3;
  }, [card]);

  const canSubmit =
    terms && cardComplete && Boolean(mp) && offer?.eligibility.eligible === true && state === "idle";

  async function handleSubmit() {
    if (!offer || !mp) return;
    setError(null);
    setState("validating");
    try {
      const bin = onlyDigits(card.number).slice(0, 8);
      const methods = await mp.getPaymentMethods({ bin });
      const method = methods.results?.[0];
      if (!method || method.payment_type_id !== "credit_card") {
        setState("idle");
        setError("Somente cartão de crédito é aceito para iniciar o teste grátis.");
        return;
      }
      const [mm, yy] = card.exp.split("/");
      const token = await mp.createCardToken({
        cardNumber: onlyDigits(card.number),
        cardholderName: card.name.trim(),
        cardExpirationMonth: mm ?? "",
        cardExpirationYear: (yy ?? "").length === 2 ? `20${yy}` : (yy ?? ""),
        securityCode: card.cvv,
        identificationType: "CPF",
        identificationNumber: onlyDigits(card.doc),
      });
      if (!token?.id) throw new Error("Cartão inválido. Confira os dados e tente novamente.");

      setState("processing");
      const result = await start({
        data: {
          cardTokenId: token.id,
          paymentMethod: "credit_card" as const,
          brand: method.id,
          last4: token.last_four_digits,
          acceptedTerms: true as const,
          termsVersion: offer.termsVersion,
        },
      });
      setActivated({ endsAt: result.trialEndsAt });
      setState("success");
      toast.success("Seu teste grátis foi ativado!");
      onActivated?.();
    } catch (e) {
      setState("idle");
      const raw = (e as Error).message ?? "";
      setError(
        raw.includes("TRIAL_NOT_ELIGIBLE")
          ? "Sua conta não está elegível ao teste grátis."
          : raw.includes("PAYMENT_METHOD_NOT_ALLOWED")
            ? "Somente cartão de crédito é aceito."
            : raw.includes("PROVIDER_NOT_CONFIGURED")
              ? "Pagamentos indisponíveis no momento. Tente novamente em instantes."
              : raw.includes("CARD_TOKEN_INVALID") || raw.includes("invalid")
                ? "Não conseguimos validar seu cartão. Confira os dados."
                : "Não foi possível ativar seu teste agora. Tente novamente.",
      );
    }
  }

  const price = offer ? formatBRL(offer.plan.priceCents) : "—";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg p-0 gap-0 overflow-hidden max-h-[92vh] overflow-y-auto">
        {state === "success" && activated ? (
          <div className="p-8 text-center space-y-4">
            <div className="mx-auto h-14 w-14 rounded-full bg-primary/15 grid place-items-center">
              <Check className="h-7 w-7 text-primary" />
            </div>
            <h2 className="text-xl font-semibold">Seu teste grátis foi ativado!</h2>
            <p className="text-muted-foreground">
              Você tem acesso ao Nexora Pro até {formatLongDate(activated.endsAt)}.
            </p>
            <Button className="w-full" onClick={() => onOpenChange(false)}>
              Começar a usar o Pro
            </Button>
          </div>
        ) : (
          <div className="p-6 sm:p-7 space-y-6">
            <header className="space-y-1.5 pr-6">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                <Sparkles className="h-3.5 w-3.5" /> Nexora Pro
              </p>
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
                {offer?.trialDays ?? 15} dias grátis do Nexora Pro
              </h2>
              <p className="text-sm text-muted-foreground">
                Tenha acesso completo aos recursos Pro durante seu período de teste.
              </p>
            </header>

            <section className="rounded-xl border bg-card/50 p-4">
              <p className="text-sm font-medium mb-3">Seu teste inclui:</p>
              <ul className="grid gap-2">
                {(offer?.plan.features ?? []).slice(0, 8).map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="grid gap-3 sm:grid-cols-3 text-sm">
              <div className="rounded-xl border p-3">
                <p className="text-xs text-muted-foreground">Hoje</p>
                <p className="text-lg font-semibold">R$ 0,00</p>
                <p className="text-xs text-muted-foreground">
                  Teste grátis por {offer?.trialDays ?? 15} dias.
                </p>
              </div>
              <div className="rounded-xl border p-3">
                <p className="text-xs text-muted-foreground">Após o teste</p>
                <p className="text-lg font-semibold">{price}</p>
                <p className="text-xs text-muted-foreground">/mês no cartão cadastrado</p>
              </div>
              <div className="rounded-xl border p-3">
                <p className="text-xs text-muted-foreground">Primeira cobrança</p>
                <p className="text-sm font-semibold">{formatLongDate(offer?.window.firstChargeAt)}</p>
                <p className="text-xs text-muted-foreground">
                  Começa: {formatLongDate(offer?.window.startsAt)}
                </p>
              </div>
            </section>

            <p className="text-xs text-muted-foreground leading-relaxed">
              Você não será cobrado durante os {offer?.trialDays ?? 15} dias de teste. Após o término do
              período gratuito, o valor vigente do plano Pro será cobrado automaticamente no cartão de
              crédito cadastrado, caso você não cancele antes.
            </p>

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Método de pagamento</p>
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <CreditCard className="h-3.5 w-3.5" /> Cartão de crédito
                </span>
              </div>
              {offer && !offer.provider.configured ? (
                <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
                  Pagamentos temporariamente indisponíveis. Tente novamente em instantes.
                </p>
              ) : null}
              <Input
                inputMode="numeric"
                autoComplete="cc-number"
                placeholder="Número do cartão"
                aria-label="Número do cartão de crédito"
                value={card.number}
                onChange={(e) => setCard((c) => ({ ...c, number: fmtCard(e.target.value) }))}
              />
              <Input
                autoComplete="cc-name"
                placeholder="Nome impresso no cartão"
                aria-label="Nome impresso no cartão"
                value={card.name}
                onChange={(e) => setCard((c) => ({ ...c, name: e.target.value }))}
              />
              <div className="grid grid-cols-3 gap-3">
                <Input
                  inputMode="numeric"
                  autoComplete="cc-exp"
                  placeholder="MM/AA"
                  aria-label="Validade do cartão"
                  value={card.exp}
                  onChange={(e) => setCard((c) => ({ ...c, exp: fmtExp(e.target.value) }))}
                />
                <Input
                  inputMode="numeric"
                  autoComplete="cc-csc"
                  placeholder="CVV"
                  aria-label="Código de segurança"
                  value={card.cvv}
                  onChange={(e) => setCard((c) => ({ ...c, cvv: onlyDigits(e.target.value).slice(0, 4) }))}
                />
                <Input
                  inputMode="numeric"
                  placeholder="CPF"
                  aria-label="CPF do titular"
                  value={card.doc}
                  onChange={(e) => setCard((c) => ({ ...c, doc: onlyDigits(e.target.value).slice(0, 11) }))}
                />
              </div>
              <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Lock className="h-3 w-3" /> Os dados do cartão são enviados diretamente ao provedor de
                pagamento e nunca são armazenados pela Nexora.
              </p>
            </section>

            <label className="flex items-start gap-2.5 text-sm cursor-pointer">
              <Checkbox
                checked={terms}
                onCheckedChange={(v) => setTerms(v === true)}
                aria-label="Aceitar termos de uso"
                className="mt-0.5"
              />
              <span className="text-muted-foreground">
                Li e concordo com os{" "}
                <Link to="/terms" target="_blank" className="underline text-foreground">
                  Termos de Uso
                </Link>{" "}
                e com as condições do teste grátis e da assinatura.
              </span>
            </label>

            {offer && !offer.eligibility.eligible ? (
              <p className="text-sm text-destructive">{offer.eligibility.message}</p>
            ) : null}
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}

            <div className="space-y-2">
              <Button className="w-full" disabled={!canSubmit} onClick={handleSubmit}>
                {state === "validating" ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Validando seu cartão...
                  </>
                ) : state === "processing" ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Configurando seu teste grátis...
                  </>
                ) : (
                  "Começar meu teste grátis"
                )}
              </Button>
              <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                <ShieldCheck className="h-3 w-3" /> Cancele quando quiser durante o teste.
              </p>
            </div>
          </div>
        )}
        <button
          type="button"
          aria-label="Fechar"
          onClick={() => onOpenChange(false)}
          className="absolute right-3 top-3 rounded-md p-1.5 text-muted-foreground hover:bg-muted"
        >
          <X className="h-4 w-4" />
        </button>
      </DialogContent>
    </Dialog>
  );
}

/** Cartão de oferta exibido no primeiro acesso ao dashboard. */
export function TrialOfferCard({ className = "" }: { className?: string }) {
  const loadOffer = useServerFn(getTrialOffer);
  const dismiss = useServerFn(dismissTrialOffer);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    loadOffer()
      .then((o) => setOffer(o as Offer))
      .catch(() => undefined);
  }, [loadOffer]);

  // Convite visível em toda conta sem teste grátis e sem Pro (elegível).
  if (!offer || hidden || !offer.eligibility.eligible) return null;

  return (
    <>
      <div
        className={`rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-6 ${className}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
              <Sparkles className="h-3.5 w-3.5" /> Oferta de boas-vindas
            </p>
            <h3 className="text-lg sm:text-xl font-semibold tracking-tight">
              Use o teste grátis da Nexora
            </h3>
            <p className="text-sm text-muted-foreground">
              Tenha acesso a todos os benefícios do plano Pro por {offer.trialDays} dias.
            </p>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
              {offer.plan.features.slice(0, 5).map((f) => (
                <li key={f} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Check className="h-3.5 w-3.5 text-primary" /> {f}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-2">
            <Button onClick={() => setOpen(true)}>Começar teste grátis</Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setHidden(true);
                void dismiss().catch(() => undefined);
              }}
            >
              Agora não
            </Button>
          </div>
        </div>
      </div>
      <TrialOfferDialog open={open} onOpenChange={setOpen} onActivated={() => setHidden(true)} />
    </>
  );
}

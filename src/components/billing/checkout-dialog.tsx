import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Copy, QrCode, CreditCard, Loader2 } from "lucide-react";
import {
  createProPix, payProWithCard, checkProPayment,
  createCreditPix, payCreditWithCard, checkCreditPayment,
} from "@/lib/mp.functions";
import { createDomainPix, payDomainWithCard, checkDomainPayment } from "@/lib/domains-checkout.functions";
import { getCardFormConfig } from "@/lib/billing-subscription.functions";
import {
  onlyDigits as digits, maskCardNumber, maskExpiry, maskCpf,
  luhnValid, cpfValid, expiryValid, useDeviceId,
} from "@/lib/card-format";

export function CheckoutDialog({
  open,
  onOpenChange,
  onPaid,
  pack,
  domainOrder,
  plan,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onPaid: () => void;
  /** Quando informado, o checkout compra um pacote de créditos. */
  pack?: { id: string; name: string; credits: number; price: number };
  /** Quando informado, o checkout paga o registro de um domínio. */
  domainOrder?: { orderId: string; domain: string; amount: number };
  /** Plano resolvido do catálogo oficial; o servidor valida novamente preço e slug. */
  plan?: { slug: "pro" | "pro_plus"; name: string; price: number };
}) {
  const proPix = useServerFn(createProPix);
  const proCard = useServerFn(payProWithCard);
  const proCheck = useServerFn(checkProPayment);
  const credPix = useServerFn(createCreditPix);
  const credCard = useServerFn(payCreditWithCard);
  const credCheck = useServerFn(checkCreditPayment);
  const domPix = useServerFn(createDomainPix);
  const domCard = useServerFn(payDomainWithCard);
  const domCheck = useServerFn(checkDomainPayment);
  const price = domainOrder ? domainOrder.amount : pack ? pack.price : plan?.price ?? 0;
  const successMsg = domainOrder
    ? `Pagamento confirmado! ${domainOrder.domain} foi registrado e conectado ao seu site.`
    : pack
      ? `Pagamento confirmado! +${pack.credits} créditos.`
      : `Pagamento confirmado! Plano ${plan?.name ?? "Pro"} liberado.`;
  const pix = () =>
    domainOrder
      ? domPix({ data: { orderId: domainOrder.orderId } })
      : pack
        ? credPix({ data: { packageId: pack.id } })
        : proPix({ data: { planSlug: plan?.slug ?? "pro" } });
  const check = (args: { data: { paymentId: string } }) =>
    domainOrder ? domCheck(args) : pack ? credCheck(args) : proCheck({ data: { ...args.data, planSlug: plan?.slug ?? "pro" } });

  const fetchCfg = useServerFn(getCardFormConfig);
  const { data: cfg } = useQuery({ queryKey: ["card-form-config"], queryFn: () => fetchCfg(), enabled: open, retry: false });
  const deviceId = useDeviceId();

  const [pixData, setPixData] = useState<{ paymentId: string; qrCodeBase64: string | null; qrCode: string | null } | null>(null);
  const [watchId, setWatchId] = useState<string | null>(null);
  const [paid, setPaid] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const genPix = useMutation({
    mutationFn: () => pix(),
    onSuccess: (d) => setPixData(d),
    onError: (e: Error) => toast.error(e.message),
  });

  // Confirma automaticamente o pagamento (Pix ou cartão em autenticação 3DS)
  useEffect(() => {
    const id = pixData?.paymentId ?? watchId;
    if (!id || paid) return;
    pollRef.current = setInterval(async () => {
      try {
        const r = await check({ data: { paymentId: id } });
        if (r.status === "approved") {
          setPaid(true);
          toast.success(successMsg);
          onPaid();
          onOpenChange(false);
        }
      } catch { /* segue tentando */ }
    }, 5000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [pixData?.paymentId, watchId, paid]);


  useEffect(() => { if (!open) { setPixData(null); setPaid(false); setWatchId(null); } }, [open]);

  const [number, setNumber] = useState("");
  const [name, setName] = useState("");
  const [exp, setExp] = useState("");
  const [cvv, setCvv] = useState("");
  const [doc, setDoc] = useState("");

  const cardPay = useMutation({
    mutationFn: async () => {
      const publicKey = cfg?.publicKey;
      if (!publicKey) throw new Error("Pagamentos indisponíveis no momento.");
      if (!luhnValid(number)) throw new Error("Número do cartão inválido.");
      if (!expiryValid(exp)) throw new Error("Validade inválida ou vencida (MM/AA).");
      if (digits(cvv).length < 3) throw new Error("CVV inválido.");
      if (!cpfValid(doc)) throw new Error("CPF inválido.");
      if (name.trim().split(/\s+/).length < 2) throw new Error("Informe o nome completo como está no cartão.");
      const [mm, yy] = exp.split("/").map((s) => s.trim());
      if (!mm || !yy) throw new Error("Validade inválida (MM/AA).");
      const bin = digits(number).slice(0, 6);
      const pmRes = await fetch(
        `https://api.mercadopago.com/v1/payment_methods/search?public_key=${encodeURIComponent(publicKey)}&bins=${bin}`,
      );
      const pmJson = await pmRes.json();
      const pm = pmJson?.results?.[0];
      if (!pm?.id) throw new Error("Cartão não reconhecido. Confira o número.");

      const tokRes = await fetch(
        `https://api.mercadopago.com/v1/card_tokens?public_key=${encodeURIComponent(publicKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            card_number: digits(number),
            expiration_month: Number(mm),
            expiration_year: Number(yy.length === 2 ? `20${yy}` : yy),
            security_code: digits(cvv),
            cardholder: { name: name.trim(), identification: { type: "CPF", number: digits(doc) } },
          }),
        },
      );
      const tok = await tokRes.json();
      if (!tokRes.ok || !tok?.id) throw new Error(tok?.message ?? "Dados do cartão inválidos.");

      const cardArgs = {
        data: {
          cardTokenId: tok.id as string,
          paymentMethodId: pm.id as string,
          issuerId: pm.issuer?.id ? String(pm.issuer.id) : undefined,
          installments: 1,
          docNumber: doc,
          deviceId,
          holderName: name.trim(),
        },
      };
      return domainOrder
        ? domCard({ data: { ...cardArgs.data, orderId: domainOrder.orderId } })
        : pack
          ? credCard({ data: { ...cardArgs.data, packageId: pack.id } })
          : proCard({ data: { ...cardArgs.data, planSlug: plan?.slug ?? "pro" } });
    },
    onSuccess: (r) => {
      if (r.status === "approved") {
        toast.success(successMsg);

        onPaid();
        onOpenChange(false);
        return;
      }
      const threeDs = (r as { threeDsUrl?: string | null }).threeDsUrl;
      if (threeDs) {
        setWatchId(r.paymentId);
        window.open(threeDs, "_blank", "noopener,width=480,height=640");
        toast.info("Confirme o pagamento no app/site do seu banco. Aguardando aprovação...");
        return;
      }
      const msg = (r as { message?: string }).message;
      if (r.status === "in_process" || r.status === "pending") {
        setWatchId(r.paymentId);
        toast.info(msg || "Pagamento em análise. Liberamos assim que for aprovado.");
      } else {
        toast.error(msg || "Não foi possível aprovar este pagamento. Tente outro cartão ou outro meio de pagamento.");
      }

    },

    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{domainOrder ? `Comprar ${domainOrder.domain}` : pack ? `Comprar ${pack.credits} créditos` : `Assinar Plano ${plan?.name ?? "Pro"}`}</DialogTitle>
          <DialogDescription>
            {domainOrder
              ? "Pague com Pix ou cartão. Assim que o pagamento for confirmado, o domínio é registrado e conectado ao site escolhido."
              : "Pague com Pix ou cartão sem sair da Nexora."}
          </DialogDescription>

        </DialogHeader>

        <Tabs defaultValue="pix">
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="pix"><QrCode className="h-4 w-4 mr-1" /> Pix</TabsTrigger>
            <TabsTrigger value="card"><CreditCard className="h-4 w-4 mr-1" /> Cartão</TabsTrigger>
          </TabsList>

          <TabsContent value="pix" className="space-y-3 pt-3">
            {!pixData ? (
              <Button className="w-full" onClick={() => genPix.mutate()} disabled={genPix.isPending}>
                {genPix.isPending ? "Gerando QR Code..." : "Gerar QR Code Pix"}
              </Button>
            ) : (
              <div className="space-y-3 text-center">
                {pixData.qrCodeBase64 && (
                  <img
                    src={`data:image/png;base64,${pixData.qrCodeBase64}`}
                    alt="QR Code Pix do pagamento"
                    className="mx-auto h-56 w-56 rounded-xl border border-border bg-background p-2"
                  />
                )}
                {pixData.qrCode && (
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">Ou copie o código Pix:</p>
                    <div className="flex gap-2">
                      <Input readOnly value={pixData.qrCode} className="text-xs" />
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => { if (pixData.qrCode) void navigator.clipboard.writeText(pixData.qrCode); toast.success("Código copiado"); }}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
                <p className="text-xs text-muted-foreground flex items-center justify-center gap-2">
                  <Loader2 className="h-3 w-3 animate-spin" /> Aguardando confirmação do pagamento...
                </p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="card" className="space-y-3 pt-3">
            <div className="grid gap-1.5">
              <Label>Número do cartão</Label>
              <Input inputMode="numeric" autoComplete="cc-number" value={number} onChange={(e) => setNumber(maskCardNumber(e.target.value))} placeholder="0000 0000 0000 0000" />
            </div>
            <div className="grid gap-1.5">
              <Label>Nome impresso</Label>
              <Input autoComplete="cc-name" value={name} onChange={(e) => setName(e.target.value.toUpperCase().replace(/[^A-Za-zÀ-ÿ\s.]/g, ""))} placeholder="NOME COMO NO CARTÃO" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Validade</Label>
                <Input inputMode="numeric" autoComplete="cc-exp" value={exp} onChange={(e) => setExp(maskExpiry(e.target.value))} placeholder="MM/AA" />
              </div>
              <div className="grid gap-1.5">
                <Label>CVV</Label>
                <Input inputMode="numeric" autoComplete="cc-csc" value={cvv} onChange={(e) => setCvv(digits(e.target.value).slice(0, 4))} placeholder="123" />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label>CPF do titular</Label>
              <Input inputMode="numeric" value={doc} onChange={(e) => setDoc(maskCpf(e.target.value))} placeholder="000.000.000-00" />
            </div>
            <Button className="w-full" onClick={() => cardPay.mutate()} disabled={cardPay.isPending}>
              {cardPay.isPending ? "Processando pagamento..." : `Pagar R$ ${price.toFixed(2).replace(".", ",")}`}
            </Button>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

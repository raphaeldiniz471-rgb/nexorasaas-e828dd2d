import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, Loader2, QrCode, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { createCreditPix, checkCreditPayment } from "@/lib/mp.functions";
import { CreditCapsule } from "./credit-capsule";

export type CreditSelection = {
  packageId?: string;
  credits: number;
  amount: number;
};

type PixState = "ready" | "creating" | "waiting" | "confirmed" | "expired" | "cancelled" | "error";

function publicStatus(status: string): PixState {
  if (status === "approved") return "confirmed";
  if (status === "cancelled" || status === "cancelled_by_user") return "cancelled";
  if (status === "expired") return "expired";
  if (status === "rejected") return "error";
  return "waiting";
}

export function CreditPixDialog({
  selection,
  onOpenChange,
  onPaid,
}: {
  selection: CreditSelection | null;
  onOpenChange: (open: boolean) => void;
  onPaid: () => void;
}) {
  const createPix = useServerFn(createCreditPix);
  const checkPix = useServerFn(checkCreditPayment);
  const [pix, setPix] = useState<{ paymentId: string; qrCodeBase64: string | null; qrCode: string | null; expiresAt: string | null } | null>(null);
  const [status, setStatus] = useState<PixState>("ready");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const create = useMutation({
    mutationFn: async () => {
      if (!selection || selection.credits < 500 || selection.credits > 100_000) throw new Error("Escolha entre 500 e 100.000 créditos.");
      setStatus("creating");
      return createPix({ data: selection.packageId ? { packageId: selection.packageId } : { credits: selection.credits } });
    },
    onSuccess: (data) => {
      setPix({ paymentId: data.paymentId, qrCodeBase64: data.qrCodeBase64, qrCode: data.qrCode, expiresAt: data.expiresAt });
      setStatus(publicStatus(data.status));
    },
    onError: (error: Error) => {
      setStatus("error");
      toast.error(error.message);
    },
  });

  useEffect(() => {
    if (!pix?.paymentId || status !== "waiting") return;
    pollRef.current = setInterval(async () => {
      try {
        const result = await checkPix({ data: { paymentId: pix.paymentId } });
        const next = publicStatus(result.status);
        setStatus(next);
        if (next === "confirmed") {
          if (pollRef.current) clearInterval(pollRef.current);
          toast.success("Pagamento confirmado. Seus créditos já estão disponíveis.");
          onPaid();
        } else if (next !== "waiting" && pollRef.current) {
          clearInterval(pollRef.current);
        }
      } catch {
        // A confirmação continua sendo tentada; o webhook permanece como autoridade.
      }
    }, 5000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [pix?.paymentId, status, checkPix, onPaid]);

  useEffect(() => {
    if (selection) return;
    setPix(null);
    setStatus("ready");
  }, [selection]);

  const copyCode = async () => {
    if (!pix?.qrCode) return;
    await navigator.clipboard.writeText(pix.qrCode);
    toast.success("Código PIX copiado.");
  };

  return (
    <Dialog open={Boolean(selection)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Comprar créditos com PIX</DialogTitle>
          <DialogDescription>O valor é recalculado com segurança antes da cobrança.</DialogDescription>
        </DialogHeader>
        {selection && (
          <div className="space-y-5">
            <div className="grid grid-cols-[112px_1fr] items-center gap-4 rounded-lg border border-border bg-muted/20 p-3">
              <CreditCapsule credits={selection.credits} compact active={status === "waiting" || status === "confirmed"} />
              <div>
                <div className="text-2xl font-bold tabular-nums">{selection.credits.toLocaleString("pt-BR")}</div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">créditos</div>
                <div className="mt-2 text-lg font-semibold">{selection.amount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</div>
              </div>
            </div>

            {status === "ready" && (
              <Button className="h-12 w-full" onClick={() => create.mutate()}>
                <QrCode className="size-4" /> Gerar cobrança PIX
              </Button>
            )}
            {status === "creating" && (
              <div className="flex min-h-36 flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
                <Loader2 className="size-6 animate-spin text-primary" /> Criando cobrança segura…
              </div>
            )}
            {(status === "waiting" || status === "confirmed") && pix && (
              <div className="space-y-4 text-center">
                {pix.qrCodeBase64 && <img src={`data:image/png;base64,${pix.qrCodeBase64}`} alt="QR Code PIX para comprar créditos" className="mx-auto size-56 rounded-lg border border-border bg-foreground p-2" />}
                {pix.qrCode && (
                  <div className="space-y-2 text-left">
                    <label htmlFor="credit-pix-code" className="text-xs text-muted-foreground">PIX copia e cola</label>
                    <div className="flex gap-2">
                      <Input id="credit-pix-code" readOnly value={pix.qrCode} className="min-w-0 text-xs" />
                      <Button variant="outline" size="icon" onClick={copyCode} aria-label="Copiar código PIX"><Copy className="size-4" /></Button>
                    </div>
                  </div>
                )}
                {status === "waiting" ? (
                  <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Aguardando confirmação do PIX</div>
                ) : (
                  <div className="credit-payment-success flex flex-col items-center gap-3 rounded-lg border border-primary/30 bg-primary/10 p-5">
                    <span className="grid size-12 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="size-6" /></span>
                    <strong>Pagamento confirmado</strong>
                    <span className="text-sm text-muted-foreground">Seu saldo foi atualizado automaticamente.</span>
                  </div>
                )}
              </div>
            )}
            {(status === "expired" || status === "cancelled" || status === "error") && (
              <div className="space-y-4 rounded-lg border border-destructive/30 bg-destructive/10 p-5 text-center">
                <TriangleAlert className="mx-auto size-6 text-destructive" />
                <p className="font-medium">{status === "expired" ? "Esta cobrança PIX expirou." : status === "cancelled" ? "Esta cobrança foi cancelada." : "Não foi possível concluir a cobrança."}</p>
                <Button variant="outline" onClick={() => { setPix(null); setStatus("ready"); }}>Tentar novamente</Button>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
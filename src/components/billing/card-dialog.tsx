import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { getCardFormConfig, updateMyCard } from "@/lib/billing-subscription.functions";
import {
  onlyDigits, maskCardNumber, maskExpiry, maskCpf,
  luhnValid, cpfValid, expiryValid,
} from "@/lib/card-format";

export function CardDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const qc = useQueryClient();
  const fetchCfg = useServerFn(getCardFormConfig);
  const saveCard = useServerFn(updateMyCard);
  const { data: cfg } = useQuery({ queryKey: ["card-form-config"], queryFn: () => fetchCfg(), enabled: open, retry: false });

  const [number, setNumber] = useState("");
  const [name, setName] = useState("");
  const [exp, setExp] = useState("");
  const [cvv, setCvv] = useState("");
  const [doc, setDoc] = useState("");

  const submit = useMutation({
    mutationFn: async () => {
      const publicKey = cfg?.publicKey;
      if (!publicKey) throw new Error("Pagamentos indisponíveis no momento.");
      if (!luhnValid(number)) throw new Error("Número do cartão inválido.");
      if (!expiryValid(exp)) throw new Error("Validade inválida ou vencida (MM/AA).");
      if (onlyDigits(cvv).length < 3) throw new Error("CVV inválido.");
      if (!cpfValid(doc)) throw new Error("CPF inválido.");
      if (name.trim().split(/\s+/).length < 2) throw new Error("Informe o nome completo como está no cartão.");
      const [mm, yy] = exp.split("/").map((s) => s.trim());
      if (!mm || !yy) throw new Error("Validade inválida (MM/AA).");
      const res = await fetch(`https://api.mercadopago.com/v1/card_tokens?public_key=${encodeURIComponent(publicKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          card_number: onlyDigits(number),
          expiration_month: Number(mm),
          expiration_year: Number(yy.length === 2 ? `20${yy}` : yy),
          security_code: onlyDigits(cvv),
          cardholder: { name: name.trim(), identification: { type: "CPF", number: onlyDigits(doc) } },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.id) throw new Error(json?.message ?? "Não foi possível validar o cartão.");
      return saveCard({ data: { cardTokenId: json.id as string, paymentMethod: "credit_card" } });
    },
    onSuccess: () => {
      toast.success("Cartão salvo com sucesso");
      qc.invalidateQueries({ queryKey: ["profile-billing"] });
      setNumber(""); setName(""); setExp(""); setCvv(""); setDoc("");
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cartão do plano</DialogTitle>
          <DialogDescription>Os dados são enviados diretamente ao provedor de pagamento.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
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
              <Input inputMode="numeric" autoComplete="cc-csc" value={cvv} onChange={(e) => setCvv(onlyDigits(e.target.value).slice(0, 4))} placeholder="123" />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>CPF do titular</Label>
            <Input inputMode="numeric" value={doc} onChange={(e) => setDoc(maskCpf(e.target.value))} placeholder="000.000.000-00" />
          </div>
          <Button onClick={() => submit.mutate()} disabled={submit.isPending}>
            {submit.isPending ? "Salvando..." : "Salvar cartão"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

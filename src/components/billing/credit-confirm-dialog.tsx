import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";

export type CreditEstimate = {
  name: string;
  cost: number;
  balance: number;
  balanceAfter: number;
  sufficient: boolean;
  unlimited: boolean;
  nextResetAt?: string;
};

function hoursUntil(iso?: string): number {
  if (!iso) return 0;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 3_600_000));
}

/** Confirmação obrigatória antes de ações que consomem créditos. */
export function CreditConfirmDialog({
  estimate,
  onConfirm,
  onCancel,
}: {
  estimate: CreditEstimate | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const open = !!estimate && !estimate.unlimited;
  const insufficient = !!estimate && !estimate.sufficient;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onCancel(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{insufficient ? "Você ficou sem créditos." : "Confirmar uso de créditos"}</DialogTitle>
          <DialogDescription>
            {insufficient
              ? "Compre créditos para continuar criando."
              : `Esta ação utilizará aproximadamente ${estimate?.cost ?? 0} créditos.`}
          </DialogDescription>
        </DialogHeader>

        {estimate && (
          <div className="space-y-1 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Ação</span><span>{estimate.name}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Saldo atual</span><span>⚡ {estimate.balance}</span></div>
            {!insufficient && (
              <div className="flex justify-between"><span className="text-muted-foreground">Saldo após</span><span>⚡ {estimate.balanceAfter}</span></div>
            )}
            {insufficient && (
              <p className="pt-2 text-xs text-muted-foreground">
                Seus créditos gratuitos serão renovados em {hoursUntil(estimate.nextResetAt)} horas.
              </p>
            )}
          </div>
        )}

        <DialogFooter className="gap-2">
          {insufficient ? (
            <>
              <Button asChild variant="outline"><Link to="/planos">Ver planos</Link></Button>
              <Button asChild className="bg-gradient-to-r from-violet-500 to-blue-500"><Link to="/creditos">Comprar créditos</Link></Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={onCancel}>Cancelar</Button>
              <Button onClick={onConfirm} className="bg-gradient-to-r from-violet-500 to-blue-500">Continuar</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

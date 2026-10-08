import { useState } from "react";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Cartão de 2 campos para chaves de API dentro do chat (não bloqueia a criação). */
export function ApiKeyCard({ onSave }: { onSave: (pub: string, secret: string) => void }) {
  const [pub, setPub] = useState("");
  const [sec, setSec] = useState("");
  const [show, setShow] = useState(false);
  const [sent, setSent] = useState(false);
  if (sent) return <p className="mt-3 text-xs text-primary">Chave enviada com segurança. Estou testando a conexão.</p>;
  return (
    <div className="mt-3 space-y-2 rounded-lg border border-border bg-background/60 p-3 whitespace-normal">
      <div className="flex items-center gap-2 text-xs font-semibold text-foreground"><KeyRound className="h-3.5 w-3.5" /> Conectar serviço</div>
      <Input placeholder="Chave pública / ID (opcional)" value={pub} onChange={(e) => setPub(e.target.value)} />
      <div className="relative">
        <Input type={show ? "text" : "password"} placeholder="Chave secreta / token de acesso" value={sec} onChange={(e) => setSec(e.target.value)} className="pr-9" />
        <button type="button" aria-label={show ? "Ocultar" : "Mostrar"} onClick={() => setShow(!show)} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground">
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      <Button size="sm" className="w-full" disabled={!sec.trim()} onClick={() => { onSave(pub.trim(), sec.trim()); setSent(true); }}>Salvar chave</Button>
    </div>
  );
}

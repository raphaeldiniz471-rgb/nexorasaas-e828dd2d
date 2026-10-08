import { useState } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Opções clicáveis dentro do balão + campo para outro serviço não listado. */
export function OptionsCard({ options, onPick }: { options: string[]; onPick: (v: string) => void }) {
  const [other, setOther] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  if (sent) return <p className="mt-3 text-xs text-primary">Resposta enviada: {sent}</p>;
  const pick = (v: string) => { if (!v.trim()) return; setSent(v.trim()); onPick(v.trim()); };
  return (
    <div className="mt-3 space-y-2 whitespace-normal">
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <Button key={o} size="sm" variant="outline" onClick={() => pick(o)}>{o}</Button>
        ))}
      </div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); pick(other); }}>
        <Input placeholder="Outro serviço ou integração..." value={other} onChange={(e) => setOther(e.target.value)} />
        <Button type="submit" size="icon" disabled={!other.trim()} aria-label="Enviar"><Send className="h-4 w-4" /></Button>
      </form>
    </div>
  );
}

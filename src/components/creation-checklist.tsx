import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { creationManifest, creationPercent, creationStep, creationTitle } from "@/lib/ai-builder/creation-manifest";

export function CreationChecklist({ prompt, status }: { prompt: string; status?: string }) {
  const [start] = useState(() => Date.now());
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSec((Date.now() - start) / 1000), 500);
    return () => clearInterval(t);
  }, [start]);
  const steps = creationManifest(prompt);
  const cur = creationStep(sec);
  const pct = creationPercent(sec);
  return (
    <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm">
      <p className="mb-3 font-medium text-foreground">{creationTitle(prompt)}</p>
      <ul className="space-y-2.5">
        {steps.map((item, i) => {
          const done = i < cur;
          const active = i === cur;
          return (
            <li key={item} className={`flex items-center gap-2.5 transition-colors ${done ? "text-foreground" : active ? "font-medium text-foreground" : "text-muted-foreground/60"}`}>
              {done ? (
                <span className="grid h-5 w-5 place-items-center rounded-full bg-primary text-primary-foreground animate-scale-in"><Check className="h-3 w-3" /></span>
              ) : active ? (
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              ) : (
                <span className="h-5 w-5 rounded-full border border-muted-foreground/30" />
              )}
              {item}
            </li>
          );
        })}
      </ul>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 flex justify-between text-xs text-muted-foreground">
        <span className="truncate">{status || "Isso pode levar alguns segundos."}</span>
        <span>{pct}%</span>
      </p>
    </div>
  );
}

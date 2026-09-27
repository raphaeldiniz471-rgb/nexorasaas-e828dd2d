import { humanizeState } from "@/lib/assistant/humanize";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { GraduationCap, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { eduList, eduStart } from "@/lib/education/education.functions";

export const Route = createFileRoute("/_authenticated/estudos/")({
  head: () => ({
    meta: [
      { title: "Estudos — Nexora" },
      { name: "description", content: "Seu professor particular adaptativo: diagnóstico, plano, aulas, exercícios e simulados." },
      { property: "og:title", content: "Estudos — Nexora" },
      { property: "og:description", content: "Aprendizagem adaptativa com a inteligência da Nexora." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StudiesPage,
});

function StudiesPage() {
  const [goal, setGoal] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const list = useServerFn(eduList);
  const start = useServerFn(eduStart);
  const q = useQuery({ queryKey: ["edu-journeys"], queryFn: () => list() });

  async function submit() {
    if (goal.trim().length < 3) return toast.error("Diga o que você quer estudar.");
    setBusy(true);
    try {
      const r = await start({ data: { message: goal } });
      navigate({ to: "/estudos/$id", params: { id: r.journeyId } });
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4">
      <div className="flex items-center gap-2"><GraduationCap className="h-6 w-6 text-primary" /><h1 className="text-2xl font-semibold">Estudos</h1></div>
      <div className="rounded-xl border bg-card p-4 space-y-3">
        <p className="text-sm text-muted-foreground">O que você quer aprender ou para qual prova quer se preparar?</p>
        <div className="flex gap-2">
          <Input value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Ex.: Quero me preparar para a Guarda Municipal" onKeyDown={(e) => e.key === "Enter" && submit()} />
          <Button onClick={submit} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Começar"}</Button>
        </div>
      </div>
      <div className="space-y-2">
        {q.isLoading && <Loader2 className="h-5 w-5 animate-spin" />}
        {(q.data ?? []).map((j) => (
          <Link key={j.id} to="/estudos/$id" params={{ id: j.id }} className="block rounded-xl border bg-card p-4 hover:bg-muted/40">
            <div className="font-medium">{j.goal}</div>
            <div className="text-xs text-muted-foreground">{j.category} · {j.study_minutes} min estudados · {humanizeState(j.state)}</div>
          </Link>
        ))}
        {q.data && !q.data.length && <p className="text-sm text-muted-foreground">Nenhuma jornada ainda.</p>}
      </div>
    </div>
  );
}

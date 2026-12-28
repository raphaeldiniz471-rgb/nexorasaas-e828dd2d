import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { submitComponentFeedback } from "@/lib/saas-evolution.functions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ThumbsUp, ThumbsDown } from "lucide-react";
import { toast } from "sonner";

const NEGATIVE_REASONS = [
  "informação difícil de encontrar",
  "layout confuso",
  "falta funcionalidade",
  "está lento",
  "erro ao usar",
];

type Props = {
  projectId: string;
  component: string;
  page?: string;
  flow?: string;
  module?: string;
  version?: string;
};

/** Coleta de feedback por página / componente / fluxo / módulo. */
export function ComponentFeedback({ projectId, component, page, flow, module, version }: Props) {
  const send = useServerFn(submitComponentFeedback);
  const [open, setOpen] = useState(false);
  const [reasons, setReasons] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [done, setDone] = useState(false);

  const mutation = useMutation({
    mutationFn: (payload: { sentiment: "positive" | "negative"; reasons: string[]; comment: string }) =>
      send({
        data: {
          projectId,
          component,
          page,
          flow,
          module,
          version,
          sentiment: payload.sentiment,
          reasons: payload.reasons,
          comment: payload.comment || null,
        },
      }),
    onSuccess: () => {
      setDone(true);
      setOpen(false);
      toast.success("Obrigado pelo feedback!");
    },
    onError: () => toast.error("Não foi possível registrar o feedback."),
  });

  if (done) return <p className="text-xs text-muted-foreground">Feedback registrado.</p>;

  return (
    <div className="rounded-lg border border-border/60 p-3">
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">Esta tela ajudou você?</span>
        <Button
          size="sm"
          variant="ghost"
          aria-label="Gostei"
          onClick={() => mutation.mutate({ sentiment: "positive", reasons: [], comment: "" })}
        >
          <ThumbsUp className="size-4" />
        </Button>
        <Button size="sm" variant="ghost" aria-label="Não gostei" onClick={() => setOpen((v) => !v)}>
          <ThumbsDown className="size-4" />
        </Button>
      </div>

      {open ? (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-2">
            {NEGATIVE_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() =>
                  setReasons((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]))
                }
                className={`rounded-full border px-3 py-1 text-xs transition ${
                  reasons.includes(r)
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border/60 text-muted-foreground"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <Textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Conte o que atrapalhou (opcional)"
            rows={2}
          />
          <Button
            size="sm"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate({ sentiment: "negative", reasons, comment })}
          >
            Enviar feedback
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export default ComponentFeedback;

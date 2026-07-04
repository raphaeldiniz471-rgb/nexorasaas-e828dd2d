import { createFileRoute, notFound } from "@tanstack/react-router";
import { CheckCircle2, MessageCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { waPublicThankYou } from "@/lib/whatsapp.functions";

export const Route = createFileRoute("/obrigado/$queueId")({
  head: () => ({
    meta: [
      { title: "Obrigado pela sua compra 💚" },
      { name: "description", content: "Recebemos sua compra. Fale conosco no WhatsApp." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Obrigado pela sua compra 💚" },
      { property: "og:description", content: "Recebemos sua compra. Fale conosco no WhatsApp." },
    ],
  }),
  loader: async ({ params }) => {
    const res = await waPublicThankYou({ data: { queue_id: params.queueId } });
    if (!res.found) throw notFound();
    return res;
  },
  errorComponent: () => (
    <div className="min-h-screen grid place-items-center p-6">
      <p className="text-muted-foreground">Não foi possível carregar esta página.</p>
    </div>
  ),
  notFoundComponent: () => (
    <div className="min-h-screen grid place-items-center p-6">
      <p className="text-muted-foreground">Compra não encontrada.</p>
    </div>
  ),
  component: ThankYouPage,
});

function ThankYouPage() {
  const data = Route.useLoaderData();
  if (!data.found) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-500/10 via-background to-background flex items-center justify-center p-6">
      <Card className="w-full max-w-lg p-8 text-center space-y-6 border-emerald-500/20 shadow-xl">
        <div className="mx-auto h-16 w-16 rounded-full bg-emerald-500/15 grid place-items-center">
          <CheckCircle2 className="h-9 w-9 text-emerald-500" />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-center gap-2 text-emerald-500 text-xs uppercase tracking-widest font-semibold">
            <Sparkles className="h-3 w-3" /> Compra confirmada
          </div>
          <h1 className="text-3xl font-bold">Obrigado, {data.first_name}!</h1>
          {data.product && (
            <p className="text-muted-foreground">
              Recebemos sua compra de <span className="font-medium text-foreground">{data.product}</span>.
            </p>
          )}
        </div>

        <div className="rounded-lg bg-muted/50 border border-border/50 p-4 text-left">
          <div className="text-xs text-muted-foreground mb-2 font-medium">Mensagem da equipe</div>
          <pre className="whitespace-pre-wrap text-sm font-sans">{data.message}</pre>
        </div>

        {data.wa_link ? (
          <Button asChild size="lg" className="w-full bg-emerald-500 hover:bg-emerald-600 text-white">
            <a href={data.wa_link} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="h-5 w-5 mr-2" />
              Falar no WhatsApp
            </a>
          </Button>
        ) : (
          <p className="text-xs text-muted-foreground">
            Nossa equipe entrará em contato em instantes pelo WhatsApp.
          </p>
        )}

        {data.company_name && (
          <p className="text-xs text-muted-foreground pt-2 border-t border-border/40">
            — {data.company_name}
          </p>
        )}
      </Card>
    </div>
  );
}

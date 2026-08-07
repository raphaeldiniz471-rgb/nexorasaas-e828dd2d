import { Link, createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { Sparkles } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background p-4 text-center">
      <div className="max-w-3xl space-y-6">
        <div className="flex justify-center mb-8">
           <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-primary to-accent grid place-items-center shadow-lg glow">
            <Sparkles className="h-10 w-10 text-primary-foreground" />
          </div>
        </div>
        <h1 className="text-5xl font-extrabold tracking-tight sm:text-7xl text-gradient">
          Nexora
        </h1>
        <p className="text-xl text-muted-foreground max-w-lg mx-auto leading-relaxed">
          {t("dashboard.title")} — Sistema Global de Idioma + Tema
        </p>
        <div className="flex flex-wrap justify-center gap-4 mt-10">
          <Button asChild size="lg" className="rounded-full px-8 py-6 text-lg font-bold">
            <Link to="/dashboard">Entrar na Plataforma</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

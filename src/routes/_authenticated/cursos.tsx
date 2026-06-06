import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell } from "@/components/page-shell";
import { GraduationCap, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/_authenticated/cursos")({
  component: () => (
    <PageShell title="Nexora Academy" description="Formação completa em criação de sites, IA, marketing e finanças.">
      <Link to="/area" className="card-premium rounded-xl p-6 flex items-center justify-between hover:border-primary/40">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-primary/10 grid place-items-center">
            <GraduationCap className="h-5 w-5 text-primary" />
          </div>
          <div>
            <div className="font-semibold">Acessar área de cursos</div>
            <div className="text-sm text-muted-foreground">20 módulos · 22-25h · Criação de sites com IA</div>
          </div>
        </div>
        <ArrowRight className="h-5 w-5 text-muted-foreground" />
      </Link>
    </PageShell>
  ),
});

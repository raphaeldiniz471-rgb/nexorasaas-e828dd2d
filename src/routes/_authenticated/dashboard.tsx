import { createFileRoute, Link } from '@tanstack/react-router';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Rocket, Globe, Zap, Sparkles, BarChart3, Users, MessageSquare } from 'lucide-react';

export const Route = createFileRoute('/_authenticated/dashboard')({
  component: DashboardComponent,
});

function DashboardComponent() {
  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Bem-vindo à Nexora. O que vamos criar hoje?</p>
        </div>
        <Button asChild size="sm" className="gap-2 bg-gradient-to-r from-primary to-accent">
          <Link to="/ai-builder">
            <Rocket className="h-4 w-4" />
            Criar novo projeto
          </Link>
        </Button>
      </header>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Projetos" value="24" desc="+8,1% este mês" icon={Rocket} color="text-blue-400" />
        <StatCard title="Domínios" value="12" desc="8 ativos" icon={Globe} color="text-emerald-400" />
        <StatCard title="Créditos" value="1.250" desc="Nexora Credits" icon={Zap} color="text-amber-400" />
        <StatCard title="Leads" value="482" desc="+12% nas últimas 24h" icon={Users} color="text-violet-400" />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              Atividade do Pipeline
            </CardTitle>
          </CardHeader>
          <CardContent className="h-[240px] flex items-center justify-center text-muted-foreground border-t border-border/40">
            <div className="text-center space-y-2">
              <Sparkles className="h-8 w-8 mx-auto opacity-20" />
              <p className="text-sm">Seus projetos em tempo real aparecerão aqui.</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageSquare className="h-5 w-5 text-accent" />
              Sugestões da IA
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-3 rounded-lg bg-muted/30 border border-border/40 text-xs leading-relaxed">
              "Você tem 3 sites aguardando publicação. Gostaria de revisar os domínios?"
            </div>
            <div className="p-3 rounded-lg bg-muted/30 border border-border/40 text-xs leading-relaxed">
              "O nicho 'Educação' está com alta conversão. Que tal criar uma landing para o seu curso?"
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, desc, icon: Icon, color }: any) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className={`h-4 w-4 ${color}`} />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        <p className="text-xs text-muted-foreground">{desc}</p>
      </CardContent>
    </Card>
  );
}


import { createFileRoute } from '@tanstack/react-router';
import { executeStressTestCommand } from '@/lib/stress-test-orchestrator.functions';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Play, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export const Route = createFileRoute('/')({
  component: StressTestDashboard,
});

function StressTestDashboard() {
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<any>(null);

  const startTest = async () => {
    setLoading(true);
    try {
      const res = await executeStressTestCommand({ data: { batchSize: 10 } });
      setResults(res.results);
      toast.success("Stress Test 360° iniciado e lote inicial concluído.");
    } catch (err) {
      toast.error("Erro ao executar Stress Test.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-6">
      <header className="space-y-2 text-center">
        <h1 className="text-3xl font-bold tracking-tight">NEXORA AI BUILDER — STRESS TEST 360°</h1>
        <p className="text-muted-foreground">Execução de 1.000 APPLICATIONS + Validação Forense de Causa Raiz</p>
      </header>

      <div className="flex justify-center">
        <Button 
          size="lg" 
          onClick={startTest} 
          disabled={loading}
          className="gap-2"
        >
          {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />}
          {loading ? "Executando..." : "Iniciar Stress Test 360°"}
        </Button>
      </div>

      {results && (
        <Card className="p-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-green-500" />
            Resultados da Auditoria Forense
          </h2>
          <ScrollArea className="h-[400px] w-full rounded-md border p-4">
            <pre className="text-sm">
              {JSON.stringify(results, null, 2)}
            </pre>
          </ScrollArea>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-4 border-l-4 border-l-blue-500">
          <h3 className="font-medium">Meta: 1.000 Projetos</h3>
          <p className="text-sm text-muted-foreground mt-1">Isolamento total entre Application e SaaS.</p>
        </Card>
        <Card className="p-4 border-l-4 border-l-amber-500">
          <h3 className="font-medium">RLS & Database</h3>
          <p className="text-sm text-muted-foreground mt-1">Validação real de acesso e persistência.</p>
        </Card>
      </div>
    </div>
  );
}

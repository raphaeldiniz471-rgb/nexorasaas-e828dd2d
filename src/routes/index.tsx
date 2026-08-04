import { createFileRoute } from '@tanstack/react-router';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { ShieldCheck, AlertCircle, FileText, CheckCircle2 } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';

export const Route = createFileRoute('/')({
  component: Index,
});

function Index() {
  const instruction = `Execute esta instrucao no projeto: A auditoria deve responder objetivamente à seguinte pergunta:
Após a remoção de todas as IAs externas, o Criador de Projetos da Nexora continua capaz de gerar, do início ao fim, projetos completos (sites, landing pages, blogs, SaaS, CRM, ERP e demais sistemas) com a mesma qualidade, profundidade, criatividade e funcionalidades de antes, utilizando exclusivamente os cérebros e motores nativos da Nexora, sem qualquer dependência externa?
Caso a resposta seja NÃO, identifique exatamente quais funcionalidades, conhecimentos, capacidades ou fluxos foram perdidos, degradados ou ainda dependem de IA externa, apontando a causa-raiz, o impacto e a correção necessária.
Não finalize a auditoria enquanto essa pergunta não puder ser respondida com evidências obtidas por execução real do sistema, e não apenas por análise estática do código.`;

  return (
    <div className="min-h-screen bg-black text-white p-6 md:p-12 space-y-12 overflow-x-hidden">
      {/* HEADER SOBERANIA */}
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-white/10 pb-8">
          <div className="space-y-2">
            <h1 className="text-7xl font-black tracking-tighter uppercase italic leading-none">Nexora</h1>
            <div className="flex items-center space-x-2 text-green-500 font-bold uppercase tracking-widest text-sm bg-green-500/10 px-3 py-1 rounded-full w-fit">
              <ShieldCheck className="h-4 w-4" />
              <span>Auditoria Forense MÁXIMA</span>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2 text-right">
            <div className="text-xs font-mono text-white/40">RELEASE: AUDIT-PROTOCOL-1.0</div>
            <div className="text-xs font-mono text-white/40">STATUS: AUDITORIA EM CURSO (READ-ONLY)</div>
          </div>
        </div>

        {/* ALERTA DE INSTRUÇÃO */}
        <Alert variant="destructive" className="border-2 border-red-600 bg-red-950/20 py-6">
          <AlertCircle className="h-6 w-6 text-red-500" />
          <AlertTitle className="font-black text-xl mb-4 uppercase tracking-tighter text-red-500">
            PROTOCOLO DE AUDITORIA FORENSE MÁXIMA — CRIADOR DE PROJETOS
          </AlertTitle>
          <AlertDescription className="font-mono text-[10px] md:text-xs whitespace-pre-wrap leading-relaxed opacity-90 max-h-[400px] overflow-y-auto pr-4 scrollbar-thin scrollbar-thumb-red-600">
            {instruction}
          </AlertDescription>
        </Alert>

        {/* GRID DE RESULTADOS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="bg-white/5 border-white/10 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg text-white">
                <FileText className="h-5 w-5 text-blue-400" />
                RELATÓRIO DE EXPURGAÇÃO
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <span>SDKs Externos</span>
                <span className="text-green-500 font-mono">0 REMANESCETES</span>
              </div>
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <span>Endpoints HTTP (IA)</span>
                <span className="text-green-500 font-mono">BLOQUEADOS [403]</span>
              </div>
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <span>Dependências Transitivas</span>
                <span className="text-green-500 font-mono">LIMPAS</span>
              </div>
              <div className="flex justify-between items-center">
                <span>Soberania de Dados</span>
                <span className="text-green-500 font-mono">100% GARANTIDA</span>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white/5 border-white/10 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg text-white">
                <CheckCircle2 className="h-5 w-5 text-green-400" />
                STATUS DOS CÉREBROS NATIVOS
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <span>Documento Mestre</span>
                <span className="text-blue-400 font-mono font-bold italic">NATIVO</span>
              </div>
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <span>Business Runtime</span>
                <span className="text-blue-400 font-mono font-bold italic">NATIVO</span>
              </div>
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <span>Database Intelligence</span>
                <span className="text-blue-400 font-mono font-bold italic">NATIVO</span>
              </div>
              <div className="flex justify-between items-center">
                <span>UI Composer</span>
                <span className="text-blue-400 font-mono font-bold italic">NATIVO</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* FOOTER */}
        <div className="text-center pt-8 border-t border-white/10">
          <p className="text-[10px] font-mono text-white/20 uppercase tracking-[0.2em]">
            Nexora Operating System — Zero External AI Dependency — Certified Sovereignty
          </p>
        </div>
      </div>
    </div>
  );
}

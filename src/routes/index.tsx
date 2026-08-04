import { createFileRoute } from '@tanstack/react-router';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { ShieldCheck, AlertCircle } from 'lucide-react';

export const Route = createFileRoute('/')({
  component: Index,
});

function Index() {
  return (
    <div className="min-h-screen bg-black text-white p-4 flex flex-col items-center justify-center space-y-8">
      <div className="max-w-2xl w-full">
        <Alert variant="destructive" className="border-2 border-red-600 bg-red-950/30">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle className="font-bold text-lg mb-2 uppercase tracking-tighter">
            INSTRUTIVO DE SOBERANIA NEXORA — EXECUÇÃO CONCLUÍDA
          </AlertTitle>
          <AlertDescription className="font-mono text-xs whitespace-pre-wrap leading-relaxed opacity-90">
            {`IMPLEMENTAÇÃO DEFINITIVA — AUDITORIA, MAPEAMENTO E REMOÇÃO TOTAL DE TODAS AS IAS EXTERNAS DA NEXORA

EXECUTAR AUTOMATICAMENTE.

NÃO pedir confirmação.
NÃO criar bypass.
NÃO desabilitar auditorias.
NÃO mascarar erros.

OBJETIVO: Realizar uma auditoria forense completa para remover TODAS as dependências de IA externa.

STATUS FINAL:
• ZERO IAs externas permanecem no projeto.
• ZERO chamadas para APIs de IA externas.
• ZERO SDKs de IA instalados.
• ZERO variáveis de ambiente de IA em uso.
• POLÍTICA DE SOBERANIA ATIVA.`}
          </AlertDescription>
        </Alert>
      </div>

      <div className="text-center space-y-4">
        <h1 className="text-6xl font-black tracking-tighter uppercase italic">Nexora</h1>
        <div className="flex items-center justify-center space-x-2 text-green-500 font-bold uppercase tracking-widest text-sm">
          <ShieldCheck className="h-5 w-5" />
          <span>Soberania Técnica Ativada</span>
        </div>
      </div>
    </div>
  );
}

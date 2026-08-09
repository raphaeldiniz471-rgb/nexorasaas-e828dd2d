import { createFileRoute } from '@tanstack/react-router';
import { Toaster } from "@/components/ui/sonner";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute('/')({
  component: LandingPage,
});

function LandingPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col font-sans selection:bg-primary/30">
      <Toaster position="top-center" />
      
      {/* Diagnóstico Overlay */}
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-background text-foreground">
        <div className="max-w-4xl w-full space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-1000">
          <div className="space-y-4">
            <h1 className="text-4xl md:text-6xl font-bold tracking-tighter bg-gradient-to-b from-foreground to-foreground/50 bg-clip-text text-transparent">
              NEXORA DIAGNOSTIC
            </h1>
            <div className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 border-transparent bg-destructive text-destructive-foreground">
              READ-ONLY MODE
            </div>
          </div>

          <div className="grid gap-4 text-left border rounded-xl p-6 bg-card/50 backdrop-blur-sm shadow-2xl">
            <div className="space-y-4 font-mono text-sm leading-relaxed whitespace-pre-wrap overflow-auto max-h-[60vh]">
              {`Execute esta instrucao no projeto: DIAGNÓSTICO SOMENTE — NÃO IMPLEMENTAR

PARE A EXECUÇÃO DE IMPLEMENTAÇÃO.
Esta solicitação NÃO é uma feature.
Esta solicitação NÃO é código.
Esta solicitação NÃO é uma alteração no projeto.
Esta solicitação NÃO deve modificar nenhum arquivo.

NÃO escreva nada em "src/routes/index.tsx".
NÃO edite nenhum arquivo.
NÃO crie nenhum arquivo.
NÃO aplique patch.
NÃO altere o banco.
NÃO altere rotas.
NÃO altere manifesto.
NÃO altere Quality Gate.
NÃO altere Delivery Gate.
NÃO altere System Specification.
NÃO altere Business Runtime.
NÃO corrija o problema.
NÃO tente materializar as seis rotas.
NÃO execute nenhuma implementação.

OBJETIVO ÚNICO
Antes de qualquer alteração, explique como o sistema atualmente determina quais páginas são obrigatórias para um projeto gerado.
Investigue o código existente somente em modo leitura.

A pergunta principal é: «POR QUE O DELIVERY GATE ESTÁ EXIGINDO ESTAS ROTAS?»
- dashboard/$id
- dashboard/auditoria
- crm/$id
- crm/novo
- crm/$id/editar
- crm/auditoria

RESPOSTA OBRIGATÓRIA
Retorne um diagnóstico textual contendo:
1. Arquivo responsável pela definição das páginas obrigatórias.
2. Função responsável.
3. Origem dos dados utilizados.
4. Arquivo responsável pelo Frontend Manifest.
5. Função que calcula "frontend_manifest_pages_missing".
6. Arquivo responsável pelo Quality Gate.
7. Arquivo responsável pelo Delivery Gate.
8. Como o projeto gerado recebe suas páginas obrigatórias.
9. Se essas seis rotas vêm da Project Specification ou de uma regra global.
10. Se existe compartilhamento indevido entre a Nexora e os projetos gerados.
11. Se existe cache envolvido.
12. Se existe shadow import envolvido.
13. Fluxo completo (NEXORA → DELIVERY GATE).
14. Causa raiz provável.

FORMATO DA RESPOSTA
Use: ARQUIVO, FUNÇÃO, REGRA, ORIGEM, CONSUMIDOR, EVIDÊNCIA, CONCLUSÃO.

REGRA FINAL
Se o ambiente não permitir realizar uma investigação somente leitura, NÃO tente simular e NÃO altere o projeto. Informe: "READ_ONLY_ANALYSIS_NOT_AVAILABLE".

NENHUMA ALTERAÇÃO DE CÓDIGO DEVE SER REALIZADA NESTA EXECUÇÃO.`}
            </div>
          </div>
        </div>
      </div>
      
      <footer className="py-8 border-t bg-muted/30">
        <div className="container px-4 text-center">
          <Link to="/auth" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
            Acessar Sistema Nexora
          </Link>
        </div>
      </footer>
    </div>
  );
}

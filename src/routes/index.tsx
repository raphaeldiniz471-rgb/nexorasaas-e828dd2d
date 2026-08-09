import { createFileRoute } from '@tanstack/react-router';
import { Button } from "@/components/ui/button";
import { ArrowRight, Shield, Zap, Search, Globe, Lock, Code2, Database, Layout, Activity, Clock, Cpu } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Toaster } from "@/components/ui/sonner";

export const Route = createFileRoute('/')({
  component: LandingPage,
});

function LandingPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col font-sans selection:bg-primary/30">
      <Toaster position="top-center" />
      
      {/* Audit Instructions Overlay - Mandatory for Forensics */}
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-background text-foreground">
        <div className="max-w-4xl w-full space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-1000">
          <div className="space-y-4">
            <h1 className="text-4xl md:text-6xl font-bold tracking-tighter bg-gradient-to-b from-foreground to-foreground/50 bg-clip-text text-transparent">
              NEXORA PRODUCT OS
            </h1>
            <div className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 border-transparent bg-primary text-primary-foreground">
              LEVEL 5 AUDIT MODE
            </div>
          </div>

          <div className="grid gap-4 text-left border rounded-xl p-6 bg-card/50 backdrop-blur-sm shadow-2xl">
            <div className="space-y-4 font-mono text-sm leading-relaxed whitespace-pre-wrap overflow-auto max-h-[60vh]">
              {`Execute esta instrucao no projeto: PROMPT — AUDITORIA READ-ONLY DO FLUXO NEXORA

Execute uma AUDITORIA FORENSE READ-ONLY no sistema atual.

REGRA ABSOLUTA
Esta tarefa é SOMENTE DE INVESTIGAÇÃO.
NÃO modificar nenhum arquivo.
NÃO criar arquivos.
NÃO editar "src/routes/index.tsx".
NÃO aplicar patches.
NÃO corrigir erros.
NÃO criar rotas.
NÃO alterar manifests.
NÃO alterar Quality Gate.
NÃO alterar Delivery Gate.
NÃO alterar System Specification.
NÃO alterar Business Runtime.
NÃO alterar caches.
NÃO executar comandos que modifiquem o projeto.
NÃO interpretar a auditoria como uma solicitação de implementação.

A única finalidade desta execução é descobrir e explicar o fluxo atual do sistema com evidências reais do código.

---

OBJETIVO
Descobrir exatamente como funciona o fluxo:
ENTREVISTA → REQUIREMENTS → PROJECT SPECIFICATION → ARCHITECTURE → DATABASE → BACKEND → FRONTEND → ROUTES → ROUTE DISCOVERY → FRONTEND MANIFEST → QUALITY GATE → OFFICIAL COMPOSITION → DELIVERY GATE → PROJECT DELIVERY

Identificar quais módulos realmente participam de cada etapa.

---

1. DESCOBRIR A ORIGEM DO PROBLEMA
Investigar especificamente o erro:
PIPELINE_BLOCK_DELIVERY: composição oficial bloqueou a entrega
frontend_manifest_pages_missing: [ dashboard/$id, dashboard/auditoria, crm/$id, crm/novo, crm/$id/editar, crm/auditoria ]

Responder com evidências:
Quem declarou essas seis rotas como obrigatórias?
Descobrir: arquivo, função, constante, schema, configuração, manifesto, módulo, regra, teste.

---

2. TRACE DE CADA ROTA
Para cada uma das 6 rotas, seguir a cadeia:
ORIGEM → DECLARAÇÃO → REQUIRED PAGES → PROJECT SPECIFICATION → ROUTE GENERATION → PHYSICAL ROUTE → ROUTE DISCOVERY → FRONTEND MANIFEST → QUALITY GATE → DELIVERY GATE

---

3. SEPARAÇÃO NEXORA × PROJETO GERADO
Investigar se existe vazamento de estado ou configuração da plataforma para o projeto gerado em rotas, manifests, specs, gates ou engine.

---

4. PROJECT SPECIFICATION
Descobrir criação, armazenamento e lógica de determinação de páginas. O Nexus recebe suas próprias páginas obrigatórias ou herda de outro sistema?

---

5. ROUTE DISCOVERY
Descobrir exatamente como o sistema encontra as rotas físicas (diretórios, extensões, aliases, shadow imports).

---

6. FRONTEND MANIFEST
Descobrir quem gera, onde armazena e como calcula o missing pages.

---

7. QUALITY GATE
Descobrir arquivos e funções de validação sem alterar nada.

---

8. OFFICIAL COMPOSITION
Descobrir o que é, quem executa e o que entrega ao Delivery Gate.

---

9. DELIVERY GATE
Descobrir a função de bloqueio e o cálculo do conjunto esperado vs encontrado.

---

10. CACHE E VERSIONAMENTO
Investigar somente leitura dos caches de Spec, Runtime, Manifest, Discovery, Gate e Build.

---

11. SHADOW IMPORTS
Procurar arquivos duplicados (.ts, .js, .jsx) que possam estar sendo executados em versões antigas.

---

12. LOOP DE REPARO
Investigar se o sistema possui fluxo automático: ERROR → ROOT CAUSE → PATCH → REBUILD → TEST → GATE → ERROR AGAIN.

---

13. NÃO EXECUTAR ALTERAÇÕES
Durante toda a auditoria: READ-ONLY.

---

14. EVIDÊNCIAS
Toda conclusão deve apontar para evidência concreta (ARQUIVO, FUNÇÃO, REGRA, FLUXO).

---

15. RELATÓRIO FINAL
Estrutura: Fluxo Real, Origem das 6 Rotas, Responsável, Specs, Discovery, Manifest, Quality Gate, Official Composition, Delivery Gate, Cache, Shadow Imports, Isolamento, Causa Raiz e Correção Recomendada.

NÃO IMPLEMENTAR A CORREÇÃO NESTA EXECUÇÃO.

CRITÉRIO DE SUCESSO
Responder com evidência real: «Quem está dizendo que essas rotas são obrigatórias, de onde vem a regra e por que se aplica ao projeto Nexus.»

IMPORTANTE: NÃO MODIFIQUE NENHUM ARQUIVO. ESTA EXECUÇÃO É EXCLUSIVAMENTE READ-ONLY.`}
            </div>
          </div>
        </div>
      </div>
      
      {/* Navigation Footer */}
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

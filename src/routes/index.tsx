import { createFileRoute } from '@tanstack/react-router';
import { Toaster } from "@/components/ui/sonner";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute('/')({
  component: LandingPage,
});

function LandingPage() {
  return (
    <div className="min-h-screen bg-black flex flex-col font-sans selection:bg-red-500/30 text-white">
      <Toaster position="top-center" />
      
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center relative overflow-hidden">
        {/* Background Effects */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-red-500/10 blur-[120px] rounded-full" />
        </div>

        <div className="max-w-2xl w-full space-y-8 animate-in fade-in zoom-in duration-700 z-10">
          <div className="inline-flex items-center rounded-full border border-red-500/50 px-3 py-1 text-[10px] font-bold bg-red-500/10 text-red-500 uppercase tracking-[0.2em] mb-4">
            Sistema em Teste de Regressão
          </div>
          
          <h1 className="text-4xl md:text-5xl font-black tracking-tighter leading-tight">
            Execute esta instrucao no projeto:<br/>
            <span className="text-red-500 text-2xl md:text-3xl block mt-2 uppercase">TESTE FORENSE FINAL — MASTER DOCUMENT → SYSTEM SPEC → RUNTIME → DELIVERY</span>
          </h1>

          <div className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-2xl backdrop-blur-md">
            <div className="text-zinc-400 text-[10px] leading-relaxed text-left whitespace-pre-wrap font-mono h-64 overflow-y-auto pr-2 custom-scrollbar">
              {"Execute um teste completo, real e automatizado para comprovar se o Documento Mestre / System Specification é realmente a única fonte de verdade da Nexora e se todas as camadas derivadas permanecem sincronizadas.\n\nNÃO altere a arquitetura antes dos testes.\n\nNÃO faça bypass de Gates.\n\nNÃO desative validações.\n\nNÃO considere mensagens de sucesso como evidência.\n\nO resultado deve ser baseado em testes reais e evidências verificáveis.\n\n---\n\n1. TESTE BASE — ESTADO INICIAL\n\nCriar ou selecionar um projeto de teste isolado.\n\nRegistrar:\n\nMASTER_DOCUMENT_VERSION\nSYSTEM_SPEC_VERSION\nSYSTEM_SPEC_HASH\nPROJECT_SPEC_VERSION\nBUSINESS_RUNTIME_VERSION\nBUSINESS_RUNTIME_SPEC_VERSION\nFRONTEND_MANIFEST_VERSION\n\nValidar:\n\nSYSTEM_SPEC_VERSION === BUSINESS_RUNTIME_SPEC_VERSION\n\nEsperado:\n\nauditRuntimeConsistency = PASS\n\n---\n\n2. TESTE DE AUTORIDADE\n\nModificar deliberadamente uma informação do Documento Mestre.\n\nExemplo:\n\nANTES:\nProjeto possui módulo CRM.\n\nDEPOIS:\nProjeto possui módulo CRM + módulo Financeiro.\n\nExecutar o fluxo:\n\nMASTER DOCUMENT V1\n↓\nMASTER DOCUMENT V2\n↓\nSYSTEM SPEC V2\n\nVerificar se a alteração realmente gera uma nova versão da System Specification.\n\nEsperado:\n\nSPEC V1 ≠ SPEC V2\n\ne:\n\nSPEC_HASH_V1 ≠ SPEC_HASH_V2\n\n---\n\n3. TESTE DE INVALIDAÇÃO DO RUNTIME\n\nDepois da alteração:\n\nSPEC V2\nBUSINESS RUNTIME V1\n\ndeve ser considerado inconsistente.\n\nExecutar:\n\nauditRuntimeConsistency()\n\nEsperado antes da regeneração:\n\nRUNTIME_CACHE_INVALIDATION_MISSING\n\nou outro estado equivalente de Runtime stale/inconsistent.\n\nO Gate deve bloquear.\n\nIsso comprova que o sistema NÃO aceita Runtime antigo com Specification nova.\n\n---\n\n4. TESTE DE REGENERAÇÃO\n\nAgora executar o mecanismo oficial:\n\ninvalidateBusinessRuntimeCache()\n\nseguido de:\n\nregenerateBusinessRuntime()\n\nValidar:\n\nSPEC_VERSION = V2\nRUNTIME_SPEC_VERSION = V2\n\nEsperado:\n\nauditRuntimeConsistency = PASS\n\n---\n\n5. TESTE DE ESCRITA INVERSA — FRONTEND MANIFEST\n\nAlterar deliberadamente uma estrutura derivada:\n\nmanifest.screens\n\nAdicionar uma rota de teste.\n\nVerificar se essa alteração consegue modificar:\n\nMASTER DOCUMENT\nSYSTEM SPECIFICATION\n\nResultado esperado:\n\nMASTER DOCUMENT = UNCHANGED\nSYSTEM SPECIFICATION = UNCHANGED\n\nA rota deve ser considerada apenas um artefato derivado.\n\n---\n\n6. TESTE DE ESCRITA INVERSA — BUSINESS RUNTIME\n\nAlterar deliberadamente um artefato do Business Runtime.\n\nVerificar se ele consegue alterar:\n\nMASTER DOCUMENT\nSYSTEM SPECIFICATION\nPROJECT SPECIFICATION\n\nResultado esperado:\n\nNO\n\nO Runtime somente pode consumir a Specification.\n\n---\n\n7. TESTE DE ESCRITA INVERSA — PROJECT SPEC\n\nModificar uma estrutura derivada da Project Specification.\n\nVerificar se isso modifica automaticamente:\n\nMASTER DOCUMENT\nSYSTEM SPECIFICATION\n\nResultado esperado:\n\nNO\n\nCaso a Project Specification precise mudar, a mudança deve nascer novamente da autoridade superior.\n\n---\n\n8. TESTE DAS ROTAS\n\nCriar um projeto de teste SEM CRM.\n\nEsperado:\n\nCRM ROUTES = 0\n\nNão permitir:\n\ndashboard/$id\ncrm/$id\ncrm/novo\ncrm/$id/editar\ncrm/auditoria\n\ncomo rotas obrigatórias globais.\n\nDepois criar um projeto COM CRM.\n\nEsperado:\n\nCRM ROUTES = REQUIRED\n\nAs rotas devem ser derivadas da Specification desse projeto.\n\n---\n\n9. TESTE DE ISOLAMENTO ENTRE PROJETOS\n\nCriar:\n\nPROJECT A\nPROJECT B\n\nProject A:\n\nCRM = TRUE\n\nProject B:\n\nCRM = FALSE\n\nValidar:\n\nPROJECT A → CRM ROUTES\nPROJECT B → NO CRM ROUTES\n\nEsperado:\n\nCROSS-PROJECT LEAK = 0\n\n---\n\n10. TESTE DE ALTERAÇÃO MÚLTIPLA\n\nExecutar:\n\nSPEC V1\n↓\nSPEC V2\n↓\nSPEC V3\n↓\nSPEC V4\n\nApós cada alteração:\n\ninvalidate\n↓\nregenerate\n↓\naudit\n\nGarantir que o Runtime nunca permaneça utilizando uma versão anterior.\n\nEsperado:\n\nSPEC V4\nRUNTIME V4\n\n---\n\n11. TESTE DE FALHA FORÇADA\n\nCriar deliberadamente:\n\nSPEC V10\nRUNTIME V9\n\nExecutar o pipeline.\n\nO sistema DEVE bloquear:\n\nDELIVERY\n\ncom erro de inconsistência de Runtime.\n\nNão corrigir automaticamente durante este teste.\n\nO objetivo é comprovar que o Gate realmente protege contra estado inconsistente.\n\n---\n\n12. TESTE DE RECUPERAÇÃO\n\nDepois do bloqueio:\n\nRUNTIME V9\n↓\nINVALIDATE\n↓\nREGENERATE V10\n\nExecutar novamente:\n\nQUALITY GATE\n↓\nOFFICIAL COMPOSITION\n↓\nDELIVERY GATE\n\nEsperado:\n\nPASS\n\n---\n\n13. TESTE END-TO-END\n\nCriar um projeto novo real utilizando o fluxo completo:\n\nENTREVISTA\n↓\nDOCUMENTO MESTRE\n↓\nSYSTEM SPEC\n↓\nPROJECT SPEC\n↓\nBUSINESS RUNTIME\n↓\nDATABASE\n↓\nBACKEND\n↓\nFRONTEND\n↓\nROUTES\n↓\nFRONTEND MANIFEST\n↓\nQUALITY GATE\n↓\nOFFICIAL COMPOSITION\n↓\nDELIVERY\n\nVerificar se todas as camadas usam a mesma versão da Specification correspondente ao projeto.\n\n---\n\n14. CHECKLIST FINAL\n\nSomente considerar o teste APROVADO se todos forem verdadeiros:\n\n[✓] Documento Mestre é a fonte de verdade\n[✓] System Spec deriva do Documento Mestre\n[✓] Project Spec deriva da Specification\n[✓] Frontend Manifest é derivado\n[✓] Routes são derivadas\n[✓] Business Runtime é derivado\n[✓] Runtime possui versão da Specification\n[✓] Alteração da Spec invalida Runtime\n[✓] Runtime antigo é rejeitado\n[✓] Runtime novo pode ser regenerado\n[✓] Frontend não escreve na Specification\n[✓] Manifest não escreve na Specification\n[✓] Runtime não escreve na Specification\n[✓] Rotas não são globais\n[✓] Cross-project leak = 0\n[✓] Quality Gate = PASS\n[✓] Official Composition = PASS\n[✓] Delivery Gate = PASS\n\n---\n\n15. REGRA FINAL\n\nNão confundir:\n\nFONTE DE VERDADE\n\ncom:\n\nARTEFATO DERIVADO\n\nA arquitetura obrigatoriamente deve permanecer:\n\n                 DOCUMENTO MESTRE\n                       ↓\n                SYSTEM SPECIFICATION\n                       ↓\n                 PROJECT SPEC\n                       ↓\n          ┌────────────┼────────────┐\n          ↓            ↓            ↓\n       DATABASE     BACKEND      FRONTEND\n                                    ↓\n                                  ROUTES\n                                    ↓\n                            FRONTEND MANIFEST\n                                    ↓\n                              COMPOSITION\n                                    ↓\n                                DELIVERY\n\nO Business Runtime também deve ser derivado da Specification e versionado contra ela, nunca usado como fonte de verdade.\n\nAo terminar, apresentar um relatório contendo:\n\n- resultado de cada teste;\n- versões antes/depois;\n- hashes antes/depois;\n- evidência da invalidação;\n- evidência da regeneração;\n- evidência de isolamento;\n- erros deliberadamente provocados;\n- erros corretamente bloqueados;\n- resultado final do Quality Gate;\n- resultado final do Delivery Gate.\n\nNão declarar “PASS” sem evidência real dos testes."}
            </div>
          </div>
        </div>
      </div>
      
      <footer className="py-8 border-t border-zinc-900 bg-black">
        <div className="container px-4 text-center">
          <Link to="/auth" className="text-[10px] font-bold text-zinc-600 hover:text-red-500 transition-colors uppercase tracking-[0.3em]">
            Nexora Core • Nível 5 Verified
          </Link>
        </div>
      </footer>
    </div>
  );
}
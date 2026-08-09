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
            <span className="text-red-500 text-2xl md:text-3xl block mt-2">ROLLBACK SELETIVO — RESTAURAR DOCUMENTO MESTRE COMO SINGLE SOURCE OF TRUTH</span>
          </h1>

          <div className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-2xl backdrop-blur-md">
            <div className="text-zinc-400 text-[10px] leading-relaxed text-left whitespace-pre-wrap font-mono h-64 overflow-y-auto pr-2 custom-scrollbar">
              {"Faça uma auditoria arquitetural e execute um rollback seletivo para restaurar o Documento Mestre / System Specification como única fonte de verdade da Nexora.\n\nOBJETIVO PRINCIPAL\n\nA arquitetura deve voltar a obedecer:\n\nDOCUMENTO MESTRE\n↓\nSYSTEM SPECIFICATION\n↓\nPROJECT SPECIFICATION\n↓\nDATABASE / BACKEND / FRONTEND\n↓\nROUTES / MANIFEST\n↓\nQUALITY GATE\n↓\nOFFICIAL COMPOSITION\n↓\nDELIVERY\n\nNenhuma camada derivada pode se tornar fonte de verdade ou sobrescrever a System Specification.\n\n---\n\n1. REGRA ABSOLUTA\n\nO Documento Mestre / System Specification é a Single Source of Truth.\n\nAs seguintes estruturas são sempre derivadas:\n\nProject Specification\nFrontend Manifest\nmanifest.screens\nNavigation\nRoutes\nUI Blueprint\nBusiness Runtime\nGenerated Code\nQuality State\nDelivery State\n\nNenhuma delas pode substituir, editar ou sobrescrever silenciosamente o Documento Mestre.\n\n---\n\n2. AUDITORIA ANTES DO ROLLBACK\n\nAntes de modificar qualquer arquivo, localizar todas as alterações recentes relacionadas a:\n\n- System Specification;\n- Documento Mestre;\n- Business Runtime;\n- Frontend Manifest;\n- manifest.screens;\n- Route Manifest;\n- UI Composer;\n- Frontend Engine;\n- Quality Gate;\n- Delivery Gate;\n- runtime invalidation;\n- versionamento;\n- cache;\n- composição oficial.\n\nIdentificar exatamente quais alterações são:\n\nSAFE\n\nREQUIRED\n\nCONFLICTING\n\nUNNECESSARY\n\nNão fazer rollback cego.\n\n---\n\n3. PRESERVAR CORREÇÕES VÁLIDAS\n\nNÃO reverter automaticamente as correções que já demonstraram funcionamento real:\n\nFrontend Manifest\n\nA materialização de:\n\nmanifest.screens\n\ndeve continuar funcionando.\n\nCross-project isolation\n\nManter:\n\nCROSS-PROJECT LEAK = 0\n\nProjetos diferentes não podem compartilhar rotas ou requisitos indevidamente.\n\nPremium Landing\n\nManter as correções que fizeram:\n\nPREMIUM_LANDING = PASS\nENTERPRISE QUALITY = PASS\n\nProject-specific routes\n\nCada projeto deve continuar possuindo somente as rotas derivadas da sua própria especificação.\n\n---\n\n4. RESTAURAR A AUTORIDADE DO DOCUMENTO MESTRE\n\nGarantir explicitamente:\n\nDOCUMENTO MESTRE\n        ↓\nSYSTEM SPECIFICATION\n\nA System Specification deve possuir uma identidade/versionamento determinístico.\n\nExemplo:\n\nSPEC_ID\nSPEC_VERSION\nSPEC_HASH\nUPDATED_AT\n\nQualquer alteração legítima deve gerar uma nova versão.\n\n---\n\n5. PROIBIR ESCRITA INVERSA\n\nImpedir fluxos como:\n\nROUTES\n↓\nSYSTEM SPECIFICATION\n\nFRONTEND MANIFEST\n↓\nSYSTEM SPECIFICATION\n\nmanifest.screens\n↓\nSYSTEM SPECIFICATION\n\nBUSINESS RUNTIME\n↓\nSYSTEM SPECIFICATION\n\nEssas estruturas podem consumir a Specification, mas não podem se tornar sua autoridade.\n\n---\n\n6. FRONTEND MANIFEST\n\nO Frontend Manifest deve continuar sendo derivado:\n\nSYSTEM SPECIFICATION\n↓\nPROJECT SPECIFICATION\n↓\nREQUIRED MODULES\n↓\nREQUIRED PAGES\n↓\nFRONTEND MANIFEST\n\nO Manifest pode materializar:\n\nmanifest.screens\nmanifest.navigation\nmanifest.dashboard\n\nmas nunca deve alterar a Specification original.\n\n---\n\n7. BUSINESS RUNTIME\n\nCorrigir a relação:\n\nSYSTEM SPECIFICATION VERSION\n↓\nBUSINESS RUNTIME VERSION\n\nO Runtime deve declarar qual versão da Specification utilizou.\n\nExemplo:\n\nSPEC_VERSION = V20\nRUNTIME_SPEC_VERSION = V20\n\nSomente nesse estado:\n\nauditRuntimeConsistency = PASS\n\n---\n\n8. INVALIDAÇÃO OBRIGATÓRIA\n\nQuando ocorrer:\n\nSYSTEM SPECIFICATION V20\n→\nSYSTEM SPECIFICATION V21\n\nexecutar automaticamente:\n\nSPEC UPDATE\n↓\nVERSION V21\n↓\nINVALIDATE BUSINESS RUNTIME V20\n↓\nREGENERATE BUSINESS RUNTIME V21\n↓\nVERIFY SPEC_VERSION === RUNTIME_SPEC_VERSION\n↓\nQUALITY GATE\n↓\nDELIVERY GATE\n\nNunca permitir:\n\nSPEC V21\n+\nRUNTIME V20\n\nchegar à composição oficial.\n\n---\n\n9. RUNTIME_CACHE_INVALIDATION_MISSING\n\nManter o bloqueio:\n\nRUNTIME_CACHE_INVALIDATION_MISSING\n\nquando realmente existir inconsistência.\n\nNÃO remover.\n\nNÃO ignorar.\n\nNÃO criar bypass.\n\nNÃO marcar artificialmente como válido.\n\nO objetivo é corrigir a sincronização, não enfraquecer o Gate.\n\n---\n\n10. SEIS ROTAS\n\nNão tratar estas rotas como fonte de verdade:\n\ndashboard/$id\ndashboard/auditoria\ncrm/$id\ncrm/novo\ncrm/$id/editar\ncrm/auditoria\n\nElas devem existir somente quando derivadas da especificação do projeto.\n\nElas não devem ser globais.\n\nElas não devem ser obrigatórias para todos os projetos.\n\nElas não devem substituir o Documento Mestre.\n\n---\n\n11. TESTE DE AUTORIDADE\n\nExecutar:\n\nDOCUMENTO MESTRE V1\n↓\nSPEC V1\n↓\nPROJECT V1\n↓\nMANIFEST V1\n↓\nRUNTIME V1\n\nDepois alterar o Documento Mestre:\n\nDOCUMENTO MESTRE V2\n↓\nSPEC V2\n\nVerificar:\n\nRuntime V1 = INVALID\nManifest V1 = OBSOLETE\n\ne então:\n\nRUNTIME V2\nMANIFEST V2\n\ndevem ser regenerados.\n\n---\n\n12. TESTE DE ESCRITA INVERSA\n\nTentar modificar:\n\nmanifest.screens\n\ne verificar que isso não modifica a System Specification.\n\nTentar modificar:\n\nFrontend Manifest\n\ne verificar que isso não modifica o Documento Mestre.\n\nTentar modificar:\n\nBusiness Runtime\n\ne verificar que isso não modifica a Specification.\n\n---\n\n13. TESTE DE PROJETO\n\nExecutar novamente:\n\nProjeto sem CRM\n\nEsperado:\n\nCRM ROUTES = 0\n\nProjeto com CRM\n\nEsperado:\n\nCRM ROUTES = REQUIRED\n\nNexus\n\nEsperado:\n\nfrontend_manifest_pages_missing = []\n\nAtlas\n\nEsperado:\n\nCROSS-PROJECT LEAK = 0\n\n---\n\n14. TESTE FINAL DE PIPELINE\n\nExecutar o fluxo real:\n\nDOCUMENTO MESTRE\n↓\nSYSTEM SPECIFICATION\n↓\nPROJECT SPECIFICATION\n↓\nBUSINESS RUNTIME\n↓\nDATABASE\n↓\nBACKEND\n↓\nFRONTEND\n↓\nROUTES\n↓\nFRONTEND MANIFEST\n↓\nPREMIUM LANDING\n↓\nQUALITY GATE\n↓\nOFFICIAL COMPOSITION\n↓\nDELIVERY GATE\n\nValidar:\n\n[✓] Master Document is Source of Truth\n[✓] Specification versioned\n[✓] Runtime synchronized\n[✓] Runtime cache invalidation\n[✓] Project isolation\n[✓] Route isolation\n[✓] Frontend Manifest derived\n[✓] Premium Landing valid\n[✓] Quality Gate\n[✓] Official Composition\n[✓] Delivery Gate\n\n---\n\n15. CRITÉRIO DE ROLLBACK\n\nFaça rollback somente nas alterações que violarem a regra:\n\nDOCUMENTO MESTRE\n=\nSINGLE SOURCE OF TRUTH\n\nNão reverta correções válidas de:\n\n- isolamento entre projetos;\n- materialização de \"manifest.screens\";\n- Premium Landing;\n- Enterprise Quality;\n- rotas específicas por projeto.\n\nPreserve tudo que já foi validado, corrigindo apenas a autoridade arquitetural e a sincronização.\n\n---\n\nEXECUÇÃO AUTÔNOMA\n\nExecute a auditoria, identifique as alterações conflitantes, faça o rollback seletivo, corrija a sincronização do Runtime, execute os testes de regressão e valide o pipeline completo.\n\nNão pedir confirmação.\n\nNão fazer rollback indiscriminado.\n\nNão remover Gates.\n\nNão criar bypass.\n\nNão considerar a tarefa concluída apenas porque o erro desapareceu.\n\nA tarefa só estará concluída quando o Documento Mestre voltar a ser a autoridade única e o Runtime, Manifest, Frontend e Backend estiverem sincronizados com sua versão atual."}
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
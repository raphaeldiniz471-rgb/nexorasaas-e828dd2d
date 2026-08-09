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
            Auditoria Forense — Nexora Nível 5
          </div>
          
          <h1 className="text-4xl md:text-5xl font-black tracking-tighter leading-tight">
            Execute esta instrucao no projeto:<br/>
            <span className="text-red-500 text-2xl md:text-3xl block mt-2 uppercase tracking-widest">ROOT-CAUSE FIX — MASTER_DOCUMENT_REQUIRED</span>
          </h1>

          <div className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-2xl backdrop-blur-md">
            <div className="text-zinc-400 text-[10px] leading-relaxed text-left whitespace-pre-wrap font-mono h-64 overflow-y-auto pr-2 custom-scrollbar">
              {"Corrija definitivamente o erro:\n\n\"MASTER_DOCUMENT_REQUIRED: Todo projeto deve possuir um Documento Mestre válido antes da materialização.\"\n\nNão faça bypass, não desative o Gate e não transforme a validação em uma condição falsa de aprovação.\n\nOBJETIVO\n\nGarantir que todo projeto novo criado pelo Nexora tenha automaticamente um Documento Mestre válido antes de qualquer etapa de materialização, sem impedir a geração normal de projetos.\n\nO fluxo correto deve ser:\n\nCREATE PROJECT\n↓\nCREATE MASTER DOCUMENT\n↓\nVALIDATE MASTER DOCUMENT\n↓\nCREATE SYSTEM SPEC\n↓\nMATERIALIZE PROJECT\n↓\nQUALITY GATES\n↓\nDELIVERY\n\nCORREÇÃO OBRIGATÓRIA\n\nInvestigue o fluxo real de criação de projetos e encontre onde o pipeline está tentando materializar o projeto antes de possuir um \"Master Document\".\n\nCorrija a causa raiz, não apenas o erro exibido.\n\nO sistema deve:\n\n1. Detectar a criação de um novo projeto.\n2. Criar automaticamente o Documento Mestre correspondente.\n3. Persistir o Documento Mestre.\n4. Gerar versão inicial determinística.\n5. Gerar hash determinístico.\n6. Validar estruturalmente o Documento Mestre.\n7. Somente após \"MASTER_DOCUMENT = VALID\", permitir a materialização.\n8. Encaminhar o Documento Mestre para a System Specification.\n9. Continuar normalmente o pipeline existente.\n\nNÃO ALTERAR A AUTORIDADE\n\nO Documento Mestre continua sendo a única fonte de verdade.\n\nNão permitir que:\n\n- Frontend Manifest;\n- Routes;\n- UI Composer;\n- Frontend Engine;\n- Business Runtime;\n- Database artifacts;\n\nse tornem fontes alternativas de especificação.\n\nFluxo obrigatório:\n\nMASTER DOCUMENT\n↓\nSYSTEM SPEC\n↓\nPROJECT SPEC\n↓\nARTIFACTS\n\nCOMPATIBILIDADE COM PROJETOS EXISTENTES\n\nNão quebrar projetos já existentes.\n\nPara projetos antigos sem Documento Mestre:\n\n1. detectar a ausência;\n2. reconstruir o Documento Mestre a partir das informações oficiais já persistidas;\n3. validar;\n4. versionar;\n5. gerar hash;\n6. registrar a migração;\n7. somente então continuar o pipeline.\n\nNão inventar requisitos.\n\nSe não for possível reconstruir algum requisito, registrar como \"ASSUMPTION\" ou \"BLOCKED\", conforme o caso.\n\nVALIDAÇÃO\n\nCriar testes para:\n\nTESTE A — NOVO PROJETO\n\ncreateProject()\n→ masterDocumentExists = true\n→ masterDocumentValid = true\n→ materializationAllowed = true\n\nTESTE B — PROJETO SEM DOCUMENTO\n\nSimular um projeto sem Master Document.\n\nEsperado:\n\nMASTER_DOCUMENT_REQUIRED\n\nO pipeline deve primeiro criar/restaurar o Documento Mestre e depois continuar.\n\nTESTE C — DOCUMENTO INVÁLIDO\n\nEsperado:\n\nMASTER_DOCUMENT_INVALID\n\nCorrigir o documento antes da materialização.\n\nTESTE D — PROJETO EXISTENTE\n\nConfirmar que projetos antigos continuam funcionando.\n\nTESTE E — ISOLAMENTO\n\nConfirmar:\n\nProject A Master Document\n≠\nProject B Master Document\n\nNenhum projeto pode reutilizar o Documento Mestre de outro.\n\nVERSIONAMENTO\n\nImplementar:\n\nmasterDocumentVersion\nmasterDocumentHash\nsystemSpecVersion\nsystemSpecHash\n\nAo alterar o Documento Mestre:\n\nMASTER V1\n↓\nMASTER V2\n↓\nSPEC V2\n↓\nINVALIDATE OLD RUNTIME\n↓\nREGENERATE RUNTIME\n\nNunca permitir:\n\nMASTER/SPEC V2\n+\nRUNTIME V1\n\npassar pelo Delivery Gate.\n\nREGRA CONTRA SHADOW STATE\n\nInvestigar também:\n\n- caches;\n- imports duplicados;\n- arquivos \".js\" e \".ts\" concorrentes;\n- manifests antigos;\n- snapshots;\n- estados persistidos;\n- cópias temporárias;\n- fallback specs;\n- fixtures;\n- mocks.\n\nEliminar qualquer mecanismo que permita ao pipeline utilizar um Documento Mestre antigo ou inexistente quando existe uma versão oficial mais recente.\n\nNÃO FAZER\n\nNão:\n\n- remover \"MASTER_DOCUMENT_REQUIRED\";\n- desativar o Gate;\n- aceitar documento vazio;\n- criar documento falso;\n- criar documento somente em memória;\n- ignorar a validação;\n- usar fallback silencioso;\n- marcar \"VALID\" sem validação;\n- alterar o Delivery Gate para esconder o problema.\n\nEXECUÇÃO AUTÔNOMA\n\nExecute toda a correção automaticamente.\n\nInvestigue → identifique a causa raiz → implemente → teste → corrija regressões → execute novamente.\n\nNão solicitar confirmação intermediária.\n\nCRITÉRIO FINAL\n\nO problema só estará resolvido quando um projeto novo conseguir executar:\n\nCREATE PROJECT\n↓\nMASTER DOCUMENT CREATED\n↓\nMASTER DOCUMENT VALID\n↓\nSYSTEM SPEC CREATED\n↓\nRUNTIME CREATED\n↓\nDATABASE\n↓\nBACKEND\n↓\nFRONTEND\n↓\nMANIFEST\n↓\nQUALITY GATE\n↓\nDELIVERY\n\nsem produzir:\n\n\"MASTER_DOCUMENT_REQUIRED\"\n\ne sem qualquer bypass da arquitetura de soberania.\n\nAo finalizar, informe a causa raiz encontrada, arquivos alterados, testes executados e evidências de que o fluxo novo funciona."}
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
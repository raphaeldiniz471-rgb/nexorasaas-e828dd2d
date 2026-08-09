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
            <span className="text-red-500 text-2xl md:text-3xl block mt-2 uppercase tracking-widest">TESTE DE REGRESSÃO — MASTER DOCUMENT + GERAÇÃO REAL</span>
          </h1>

          <div className="p-6 bg-zinc-900/50 border border-zinc-800 rounded-2xl backdrop-blur-md">
            <div className="text-zinc-400 text-[10px] leading-relaxed text-left whitespace-pre-wrap font-mono h-64 overflow-y-auto pr-2 custom-scrollbar">
              {"Execute um teste real completo no AI Builder da Nexora para validar definitivamente a correção do \"MASTER_DOCUMENT_REQUIRED\".\n\nOBJETIVO\n\nCriar um projeto novo, sem reutilizar nenhum projeto anterior, e comprovar que o pipeline consegue sair da criação até o Delivery automaticamente.\n\nUse o projeto:\n\nNOVA\n\nDescrição:\n\nUma plataforma SaaS de gestão de academias que permite administrar alunos, planos, professores, treinos, pagamentos, aulas, agendamentos e indicadores.\n\nTESTE 1 — NOVO PROJETO\n\nCriar o projeto exclusivamente pelo fluxo normal do AI Builder.\n\nNão criar manualmente o Master Document antes.\n\nO sistema deve executar automaticamente:\n\nCREATE PROJECT\n↓\nMASTER DOCUMENT AUTO-PROVISION\n↓\nMASTER DOCUMENT VALIDATION\n↓\nSYSTEM SPEC\n↓\nPROJECT SPEC\n↓\nBUSINESS RUNTIME\n↓\nDATABASE\n↓\nBACKEND\n↓\nAUTH\n↓\nRLS\n↓\nFRONTEND\n↓\nROUTES\n↓\nFRONTEND MANIFEST\n↓\nUI COMPOSITION\n↓\nQUALITY GATE\n↓\nOFFICIAL COMPOSITION\n↓\nDELIVERY\n\nMASTER DOCUMENT\n\nConfirmar que imediatamente após a criação do projeto existe:\n\nmasterDocumentExists = true\nmasterDocumentValid = true\nmasterDocumentVersion = V1\nmasterDocumentHash != null\n\nO Documento Mestre deve conter os requisitos do projeto NOVA e o prompt de origem.\n\nNão aceitar documento vazio, genérico ou fictício.\n\nTESTE DE MATERIALIZAÇÃO\n\nO projeto deve possuir funcionalidades reais para:\n\n- alunos;\n- professores;\n- planos;\n- treinos;\n- aulas;\n- agendamentos;\n- pagamentos;\n- dashboard;\n- relatórios;\n- configurações.\n\nCriar banco relacional real e conectar o frontend às funcionalidades persistidas.\n\nNão utilizar:\n\n- mock data;\n- fake backend;\n- CRUD visual;\n- rotas fictícias;\n- dados inventados para aprovação;\n- bypass de Gates.\n\nTESTE DE ISOLAMENTO\n\nCriar dois tenants de teste.\n\nConfirmar:\n\nTENANT A ≠ TENANT B\n\nValidar RLS e autorização server-side.\n\nEsperado:\n\nCROSS-TENANT ACCESS = DENIED\nCROSS-PROJECT LEAK = 0\n\nTESTE DE ROTAS\n\nAs rotas devem ser derivadas exclusivamente do Documento Mestre / System Specification do projeto NOVA.\n\nNão inserir rotas globais hardcoded.\n\nConfirmar:\n\nfrontend_manifest_pages_missing = []\n\nTESTE DE RUNTIME\n\nConfirmar:\n\nMASTER_DOCUMENT_VERSION = V1\nSYSTEM_SPEC_VERSION = V1\nRUNTIME_SPEC_VERSION = V1\n\nEsperado:\n\nauditRuntimeConsistency = PASS\n\nTESTE 2 — ALTERAÇÃO DO PROJETO\n\nDepois que NOVA for entregue, alterar o requisito:\n\nAdicionar um módulo de acompanhamento de nutrição para os alunos.\n\nO sistema deve atualizar a fonte de verdade:\n\nMASTER V1\n↓\nMASTER V2\n\nE consequentemente:\n\nSYSTEM SPEC V2\n\nO Runtime V1 deve ser considerado obsoleto.\n\nValidar que o sistema detecta:\n\nSPEC_VERSION > RUNTIME_SPEC_VERSION\n\ne impede Delivery enquanto houver inconsistência.\n\nNão remover nem ignorar essa proteção.\n\nREGENERAÇÃO\n\nExecutar automaticamente:\n\nINVALIDATE RUNTIME V1\n↓\nREGENERATE RUNTIME V2\n↓\nUPDATE DATABASE\n↓\nUPDATE BACKEND\n↓\nUPDATE FRONTEND\n↓\nUPDATE ROUTES\n↓\nUPDATE MANIFEST\n↓\nRUN REGRESSION TESTS\n↓\nQUALITY GATE\n↓\nDELIVERY\n\nEsperado:\n\nMASTER_DOCUMENT_VERSION = V2\nSYSTEM_SPEC_VERSION = V2\nRUNTIME_SPEC_VERSION = V2\nauditRuntimeConsistency = PASS\n\nTESTE DE PRESERVAÇÃO\n\nConfirmar que a alteração não removeu funcionalidades existentes.\n\nNOVA V2 deve continuar possuindo:\n\n- alunos;\n- professores;\n- planos;\n- treinos;\n- aulas;\n- agendamentos;\n- pagamentos;\n- dashboard;\n- relatórios;\n- configurações;\n\ne adicionar:\n\n- nutrição.\n\nTESTE DE SOBERANIA\n\nConfirmar que:\n\nMASTER DOCUMENT\n↓\nSYSTEM SPEC\n↓\nPROJECT SPEC\n↓\nRUNTIME\n↓\nARTIFACTS\n\ncontinua sendo uma cadeia unidirecional.\n\nNenhum:\n\n- frontend;\n- route;\n- manifest;\n- UI Composer;\n- Business Runtime;\n- database artifact\n\npode alterar o Documento Mestre silenciosamente.\n\nCRITÉRIOS DE APROVAÇÃO\n\nO teste somente será considerado aprovado se:\n\n[✓] Novo projeto criado pelo AI Builder\n[✓] Master Document criado automaticamente\n[✓] Master Document válido\n[✓] Master Document versionado\n[✓] Master Document com hash\n[✓] System Spec derivada corretamente\n[✓] Runtime sincronizado\n[✓] Database materializado\n[✓] Backend functional\n[✓] Auth functional\n[✓] RLS validado\n[✓] Frontend materializado\n[✓] Rotas derivadas da Spec\n[✓] Manifest sincronizado\n[✓] Quality Gate aprovado\n[✓] Delivery aprovado\n[✓] Projeto V1 entregue\n[✓] Alteração V1 → V2 detectada\n[✓] Runtime antigo invalidado\n[✓] Runtime V2 regenerado\n[✓] Regressão aprovada\n[✓] Projeto V2 entregue\n[✓] CROSS-PROJECT LEAK = 0\n\nREGRA FINAL\n\nNão alterar os Gates para obter aprovação.\n\nNão criar bypass.\n\nNão declarar PASS sem executar o teste.\n\nSe qualquer etapa falhar, investigar a causa raiz, corrigir o problema e executar novamente.\n\nExecutar todo o teste autonomamente, sem solicitar confirmação intermediária.\n\nAo finalizar, apresentar um relatório objetivo contendo:\n\n- causa raiz de qualquer falha;\n- arquivos alterados;\n- testes executados;\n- resultado V1;\n- resultado V2;\n- versões Master/Spec/Runtime;\n- status dos Gates;\n- evidências de isolamento;\n- status final.\n\nO objetivo é comprovar que a Nexora consegue criar um projeto novo e posteriormente evoluí-lo, mantendo o Documento Mestre como fonte única de verdade durante todo o ciclo de vida."}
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
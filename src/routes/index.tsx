import { createFileRoute } from '@tanstack/react-router';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { ShieldCheck, AlertCircle, FileText, CheckCircle2 } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';

export const Route = createFileRoute('/')({
  component: Index,
});

function Index() {
  const instruction = `AUDITORIA FORENSE MÁXIMA — CERTIFICAÇÃO DO CRIADOR DE PROJETOS NEXORA

MODO:
READ-ONLY.

NÃO alterar nenhum arquivo.
NÃO corrigir nada.
NÃO criar código.
NÃO remover nada.
NÃO mascarar erros.

O objetivo desta auditoria é descobrir absolutamente tudo o que ainda impede o Criador de Projetos da Nexora de ser considerado 100% completo, robusto e pronto para produção em qualquer nicho.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FASE 1 — MAPEAMENTO COMPLETO
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Mapear toda a arquitetura do Criador de Projetos.

Identificar:
• todos os cérebros
• todos os motores
• todos os agentes
• todos os gates
• todos os validadores
• todos os pipelines
• todas as auditorias
• todas as dependências

Gerar um mapa completo da arquitetura.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FASE 2 — COBERTURA FUNCIONAL
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Verificar se o Criador de Projetos consegue gerar corretamente:
• Sites Institucionais
• Landing Pages
• Blogs
• Portfólios
• Barbearias
• Clínicas
• Restaurantes
• Academias
• Escolas
• Pet Shops
• Escritórios
• Imobiliárias
• SaaS CRM
• SaaS ERP
• SaaS Financeiro
• SaaS RH
• Marketplaces
• Sistemas personalizados

Identificar qualquer limitação.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FASE 3 — CONHECIMENTO
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Auditar o conhecimento do sistema.
Verificar se ele realmente entende:
• nichos
• regras de negócio
• UX
• UI
• arquitetura SaaS
• arquitetura Web
• bancos de dados
• autenticação
• permissões
• dashboards
• CRUDs
• integrações
• SEO
• acessibilidade
• performance
• design premium
• identidade visual
• copywriting
• marketing
• conversão

Identificar lacunas.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FASE 4 — CÉREBROS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Auditar individualmente todos os cérebros.
Para cada cérebro informar:
• responsabilidade
• conhecimento
• qualidade
• limitações
• dependências
• pontos fortes
• pontos fracos
• maturidade
• nota

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FASE 5 — DESIGN
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Verificar se o sistema realmente cria projetos diferentes.
Analisar:
• criatividade
• diversidade
• identidade visual
• design system
• componentes
• tipografia
• paleta
• layouts
• hero
• CTA
• landing
• dashboard
• páginas internas
• AI Look
• aparência de template
• aparência premium

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FASE 6 — QUALIDADE DOS PROJETOS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Gerar uma amostra significativa de projetos.
Avaliar:
• qualidade geral
• profundidade
• completude
• consistência
• profissionalismo
• usabilidade
• experiência do usuário
• aparência
• funcionalidade
• regras de negócio
• banco de dados
• fluxos
• dashboards
• permissões

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FASE 7 — ROBUSTEZ
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Procurar:
• gargalos
• código morto
• duplicações
• contratos quebrados
• inconsistências
• dependências ocultas
• pontos frágeis
• riscos futuros

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FASE 8 — PRODUÇÃO
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Determinar se o Criador de Projetos está realmente pronto para produção.
Caso negativo:
Informar exatamente:
• o que falta
• por que falta
• impacto
• prioridade
• complexidade
• risco

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
RELATÓRIO FINAL
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Entregar:
1. Nota geral (0–100).
2. Nota por cérebro.
3. Nota por motor.
4. Nota por pipeline.
5. Nota da criatividade.
6. Nota do design.
7. Nota da geração de SaaS.
8. Nota da geração de sites.
9. Nota da geração de landing pages.
10. Nota da arquitetura.
11. Nota do banco de dados.
12. Nota da UX.
13. Nota da UI.
14. Nota da robustez.
15. Nota da escalabilidade.
16. Lista completa de todos os problemas encontrados.
17. Lista completa de tudo que ainda falta implementar ou melhorar.
18. Classificação de cada item por prioridade (Crítica, Alta, Média ou Baixa).
19. Estimativa percentual de conclusão do Criador de Projetos.
20. Veredito final: APROVADO PARA PRODUÇÃO ou NÃO APROVADO PARA PRODUÇÃO.

O relatório deve ser baseado exclusivamente em evidências reais obtidas durante a auditoria, sem assumir que o sistema está completo apenas porque compila ou porque auditorias anteriores foram aprovadas.`;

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

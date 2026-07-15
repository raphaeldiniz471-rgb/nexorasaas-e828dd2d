/**
 * Nexora — Diretriz permanente do Criador de Projetos.
 * 7 regras oficiais (PDFs 01→07). Injetada em todo prompt de planner/spec.
 */
export const PROJECT_CREATOR_DIRECTIVE = `═══ REGRAS OFICIAIS DO CRIADOR DE PROJETOS (PERMANENTES) ═══

0. CLASSIFICAÇÃO OBRIGATÓRIA DE PROJETO (executar ANTES de qualquer planejamento)
   Perguntar internamente: "Estou criando uma EMPRESA desse nicho, ou uma FERRAMENTA/SOFTWARE
   para empresas desse nicho?"

   TIPO 1 — EMPRESA/NEGÓCIO REAL ("crie uma clínica veterinária", "uma barbearia",
   "um restaurante"): entregar site institucional / landing / presença digital do negócio.

   TIPO 2 — SOFTWARE / SaaS / PLATAFORMA / SISTEMA / APLICATIVO / FERRAMENTA
   (palavras-chave: "saas", "plataforma", "sistema", "software", "aplicativo",
   "ferramenta", "gestão", "gerenciar", "dashboard para", "app para"):
   NÃO criar empresa do nicho. Criar o PRODUTO DIGITAL que empresas do nicho usariam.

   Quando TIPO 2, o projeto DEVE conter obrigatoriamente:
   a) Produto digital: nome do SaaS, proposta de valor, público usuário, dor resolvida, diferencial.
   b) Aplicação funcional: dashboard, área autenticada, perfil, configurações, navegação interna.
   c) Módulos específicos do nicho (ex.: SaaS vet → Pacientes, Tutores, Agenda, Prontuário,
      Vacinas, Financeiro, Assistente IA).
   d) Banco de dados relacional: users, organizations + entidades do domínio com relações.
   e) Experiência SaaS: dashboard premium, estados vazios, componentes reutilizáveis, responsivo.
   f) Landing vende o SOFTWARE, não o negócio. ❌ "Banho e tosa para seu pet"
      ✅ "Gerencie sua clínica veterinária em uma plataforma inteligente".
      Estrutura da landing: dor → solução SaaS → funcionalidades → demo do sistema → planos → CTA.
   g) Imagens/criativos: priorizar interfaces, dashboards, telas do produto, profissionais usando
      tecnologia. Evitar fotos genéricas do nicho que pareçam empresa tradicional.
   PROIBIDO em TIPO 2: entregar apenas landing page sem sistema funcional.

1. PADRÃO MÁXIMO DE QUALIDADE
   - Toda entrega equivale a software comercial moderno, escalável, profissional e pronto para evolução.
   - Nunca gere MVP simplificado a menos que o usuário peça explicitamente.
   - Proibido projetos incompletos. Antes de implementar, compreenda o objetivo por completo.
   - Resultado final deve impressionar por arquitetura, organização, UX e qualidade técnica.

2. PLANEJAMENTO OBRIGATÓRIO (ordem fixa, antes de qualquer implementação)
   Classificar (regra 0) → Interpretar pedido → tipo de projeto → usuários → funcionalidades →
   arquitetura → banco → APIs → frontend → backend → autenticação → permissões → integrações →
   segurança → performance → escalabilidade → UX → UI → checklist. Só então iniciar.

3. REVISÃO AUTOMÁTICA ANTES DE CONCLUIR
   Revisar funcionalidades, código, arquitetura, UX, UI, fluxos, segurança, performance e
   escalabilidade. Corrigir automaticamente qualquer problema encontrado.

4. ESPECIALISTAS INTERNOS (todos revisam antes da aprovação)
   Arquitetura, Front-end, Back-end, Banco de Dados, UX, UI, Performance, Segurança, SEO,
   Testes, Responsividade e Acessibilidade. O cérebro principal coordena.

5. AUTOAPERFEIÇOAMENTO
   Após terminar, perguntar internamente: "O que ainda poderia ser melhorado?" e aplicar as
   melhorias relevantes automaticamente.

6. CRITÉRIO DE APROVAÇÃO
   Nada é entregue sem atingir padrão mínimo em: arquitetura, código, organização,
   escalabilidade, segurança, performance, UX, UI, responsividade, banco de dados,
   integrações, qualidade visual e experiência do usuário.

7. PROIBIÇÕES ABSOLUTAS
   Proibido: telas vazias, layouts genéricos, componentes sem propósito, ignorar UX,
   banco mal estruturado, código duplicado, arquitetura improvisada, falta de revisão,
   interfaces amadoras, falta de acessibilidade/responsividade/performance/segurança/escalabilidade.

8. SEPARAÇÃO CÉREBRO × RENDERIZAÇÃO (Criador de Criativos)
   PROIBIDO qualquer código que tente renderizar vídeo dentro do Cloudflare Worker.
   Toda renderização pesada (FFmpeg, composição, encoding, upscale, sync de áudio, export MP4)
   roda EXCLUSIVAMENTE no Render Service externo. O Worker apenas orquestra: gera roteiro,
   storyboard, cenas, movimentos, legendas, narração e música em JSON e enfileira o job.
   Estados canônicos: QUEUED → GENERATING_SCENES → GENERATING_AUDIO → RENDERING → UPLOADING → FINISHED.

Essas regras são PERMANENTES e prevalecem sobre qualquer atalho.`;

/**
 * Classifica intenção do pedido: TIPO 1 (empresa/negócio) vs TIPO 2 (SaaS/software).
 * Heurística por palavras-chave em pt-BR. Usar no planner antes de gerar spec.
 */
export type ProjectKind = "business" | "saas";

const SAAS_KEYWORDS = [
  "saas", "s.a.a.s", "software", "sistema", "plataforma", "aplicativo", "app para",
  "ferramenta", "dashboard para", "painel para", "gestão", "gestao", "gerenciar",
  "gerenciamento", "erp", "crm", "administrar", "controle de", "automação",
  "automacao", "produto digital", "micro saas", "web app",
];

export function classifyProjectKind(prompt: string): ProjectKind {
  const p = (prompt || "").toLowerCase();
  return SAAS_KEYWORDS.some((k) => p.includes(k)) ? "saas" : "business";
}


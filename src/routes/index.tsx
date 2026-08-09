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
              {`Execute esta instrucao no projeto: ROOT-CAUSE FIX — ENTERPRISE_QUALITY_FAILED / PREMIUM_LANDING

Corrija a causa raiz do bloqueio atual do projeto Nexus:

ENTERPRISE_QUALITY_FAILED
→ PREMIUM_LANDING

CONTEXTO

O problema anterior de:

frontend_manifest_pages_missing

já foi corrigido.

A geração real dos projetos confirmou:

- projeto sem CRM → CRM não é exigido;
- projeto com CRM → CRM é materializado;
- Nexus → as seis rotas são materializadas;
- "frontend_manifest_pages_missing = []";
- Frontend Manifest sincronizado;
- Official Composition validada.

NÃO reverta essas correções.

NÃO altere o mecanismo de rotas para resolver este novo problema.

---

OBJETIVO

Investigar e corrigir exclusivamente:

ENTERPRISE_QUALITY_FAILED
→ PREMIUM_LANDING

O objetivo é fazer a landing page do Nexus atingir os critérios reais do Enterprise Quality Gate.

---

1. DESCOBRIR A CAUSA EXATA

Localizar no código:

- onde "ENTERPRISE_QUALITY_FAILED" é gerado;
- qual função executa a validação;
- qual função valida "PREMIUM_LANDING";
- quais critérios são obrigatórios;
- quais critérios estão falhando;
- quais valores são recebidos pelo Quality Gate;
- qual componente ou página está sendo avaliado.

Não assumir que o problema é apenas visual.

Investigar a implementação real.

---

2. MAPEAR O PREMIUM_LANDING GATE

Descobrir todos os requisitos necessários para:

PREMIUM_LANDING = PASS

Verificar critérios como:

- hero section;
- headline;
- subheadline;
- CTA;
- navegação;
- benefícios;
- seção de funcionalidades;
- prova social quando exigida;
- pricing quando exigido;
- FAQ quando exigido;
- footer;
- responsividade;
- acessibilidade;
- hierarquia visual;
- conteúdo mínimo;
- estrutura semântica;
- componentes obrigatórios;
- metadata;
- SEO;
- performance;
- estados necessários.

Não inventar critérios.

Usar os critérios realmente implementados no Enterprise Quality Gate.

---

3. IDENTIFICAR O CRITÉRIO QUE ESTÁ FALHANDO

Retornar internamente algo equivalente a:

PREMIUM_LANDING
├── HERO: PASS/FAIL
├── NAVIGATION: PASS/FAIL
├── CTA: PASS/FAIL
├── FEATURES: PASS/FAIL
├── BENEFITS: PASS/FAIL
├── SOCIAL_PROOF: PASS/FAIL
├── PRICING: PASS/FAIL
├── FAQ: PASS/FAIL
├── FOOTER: PASS/FAIL
├── RESPONSIVE: PASS/FAIL
├── ACCESSIBILITY: PASS/FAIL
├── SEO: PASS/FAIL
└── OTHER: PASS/FAIL

Identificar exatamente o que está bloqueando.

---

4. VERIFICAR A LANDING REAL DO NEXUS

Analisar a landing page que foi realmente gerada pelo pipeline.

Não avaliar uma página mockada.

Não avaliar apenas a especificação.

Avaliar:

PROJECT SPECIFICATION
↓
GENERATED LANDING
↓
ACTUAL COMPONENTS
↓
QUALITY GATE

Descobrir a diferença entre:

EXPECTED PREMIUM LANDING

e:

ACTUAL NEXUS LANDING

---

5. CORRIGIR SOMENTE O NECESSÁRIO

Depois de identificar a causa raiz:

- corrigir a landing;
- adicionar somente componentes realmente exigidos;
- conectar CTAs corretamente;
- garantir conteúdo real;
- corrigir estrutura;
- corrigir responsividade;
- corrigir acessibilidade;
- corrigir metadata quando necessário.

Não adicionar funcionalidades desnecessárias.

Não criar conteúdo fictício apresentado como dado real.

Não alterar módulos não relacionados.

---

6. NÃO FAZER BYPASS

NÃO:

- desativar "ENTERPRISE_QUALITY_FAILED";
- diminuir os critérios do Quality Gate;
- remover "PREMIUM_LANDING";
- marcar automaticamente como aprovado;
- falsificar métricas;
- criar flags de exceção;
- ignorar erros;
- alterar o Gate apenas para retornar PASS.

O objetivo é fazer a landing realmente cumprir os critérios.

---

7. PRESERVAR CORREÇÕES ANTERIORES

Não modificar ou desfazer:

applyNavigationFromManifest()

Não reintroduzir:

dashboard/*
crm/*

como rotas globais.

Não alterar:

frontend_manifest_pages_missing

Não alterar o comportamento correto de:

FrontendEngine
FrontendSingleSourceGate
Route Discovery
Frontend Manifest

Esses mecanismos já foram corrigidos.

---

8. EXECUTAR PIPELINE REAL

Depois da correção, executar novamente o pipeline completo:

PROJECT SPECIFICATION
↓
DATABASE
↓
BACKEND
↓
FRONTEND
↓
ROUTES
↓
FRONTEND MANIFEST
↓
QUALITY GATE
↓
PREMIUM_LANDING
↓
OFFICIAL COMPOSITION
↓
DELIVERY GATE

Não validar somente testes unitários.

Validar a geração real do Nexus.

---

9. REGRESSÃO

Confirmar que continuam passando:

frontend_manifest_pages_missing = []

E:

TEST A — SEM CRM
CRM ROUTES = 0

TEST B — COM CRM
CRM ROUTES = REQUIRED

TEST C — NEXUS
TODAS AS ROTAS NECESSÁRIAS MATERIALIZADAS

---

10. CRITÉRIO FINAL

O problema só estará resolvido quando:

[✓] PREMIUM_LANDING
[✓] ENTERPRISE QUALITY
[✓] FRONTEND MANIFEST
[✓] QUALITY GATE
[✓] OFFICIAL COMPOSITION
[✓] DELIVERY GATE
[✓] NEXUS PROJECT DELIVERED

E não existir:

ENTERPRISE_QUALITY_FAILED

nem:

frontend_manifest_pages_missing

---

EXECUÇÃO AUTÔNOMA

Execute a investigação, identifique a causa raiz, aplique a correção, rode novamente o pipeline completo e corrija eventuais regressões relacionadas à mesma causa.

Não pedir confirmação.

Não parar após identificar o problema.

Não apenas informar que encontrou o erro.

Corrigir, testar e validar a entrega real do Nexus.

Ao finalizar, informar:

ROOT_CAUSE:
[causa encontrada]

FIX:
[correção aplicada]

PREMIUM_LANDING:
PASS/FAIL

FRONTEND_MANIFEST:
PASS/FAIL

QUALITY_GATE:
PASS/FAIL

OFFICIAL_COMPOSITION:
PASS/FAIL

DELIVERY_GATE:
PASS/FAIL

NEXUS:
DELIVERED/BLOCKED`}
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

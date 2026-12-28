/**
 * NEXORA — QUALITY GATE TAXONOMY (Fase 10).
 * Classificação formal para isolamento de requisitos entre APPLICATION, SAAS e WEBSITE.
 */

export type QualityGateCategory = 
  | "SHARED_CRITICAL"       // Bloqueia tudo se falhar (Segurança, Build, Infra)
  | "SHARED_WARNING"        // Aviso para todos (Perf, Best Practices não-bloqueantes)
  | "APPLICATION_REQUIRED"  // Bloqueia APPLICATION se falhar
  | "APPLICATION_OPTIONAL"  // Opcional para APPLICATION
  | "SAAS_ONLY"             // Bloqueia SAAS, ignorado por APPLICATION/WEBSITE
  | "WEBSITE_ONLY";         // Bloqueia WEBSITE, ignorado por APPLICATION/SAAS

export interface QualityGateRule {
  id: string;
  category: QualityGateCategory;
  description: string;
}

export const QUALITY_GATE_TAXONOMY: Record<string, QualityGateRule> = {
  // SHARED_CRITICAL
  "BUILD_FAILED": { id: "BUILD_FAILED", category: "SHARED_CRITICAL", description: "Falha na compilação do projeto" },
  "TYPESCRIPT_ERROR": { id: "TYPESCRIPT_ERROR", category: "SHARED_CRITICAL", description: "Erros de tipagem estática" },
  "RUNTIME_CRASH": { id: "RUNTIME_CRASH", category: "SHARED_CRITICAL", description: "Crash detectado na inicialização" },
  "DATABASE_INCONSISTENT": { id: "DATABASE_INCONSISTENT", category: "SHARED_CRITICAL", description: "Inconsistência no schema ou migrations" },
  "RLS_BROKEN": { id: "RLS_BROKEN", category: "SHARED_CRITICAL", description: "Falha na política de Row Level Security" },
  "TENANT_ISOLATION_VIOLATION": { id: "TENANT_ISOLATION_VIOLATION", category: "SHARED_CRITICAL", description: "Vazamento de dados entre tenants" },
  "AUTH_BROKEN": { id: "AUTH_BROKEN", category: "SHARED_CRITICAL", description: "Falha no sistema de autenticação" },
  "SECURITY_VULNERABILITY": { id: "SECURITY_VULNERABILITY", category: "SHARED_CRITICAL", description: "Vulnerabilidade de segurança crítica" },
  "STALE_SHADOW_ARTIFACT": { id: "STALE_SHADOW_ARTIFACT", category: "SHARED_CRITICAL", description: "Artefatos .js obsoletos mascarando o código .ts" },
  "RUNTIME_CACHE_INVALIDATION_MISSING": { id: "RUNTIME_CACHE_INVALIDATION_MISSING", category: "SHARED_CRITICAL", description: "Inconsistência de versão entre Spec e Runtime" },
  "SAAS_CONTAMINATION_DETECTED": { id: "SAAS_CONTAMINATION_DETECTED", category: "SHARED_CRITICAL", description: "Detecção de vazamento de blueprints SaaS em projeto APPLICATION" },
  "PURITY_VIOLATION": { id: "PURITY_VIOLATION", category: "SHARED_CRITICAL", description: "Violação de isolamento arquitetural V3" },
  
  // SAAS_ONLY
  "MISSING_SAAS_MARKETING_LAYER": { id: "MISSING_SAAS_MARKETING_LAYER", category: "SAAS_ONLY", description: "Landing page e marketing obrigatórios para SaaS" },
  "MISSING_SAAS_AUTH_LAYER": { id: "MISSING_SAAS_AUTH_LAYER", category: "SAAS_ONLY", description: "Auth obrigatória para SaaS" },
  "MISSING_SAAS_PRODUCT_LAYER": { id: "MISSING_SAAS_PRODUCT_LAYER", category: "SAAS_ONLY", description: "Product/Dashboard obrigatório para SaaS" },
  "CTA_SIGNUP_ROUTE_INVALID": { id: "CTA_SIGNUP_ROUTE_INVALID", category: "SAAS_ONLY", description: "SaaS exige CTA apontando para /signup" },
  "CTA_LOGIN_ROUTE_INVALID": { id: "CTA_LOGIN_ROUTE_INVALID", category: "SAAS_ONLY", description: "SaaS exige CTA apontando para /login" },
  "DASHBOARD_NOT_GATED": { id: "DASHBOARD_NOT_GATED", category: "SAAS_ONLY", description: "SaaS exige dashboard privado" },
  "MISSING_SAAS_BILLING": { id: "MISSING_SAAS_BILLING", category: "SAAS_ONLY", description: "Sistema de cobrança/pricing obrigatório para SaaS" },

  "LANDING_IS_DASHBOARD": { id: "LANDING_IS_DASHBOARD", category: "SAAS_ONLY", description: "SaaS exige landing page separada do dashboard" },
  "SAAS_DISCOVERY_MISSING": { id: "SAAS_DISCOVERY_MISSING", category: "SAAS_ONLY", description: "SaaS exige entrevista de descoberta" },
  
  // APPLICATION_REQUIRED
  "APPLICATION_SPEC_MISSING": { id: "APPLICATION_SPEC_MISSING", category: "APPLICATION_REQUIRED", description: "Obrigatório possuir ApplicationSpec" },
  "CORE_FEATURE_MISSING": { id: "CORE_FEATURE_MISSING", category: "APPLICATION_REQUIRED", description: "Funcionalidade declarada não materializada" },
  "MOCK_DATA_DETECTED": { id: "MOCK_DATA_DETECTED", category: "APPLICATION_REQUIRED", description: "Uso de dados fakes em funcionalidade que exige persistência real" },
  "BACKEND_NOT_LINKED": { id: "BACKEND_NOT_LINKED", category: "APPLICATION_REQUIRED", description: "UI não integrada com Server Functions" },
  
  // RLS & Database
  "DATABASE_POLICY_MISSING": { id: "DATABASE_POLICY_MISSING", category: "APPLICATION_REQUIRED", description: "Faltando contrato de persistência/RLS" },

  // SHARED_WARNING
  "PERFORMANCE_WARNING": { id: "PERFORMANCE_WARNING", category: "SHARED_WARNING", description: "Diferencial de performance abaixo do ideal" },
  "EMPTY_STATE_MISSING": { id: "EMPTY_STATE_MISSING", category: "SHARED_WARNING", description: "Melhoria sugerida: estados vazios em listas" },
  "INVALID_SECTION_KIND": { id: "INVALID_SECTION_KIND", category: "SHARED_WARNING", description: "Kind de seção desconhecido (Aviso)" },
};

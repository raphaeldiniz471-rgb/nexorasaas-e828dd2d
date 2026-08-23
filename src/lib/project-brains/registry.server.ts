/**
 * NEXORA — REGISTRY DOS 25 BLOCOS DA FASE 1 DO CRIADOR DE PROJETOS.
 *
 * Ponto único de descoberta: mapeia cada bloco à implementação real
 * (nova ou já existente no sistema). Nada é duplicado — blocos que já
 * tinham motor no projeto apontam para o módulo original.
 */
export type BrainRegistryEntry = {
  block: number;
  id: string;
  title: string;
  module: string;
  entry: string;
  reused: boolean;
};

export const PROJECT_BRAIN_REGISTRY: BrainRegistryEntry[] = [
  { block: 1, id: "project_overview", title: "Project Overview Brain", module: "project-brains/project-brain.server", entry: "buildProjectOverview", reused: false },
  { block: 2, id: "project", title: "Project Brain", module: "project-brains/project-brain.server", entry: "buildProjectBrain", reused: false },
  { block: 3, id: "requirements", title: "Requirements Brain", module: "project-brains/requirements-brain.server", entry: "structureRequirement", reused: true },
  { block: 4, id: "architecture", title: "Architecture Brain", module: "project-brains/architecture-brain.server", entry: "planArchitecturalChange", reused: true },
  { block: 5, id: "architecture_map", title: "Architecture Map", module: "project-brains/architecture-brain.server", entry: "buildArchitectureMap", reused: false },
  { block: 6, id: "design", title: "Design Brain", module: "project-brains/domain-brains.server", entry: "analyzeDesign", reused: false },
  { block: 7, id: "ux", title: "UX Brain", module: "project-brains/domain-brains.server", entry: "analyzeUx", reused: false },
  { block: 8, id: "component", title: "Component Brain", module: "project-brains/domain-brains.server", entry: "resolveComponentReuse", reused: false },
  { block: 9, id: "frontend", title: "Frontend Brain", module: "project-brains/domain-brains.server", entry: "analyzeFrontend", reused: false },
  { block: 10, id: "backend", title: "Backend Brain", module: "project-brains/domain-brains.server", entry: "analyzeBackend", reused: false },
  { block: 11, id: "database", title: "Database Brain", module: "project-brains/domain-brains.server", entry: "analyzeDatabase", reused: true },
  { block: 12, id: "auth", title: "Auth Brain", module: "project-brains/domain-brains.server", entry: "analyzeAuth", reused: true },
  { block: 13, id: "api", title: "API Brain", module: "project-brains/domain-brains.server", entry: "analyzeApi", reused: false },
  { block: 14, id: "integration", title: "Integration Brain", module: "project-brains/domain-brains.server", entry: "analyzeIntegrations", reused: true },
  { block: 15, id: "agent", title: "Agent Brain", module: "project-brains/agent-brain.server", entry: "AGENT_BY_LAYER", reused: false },
  { block: 16, id: "agent_supervisor", title: "Agent Supervisor", module: "project-brains/agent-brain.server", entry: "planAgentExecution", reused: false },
  { block: 17, id: "context_engine", title: "Context Engine", module: "project-brains/context-engine.server", entry: "loadProjectContext", reused: false },
  { block: 18, id: "project_memory", title: "Project Memory", module: "project-brains/project-brain.server", entry: "rememberProjectFact", reused: true },
  { block: 19, id: "requirements_system", title: "Requirements System", module: "project-brains/requirements-brain.server", entry: "persistRequirement", reused: false },
  { block: 20, id: "task_system", title: "Task System", module: "project-brains/task-system.server", entry: "transitionTask", reused: false },
  { block: 21, id: "task_dependency_graph", title: "Task Dependency Graph", module: "project-brains/task-system.server", entry: "buildDependencyGraph", reused: false },
  { block: 22, id: "change_impact", title: "Change Impact Analysis", module: "project-brains/architecture-brain.server", entry: "analyzeChangeImpact", reused: true },
  { block: 23, id: "component_intelligence", title: "Component Intelligence", module: "project-brains/domain-brains.server", entry: "analyzeComponents", reused: false },
  { block: 24, id: "database_intelligence", title: "Database Intelligence", module: "project-brains/domain-brains.server", entry: "analyzeDatabase", reused: true },
  { block: 25, id: "api_intelligence", title: "API Intelligence", module: "project-brains/domain-brains.server", entry: "analyzeApi", reused: false },
  // ── Fase 2 (blocos 26-50) ──────────────────────────────────────────────
  { block: 26, id: "testing", title: "Testing Brain", module: "project-brains/testing-brain.server", entry: "runProjectTests", reused: false },
  { block: 27, id: "regression", title: "Regression Brain", module: "project-brains/testing-brain.server", entry: "detectRegression", reused: false },
  { block: 28, id: "debug", title: "Debug Brain", module: "project-brains/debug-brain.server", entry: "debugProjectError", reused: false },
  { block: 29, id: "auto_fix", title: "Auto-Fix Engine", module: "project-brains/debug-brain.server", entry: "autoFix", reused: false },
  { block: 30, id: "security", title: "Security Brain", module: "project-brains/security-brain.server", entry: "auditSecurity", reused: true },
  { block: 31, id: "security_gate", title: "Security Gate", module: "project-brains/security-brain.server", entry: "runSecurityGate", reused: true },
  { block: 32, id: "quality", title: "Quality Brain", module: "project-brains/quality-brain.server", entry: "evaluateProjectQuality", reused: false },
  { block: 33, id: "quality_gate", title: "Quality Gate", module: "project-brains/quality-brain.server", entry: "runQualityGate", reused: true },
  { block: 34, id: "responsive", title: "Responsive Brain", module: "project-brains/audit-brains.server", entry: "auditResponsive", reused: false },
  { block: 35, id: "performance", title: "Performance Brain", module: "project-brains/audit-brains.server", entry: "auditPerformance", reused: false },
  { block: 36, id: "seo", title: "SEO Brain", module: "project-brains/audit-brains.server", entry: "auditSeo", reused: false },
  { block: 37, id: "accessibility", title: "Accessibility Brain", module: "project-brains/audit-brains.server", entry: "auditAccessibility", reused: false },
  { block: 38, id: "version", title: "Version Brain", module: "project-brains/version-brain.server", entry: "listProjectVersions", reused: true },
  { block: 39, id: "diff", title: "Diff Engine", module: "project-brains/version-brain.server", entry: "diffVersions", reused: true },
  { block: 40, id: "rollback", title: "Rollback System", module: "project-brains/version-brain.server", entry: "rollbackToVersion", reused: true },
  { block: 41, id: "environment", title: "Development Environment", module: "project-brains/deployment-brain.server", entry: "describeEnvironments", reused: true },
  { block: 42, id: "environment", title: "Preview Environment", module: "project-brains/deployment-brain.server", entry: "describeEnvironments", reused: true },
  { block: 43, id: "environment", title: "Production Environment", module: "project-brains/deployment-brain.server", entry: "describeEnvironments", reused: true },
  { block: 44, id: "deployment", title: "Deployment Brain", module: "project-brains/deployment-brain.server", entry: "planDeployment", reused: false },
  { block: 45, id: "post_deploy", title: "Post-Deploy Verification", module: "project-brains/deployment-brain.server", entry: "verifyDeployment", reused: false },
  { block: 46, id: "domain", title: "Domain Brain", module: "project-brains/domain-brain.server", entry: "diagnoseDomain", reused: true },
  { block: 47, id: "domain_manager", title: "Meus Domínios", module: "project-brains/domain-brain.server", entry: "listManagedDomains", reused: true },
  { block: 48, id: "domain_health", title: "Domain Health", module: "project-brains/domain-brain.server", entry: "diagnoseDomain", reused: false },
  { block: 49, id: "domain", title: "Nexora Subdomain", module: "project-brains/domain-brain.server", entry: "ensureNexoraSubdomain", reused: false },
  { block: 50, id: "domain", title: "Custom Domain", module: "project-brains/domain-brain.server", entry: "addManagedDomain", reused: true },
  // ── Fase 3 (blocos 51-75) ──────────────────────────────────────────────
  { block: 51, id: "monitoring", title: "Monitoring Brain", module: "project-brains/monitoring-brain.server", entry: "monitorProject", reused: false },
  { block: 52, id: "health", title: "Health Brain", module: "project-brains/monitoring-brain.server", entry: "computeHealthScore", reused: false },
  { block: 53, id: "alerts", title: "Alert System", module: "project-brains/monitoring-brain.server", entry: "raiseAlert", reused: false },
  { block: 54, id: "auto_healing", title: "Auto-Healing", module: "project-brains/monitoring-brain.server", entry: "autoHeal", reused: false },
  { block: 55, id: "documentation", title: "Documentation Brain", module: "project-brains/knowledge-brain.server", entry: "generateDocumentation", reused: false },
  { block: 56, id: "decision_log", title: "Decision Log", module: "project-brains/knowledge-brain.server", entry: "logDecision", reused: false },
  { block: 57, id: "code_intelligence", title: "Code Intelligence", module: "project-brains/knowledge-brain.server", entry: "analyzeGeneratedCode", reused: false },
  { block: 58, id: "project_search", title: "Project Search", module: "project-brains/knowledge-brain.server", entry: "searchProject", reused: false },
  { block: 59, id: "schema_intelligence", title: "Schema Intelligence", module: "project-brains/knowledge-brain.server", entry: "mapSchemaFlow", reused: false },
  { block: 60, id: "dependency", title: "Dependency Brain", module: "project-brains/knowledge-brain.server", entry: "analyzeDependencies", reused: false },
  { block: 61, id: "export", title: "GitHub / Export Brain", module: "project-brains/ecosystem-brain.server", entry: "describeExportTargets", reused: false },
  { block: 62, id: "webhooks", title: "Webhook Manager", module: "project-brains/ecosystem-brain.server", entry: "dispatchWebhookEvent", reused: false },
  { block: 63, id: "automation", title: "Automation Brain", module: "project-brains/ecosystem-brain.server", entry: "runAutomations", reused: false },
  { block: 64, id: "collaboration", title: "Collaboration Brain", module: "project-brains/collaboration-brain.server", entry: "addComment", reused: false },
  { block: 65, id: "team", title: "Team Brain", module: "project-brains/collaboration-brain.server", entry: "listTeams", reused: true },
  { block: 66, id: "permission", title: "Permission Brain", module: "project-brains/collaboration-brain.server", entry: "can", reused: false },
  { block: 67, id: "audit_logs", title: "Audit Logs", module: "project-brains/collaboration-brain.server", entry: "recordAudit", reused: true },
  { block: 68, id: "activity", title: "Activity Timeline", module: "project-brains/collaboration-brain.server", entry: "buildActivityTimeline", reused: false },
  { block: 69, id: "integration", title: "Integration Brain", module: "project-brains/ecosystem-brain.server", entry: "integrationOverview", reused: true },
  { block: 70, id: "cost", title: "Cost Brain", module: "project-brains/economics-brain.server", entry: "measureCosts", reused: true },
  { block: 71, id: "credit", title: "Credit Brain", module: "project-brains/economics-brain.server", entry: "creditStatus", reused: true },
  { block: 72, id: "billing", title: "Billing Brain", module: "project-brains/economics-brain.server", entry: "billingOverview", reused: true },
  { block: 73, id: "abuse", title: "Abuse Protection", module: "project-brains/economics-brain.server", entry: "detectAbuse", reused: false },
  { block: 74, id: "analytics", title: "Analytics Brain", module: "project-brains/economics-brain.server", entry: "projectAnalytics", reused: false },
  { block: 75, id: "external_api", title: "External AI / MCP / Public API", module: "project-brains/external-api-brain.server", entry: "authorizeExternalCall", reused: true },
];

export const PROJECT_BRAIN_PHASE = "NEXORA_PROJECT_CREATOR_PHASE_3_COMPLETE";
export const PROJECT_BRAIN_MAIN_FLOW = [
  "PROJECT", "REQUIREMENTS", "ARCHITECTURE", "TASKS", "AGENTS", "SPECIALIZED", "EXECUTION",
  "TESTING", "REGRESSION", "SECURITY", "QUALITY", "DEPLOY", "MONITORING", "HEALTH", "FEEDBACK",
] as const;

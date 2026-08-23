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
];

export const PROJECT_BRAIN_PHASE = "NEXORA_PROJECT_CREATOR_PHASE_1";

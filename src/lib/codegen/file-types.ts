export type GeneratedFile = {
  path: string;
  language: "tsx" | "ts" | "css" | "json" | "md";
  content: string;
};

export type CodegenStats = {
  fileCount: number;
  totalBytes: number;
  pages: number;
  routes: number;
  sections: number;
  entities: number;
  actions: number;
  states: number;
  forms: number;
  queries: number;
  filters: number;
  permissions: number;
  relations: number;
  flows: number;
  authEnabled: boolean;
  kinds: string[];
  roles: string[];
  generatorVersion: string;
};

export type CodegenResult = {
  files: GeneratedFile[];
  stats: CodegenStats;
};

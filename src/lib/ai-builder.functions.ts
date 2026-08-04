import { createServerFn } from "@tanstack/react-start";
export const getProject = createServerFn({ method: "GET" }).handler(async () => ({}));
export const saveVisualEdit = createServerFn({ method: "POST" }).handler(async () => ({}));
export const startProjectPipeline = createServerFn({ method: "POST" }).handler(async () => { throw new Error("IA_BLOCKED"); });
export const getProjectStatus = createServerFn({ method: "GET" }).handler(async () => ({ status: "blocked" }));
export const checkDiscoveryStatus = createServerFn({ method: "GET" }).handler(async () => ({ complete: false }));

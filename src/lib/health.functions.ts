import { createServerFn } from "@tanstack/react-start";

/**
 * Health checks atualizados para refletir bloqueio de IAs externas.
 */

export const healthRunCheck = createServerFn({ method: "POST" })
  .handler(async () => ({ ok: true, count: 0 }));

export const healthDashboard = createServerFn({ method: "GET" })
  .handler(async () => ({ 
    global: "healthy", 
    modules: [], 
    totals: { openErrors: 0, resolvedErrors: 0, critical: 0, warning: 0, avgFixMs: 0 },
    recent: []
  }));

export const healthListErrors = createServerFn({ method: "GET" })
  .handler(async () => []);

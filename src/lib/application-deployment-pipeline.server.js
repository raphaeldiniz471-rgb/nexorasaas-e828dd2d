export function runApplicationDeployment(input) {
    if (!input.build.ok) {
        return { status: "BLOCKED", snapshot: null, healthCheck: "FAIL", reason: input.build.errors.join(" | ") };
    }
    if (!input.quality.ok) {
        return { status: "BLOCKED", snapshot: null, healthCheck: "FAIL", reason: input.quality.errors.join(" | ") };
    }
    const health = input.build.routes.includes("/") ? "PASS" : "FAIL";
    if (health === "FAIL") {
        return { status: "ROLLED_BACK", snapshot: null, healthCheck: "FAIL", reason: "health check falhou" };
    }
    return {
        status: "DEPLOYED",
        healthCheck: "PASS",
        snapshot: { version: input.version ?? 1, routes: input.build.routes, createdAt: new Date().toISOString() },
    };
}

const FORBIDDEN = ["pricing", "plans", "marketing-landing", "tenant-selector", "crm-dashboard"];
export function buildApplicationUi(spec) {
    const states = ["loading", "empty", "error", "ready"];
    const screens = [
        { route: "/", kind: "dashboard", states, components: ["stat-cards", "recent-list"], title: "Dashboard" },
        { route: "/login", kind: "form", states, components: ["auth-form"], title: "Entrar" },
        { route: "/signup", kind: "form", states, components: ["auth-form"], title: "Criar Conta" },
        { route: "/recover-password", kind: "form", states, components: ["auth-form"], title: "Recuperar Senha" },
    ];
    for (const e of spec.entities) {
        const isConfig = e.name === "settings" || e.name === "configuracoes" || e.name === "config";
        if (isConfig) {
            screens.push({
                route: `/${e.name}`,
                kind: "form",
                entity: e.name,
                states,
                components: ["settings-form", "validation"],
                title: "Configurações"
            });
        }
        else {
            screens.push({
                route: `/${e.name}`,
                kind: "list",
                entity: e.name,
                states,
                components: ["table", "filters", "empty-state"],
                title: e.name.charAt(0).toUpperCase() + e.name.slice(1)
            });
            screens.push({
                route: `/${e.name}/new`,
                kind: "form",
                entity: e.name,
                states,
                components: ["form", "validation"],
                title: `Novo ${e.name}`
            });
            screens.push({
                route: `/${e.name}/$id`,
                kind: "detail",
                entity: e.name,
                states,
                components: ["detail", "edit-form", "delete-dialog"],
                title: `Detalhes ${e.name}`
            });
        }
    }
    screens.push({ route: "/perfil", kind: "profile", states, components: ["profile-form"], title: "Perfil" });
    if (spec.analytics)
        screens.push({ route: "/relatorios", kind: "report", states, components: ["charts"], title: "Relatórios" });
    return {
        screens,
        navigation: [
            { label: "Início", route: "/" },
            ...spec.entities.map((e) => ({ label: e.name, route: `/${e.name}` })),
            { label: "Perfil", route: "/perfil" },
        ],
        responsive: "mobile-first",
        forbidden: FORBIDDEN,
    };
}

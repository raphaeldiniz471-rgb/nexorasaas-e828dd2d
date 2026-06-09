import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { LayoutGrid, Users, Kanban } from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/crm")({
  component: CrmLayout,
});

const tabs: { to: string; label: string; icon: typeof LayoutGrid; exact?: boolean }[] = [
  { to: "/crm", label: "Dashboard", icon: LayoutGrid, exact: true },
  { to: "/crm/clientes", label: "Clientes", icon: Users },
  { to: "/crm/kanban", label: "Kanban", icon: Kanban },
];

function CrmLayout() {
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      <nav className="flex gap-1 overflow-x-auto rounded-xl border border-border/60 bg-card/40 p-1">
        {tabs.map((t) => {
          const active = t.exact ? pathname === t.to : pathname.startsWith(t.to);
          return (
            <Link
              key={t.to}
              to={t.to as "/crm"}
              className={cn(
                "flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition",
                active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-accent/40",
              )}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
            </Link>
          );
        })}
      </nav>
      <Outlet />
    </div>
  );
}

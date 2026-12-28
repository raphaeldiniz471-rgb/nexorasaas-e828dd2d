import { createFileRoute, redirect } from "@tanstack/react-router";

// Área antiga removida: qualquer acesso vai direto ao dashboard.
export const Route = createFileRoute("/area")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard", replace: true });
  },
});

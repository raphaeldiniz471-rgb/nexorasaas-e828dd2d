import { createFileRoute, redirect } from "@tanstack/react-router";

// A IA financeira agora vive dentro de Finanças.
export const Route = createFileRoute("/_authenticated/ia")({
  beforeLoad: () => {
    throw redirect({ to: "/financas", replace: true });
  },
});

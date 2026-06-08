import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/cursos")({
  beforeLoad: () => { throw redirect({ to: "/area" }); },
  component: () => null,
});

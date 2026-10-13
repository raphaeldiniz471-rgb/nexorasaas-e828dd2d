import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/termos")({
  beforeLoad: () => {
    throw redirect({ to: "/terms", statusCode: 301 });
  },
});

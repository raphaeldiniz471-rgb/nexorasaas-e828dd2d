import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/nexora-talk")({
  beforeLoad: () => { throw redirect({ to: "/jarvis" }); },
});

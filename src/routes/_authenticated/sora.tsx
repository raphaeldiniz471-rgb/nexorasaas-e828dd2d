import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/sora")({
  beforeLoad: () => { throw redirect({ to: "/jarvis" }); },
});

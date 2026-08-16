import { createFileRoute } from "@tanstack/react-router";
import { WHO } from "@/lib/__probe/who";
export const Route = createFileRoute("/api/public/probe-resolution")({
  server: { handlers: { GET: async () => new Response(WHO) } },
});

import { createFileRoute } from "@tanstack/react-router";

function esc(s: string) {
  return String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}
function fmt(d: Date) {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

export const Route = createFileRoute("/api/public/calendar/$token/ics")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: feed } = await supabaseAdmin.from("calendar_feeds").select("user_id").eq("token", params.token).maybeSingle();
        if (!feed) return new Response("Not found", { status: 404 });

        const { data: appts } = await supabaseAdmin.from("appointments").select("id,title,description,location,starts_at,ends_at,all_day,status").eq("user_id", feed.user_id);

        const lines: string[] = [
          "BEGIN:VCALENDAR",
          "VERSION:2.0",
          "PRODID:-//Nexora//Agenda//PT",
          "CALSCALE:GREGORIAN",
          "METHOD:PUBLISH",
          "X-WR-CALNAME:Nexora",
        ];
        for (const a of appts ?? []) {
          const start = new Date(a.starts_at);
          const end = a.ends_at ? new Date(a.ends_at) : new Date(start.getTime() + 60 * 60 * 1000);
          lines.push(
            "BEGIN:VEVENT",
            `UID:${a.id}@nexora`,
            `DTSTAMP:${fmt(new Date())}`,
            `DTSTART:${fmt(start)}`,
            `DTEND:${fmt(end)}`,
            `SUMMARY:${esc(a.title)}`,
            a.description ? `DESCRIPTION:${esc(a.description)}` : "",
            a.location ? `LOCATION:${esc(a.location)}` : "",
            `STATUS:${a.status === "completed" ? "CONFIRMED" : "TENTATIVE"}`,
            "END:VEVENT",
          );
        }
        lines.push("END:VCALENDAR");

        return new Response(lines.filter(Boolean).join("\r\n"), {
          status: 200,
          headers: {
            "Content-Type": "text/calendar; charset=utf-8",
            "Cache-Control": "public, max-age=300",
          },
        });
      },
    },
  },
});

import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { affiliateMe } from "@/lib/affiliate.functions";
import { AffiliateAdminDashboard } from "@/components/admin/affiliate-admin-dashboard";
import { Loader2, ShieldAlert } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin-dashboard")({
  head: () => ({
    meta: [
      { title: "Admin Dashboard — Comissões Nexora" },
      { name: "description", content: "Painel de administradores Nexora: conversões, comprovações, comissões e saques." },
      { property: "og:title", content: "Admin Dashboard — Comissões Nexora" },
      { property: "og:description", content: "Conversões, comprovações auditadas, comissões e saques da Nexora." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const me = useServerFn(affiliateMe);
  const [state, setState] = useState<"loading" | "ok" | "denied">("loading");

  useEffect(() => {
    void (async () => {
      try {
        const r = await me({} as never);
        setState(r.authorized ? "ok" : "denied");
      } catch { setState("denied"); }
    })();
  }, [me]);

  if (state === "loading") {
    return <div className="grid min-h-[60vh] place-items-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }
  if (state === "denied") {
    return (
      <div className="grid min-h-[60vh] place-items-center px-4 text-center">
        <div className="space-y-2">
          <ShieldAlert className="mx-auto h-8 w-8 text-destructive" />
          <h1 className="text-lg font-semibold">Acesso restrito</h1>
          <p className="text-sm text-muted-foreground">Esta área é exclusiva para administradores autorizados da Nexora.</p>
        </div>
      </div>
    );
  }
  return <div className="nx-suite"><AffiliateAdminDashboard /></div>;
}

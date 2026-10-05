import { createFileRoute, Outlet } from "@tanstack/react-router";
import { NfShell } from "@/components/nexorafinanceiro/shell";

export const Route = createFileRoute("/nexorafinanceiro")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "NexoraFinanceiro — controle seus ganhos e gastos" },
      { name: "description", content: "Painel financeiro pessoal: ganhos, gastos, gráficos mensais e leitura de extratos em PDF." },
      { property: "og:title", content: "NexoraFinanceiro" },
      { property: "og:description", content: "Controle ganhos, gastos e extratos em PDF num painel preto e verde." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <NfShell><Outlet /></NfShell>,
});

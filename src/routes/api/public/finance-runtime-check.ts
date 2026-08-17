import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/public/finance-runtime-check')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { base64, fileName } = (await request.json()) as { base64: string; fileName: string }
        const { runFinancialPipeline } = await import('@/lib/financial-analysis.server')
        const r = await runFinancialPipeline({ base64, fileName })
        return Response.json({
          status: r.ingestion.status,
          format: r.ingestion.format,
          pages: r.ingestion.pageCount,
          txs: r.transactions.length,
          metrics: r.context?.metrics ?? null,
        })
      },
    },
  },
})

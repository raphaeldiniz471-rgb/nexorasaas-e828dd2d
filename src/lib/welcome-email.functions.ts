import { createServerFn } from '@tanstack/react-start'
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware'

/**
 * Dispara o evento USER_CREATED no Email Engine central.
 * A identidade do destinatário vem sempre da sessão autenticada
 * (nunca do frontend) e a idempotência garante um único envio real.
 */
export const sendWelcomeEmail = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { sendEmailEventNow } = await import('@/lib/email/engine.server')
    try {
      const result = await sendEmailEventNow({
        userId: context.userId,
        eventType: 'USER_CREATED',
        referenceId: context.userId,
      })
      return { sent: result.queued }
    } catch (error) {
      console.error('[welcome-email] falha ao enfileirar', (error as Error).message)
      return { sent: false as const }
    }
  })

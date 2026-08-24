import { createServerFn } from '@tanstack/react-start'
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware'

/**
 * Envia o e-mail de boas-vindas para a conta autenticada.
 * A chave de idempotência (por usuário) garante um único envio real,
 * mesmo que a chamada aconteça em vários logins.
 */
export const sendWelcomeEmail = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const email = (context.claims as { email?: string }).email
    if (!email) return { sent: false as const }

    const { sendTemplateEmail } = await import('@/lib/email-templates/send-email')

    const name =
      ((context.claims as { user_metadata?: { full_name?: string } })
        .user_metadata?.full_name || email.split('@')[0]) ?? 'por aqui'

    try {
      const result = await sendTemplateEmail('welcome', email, {
        templateData: { name, appUrl: 'https://mynexora.org' },
        idempotencyKey: `welcome-${context.userId}`,
      })
      return { sent: result.sent }
    } catch (error) {
      console.error('[welcome-email] falha ao enviar', error)
      return { sent: false as const }
    }
  })

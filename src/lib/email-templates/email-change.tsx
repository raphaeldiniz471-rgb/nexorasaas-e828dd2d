import * as React from 'react'
import { Button, Heading, Text } from '@react-email/components'
import { BrandEmail, button, h1, muted, text } from './brand-shell'

interface EmailChangeEmailProps {
  siteName: string
  // oldEmail is the user's current address (HookData.OldEmail). For the
  // NEW-recipient half of a secure email_change fanout, `email` equals the
  // recipient (NEW), so the "from" line must render oldEmail to read
  // "from OLD to NEW" instead of "from NEW to NEW".
  oldEmail: string
  email: string
  newEmail: string
  confirmationUrl: string
}

export const EmailChangeEmail = ({
  siteName,
  oldEmail,
  newEmail,
  confirmationUrl,
}: EmailChangeEmailProps) => (
  <BrandEmail preview={`Confirme a troca de e-mail na ${siteName}`}>
    <Heading style={h1}>Confirme a troca de e-mail</Heading>
    <Text style={text}>
      Você pediu para alterar o e-mail da sua conta na {siteName} de {oldEmail} para{' '}
      {newEmail}. Confirme a alteração no botão abaixo.
    </Text>
    <Button style={button} href={confirmationUrl}>
      Confirmar alteração
    </Button>
    <Text style={muted}>
      Se você não pediu esta alteração, proteja sua conta imediatamente.
    </Text>
  </BrandEmail>
)

export default EmailChangeEmail

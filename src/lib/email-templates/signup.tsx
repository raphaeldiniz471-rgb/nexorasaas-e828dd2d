import * as React from 'react'
import { Button, Heading, Text } from '@react-email/components'
import { BrandEmail, button, h1, muted, text } from './brand-shell'

interface SignupEmailProps {
  siteName: string
  siteUrl: string
  recipient: string
  confirmationUrl: string
}

export const SignupEmail = ({ siteName, recipient, confirmationUrl }: SignupEmailProps) => (
  <BrandEmail preview={`Confirme seu e-mail na ${siteName}`}>
    <Heading style={h1}>Confirme seu e-mail</Heading>
    <Text style={text}>
      Obrigado por criar sua conta na {siteName}. Confirme o endereço {recipient} para
      liberar o acesso completo.
    </Text>
    <Button style={button} href={confirmationUrl}>
      Confirmar e-mail
    </Button>
    <Text style={muted}>
      Se você não criou esta conta, pode ignorar este e-mail com segurança.
    </Text>
  </BrandEmail>
)

export default SignupEmail
